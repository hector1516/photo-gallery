"""FastAPI backend for photo-gallery PWA.

Auth: passkey + password compartido con las apps de ECCSA.
Dominio: ecc-sa.com.mx
Tabla de usuarios: HUB_Users (SQL Server 10.188.141.15)
"""

import os
import time
import uuid
from datetime import datetime
from typing import Optional

import boto3
import pymssql
from fastapi import FastAPI, HTTPException, Depends, UploadFile, File, Form, Query, Header
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from .db import get_connection
from .r2 import get_r2_client, photo_url, R2_BUCKET
from .models import LoginRequest
from . import webauthn

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------

RP_ID = "ecc-sa.com.mx"
RP_NAME = "ECCSA"

# ---------------------------------------------------------------------------
# App
# ---------------------------------------------------------------------------

app = FastAPI(title="Photo Gallery API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Auth helpers
# ---------------------------------------------------------------------------

def get_token(
    authorization: str | None = Header(None),
    token: str | None = None,
) -> str:
    """Resuelve el token de auth.

    Acepta `Authorization: Bearer <token>` (lo que manda el frontend) y, por
    compatibilidad, el param de query/form `token`.
    """
    if authorization:
        scheme, _, value = authorization.partition(" ")
        if scheme.lower() == "bearer" and value.strip():
            return value.strip()
    if token:
        return token
    raise HTTPException(status_code=401, detail="Missing auth token")


def get_current_user(token: str):
    """Valida token simple (email|timestamp) contra HUB_Users."""
    parts = (token or "").split("|")
    if len(parts) != 2:
        raise HTTPException(status_code=401, detail="Invalid token")
    email, ts = parts[0], parts[1]
    try:
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute(
            "SELECT Id, Nombre, Email, Activo FROM HUB_Users WHERE LTRIM(RTRIM(Email)) = %s",
            (email.strip().lower(),),
        )
        row = cursor.fetchone()
        conn.close()
        if not row or not row[3]:
            raise HTTPException(status_code=401, detail="User not found or inactive")
        return {"id": row[0], "nombre": row[1], "email": row[2]}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Auth error: {str(e)}")


# ---------------------------------------------------------------------------
# Auth endpoints
# ---------------------------------------------------------------------------

@app.post("/api/auth/login")
def login(body: LoginRequest):
    """Login con email + password contra HUB_Users (igual que Admon/Field)."""
    try:
        valid_domains = ["@ecc-ssa.com.mx", "@ecc-sa.com.mx"]
        if not any(body.email.endswith(d) for d in valid_domains):
            raise HTTPException(status_code=400, detail="Email domain not authorized")

        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute(
            "SELECT Id, Nombre, Email, Password, Activo FROM HUB_Users WHERE LTRIM(RTRIM(Email)) = %s",
            (body.email.strip().lower(),),
        )
        row = cursor.fetchone()
        conn.close()

        if row and row[4] and row[3] == body.password:
            timestamp = int(time.time())
            token = f"{body.email}|{timestamp}"
            expires_at = (timestamp + 7 * 24 * 3600) * 1000
            return {
                "token": token,
                "user": {"id": row[0], "nombre": row[1], "email": row[2]},
                "expiresAt": expires_at,
            }
        raise HTTPException(status_code=401, detail="Credenciales incorrectas")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Login error: {str(e)}")


# ---------------------------------------------------------------------------
# Photo endpoints
# ---------------------------------------------------------------------------

@app.get("/api/storage")
def storage_info(token: str = Depends(get_token)):
    """Espacio usado por las fotos (total global)."""
    get_current_user(token)
    try:
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT COUNT(*), ISNULL(SUM(tamaño), 0) FROM fotos_galeria")
        row = cursor.fetchone()
        conn.close()
        total_photos = row[0] or 0
        total_bytes = row[1] or 0
        total_mb = round(total_bytes / (1024 * 1024), 1)
        return {
            "total_photos": total_photos,
            "total_bytes": total_bytes,
            "total_mb": total_mb,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error leyendo almacenamiento: {str(e)}")


@app.get("/api/albums")
def list_albums(token: str = Depends(get_token)):
    """Lista los días (álbumes) que tienen fotos, con conteo y miniatura."""
    get_current_user(token)
    try:
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute(
            "SELECT fecha, COUNT(*) as total, MIN(id) as first_id "
            "FROM fotos_galeria GROUP BY fecha ORDER BY fecha DESC"
        )
        rows = cursor.fetchall()
        conn.close()

        albums = []
        for row in rows:
            fecha = str(row[0])
            albums.append({
                "fecha": fecha,
                "total": row[1],
                "thumbnail_url": f"/api/photos/{row[2]}/image",
            })
        return {"albums": albums, "total": len(albums)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error listando álbumes: {str(e)}")


@app.get("/api/photos")
def list_photos(
    fecha: str = Query(None, description="Filtrar por fecha YYYY-MM-DD"),
):
    """Lista fotos, opcionalmente filtradas por fecha."""
    try:
        conn = get_connection()
        cursor = conn.cursor()
        base = "SELECT id, fecha, tamaño, mime_type, created_at, tipo, referencia, nota FROM fotos_galeria"
        if fecha:
            cursor.execute(base + " WHERE fecha = %s ORDER BY id DESC", (fecha,))
        else:
            cursor.execute(base + " ORDER BY fecha DESC, id DESC")
        rows = cursor.fetchall()
        conn.close()
        photos = []
        for row in rows:
            photos.append({
                "id": row[0],
                "fecha": str(row[1]),
                "url": f"/api/photos/{row[0]}/image",
                "tamaño": row[2],
                "mime_type": row[3],
                "created_at": str(row[4]),
                "tipo": row[5],
                "referencia": row[6],
                "nota": row[7],
            })
        return {"photos": photos, "total": len(photos)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error listando fotos: {str(e)}")


def get_photo_image(photo_id: int):
    """Sirve los bytes de una foto guardada en SQL Server."""
    try:
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT mime_type, datos FROM fotos_galeria WHERE id = %s", (photo_id,))
        row = cursor.fetchone()
        conn.close()
        if not row or not row[1]:
            raise HTTPException(status_code=404, detail="Foto no encontrada")
        return Response(content=bytes(row[1]), media_type=row[0] or "image/jpeg")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error leyendo foto: {str(e)}")


@app.post("/api/upload")
async def upload_photo(
    file: UploadFile = File(...),
    token: str | None = Form(None),
    authorization: str | None = Header(None),
    fecha: str | None = Form(None),
    tipo: str | None = Form(None),
    referencia: str | None = Form(None),
    nota: str | None = Form(None),
):
    """Sube una foto y la registra en SQL. Sin atribución de usuario.

    La fecha es opcional: si no se envía, se usa la del día actual.
    tipo: REPORTE | VALE | EVIDENCIA | OTRO (opcional)
    referencia: id/folio relacionado (opcional)
    """
    user = get_current_user(get_token(authorization=authorization, token=token))

    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Solo se permiten imágenes")

    data = await file.read()
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Archivo muy grande (máx 5MB)")

    # Validar la fecha (YYYY-MM-DD) o usar la de hoy
    if fecha:
        try:
            datetime.strptime(fecha, "%Y-%m-%d")
        except ValueError:
            raise HTTPException(status_code=400, detail="Fecha inválida (usa AAAA-MM-DD)")
    else:
        fecha = datetime.now().strftime("%Y-%m-%d")

    tipo = (tipo or "").strip().upper() or None
    tipos_ok = {"REPORTE", "VALE", "EVIDENCIA", "OTRO"}
    if tipo and tipo not in tipos_ok:
        raise HTTPException(status_code=400, detail="Tipo inválido")
    referencia = (referencia or "").strip() or None
    nota = (nota or "").strip() or None
    if referencia and len(referencia) > 100:
        referencia = referencia[:100]
    if nota and len(nota) > 255:
        nota = nota[:255]

    ext = file.filename.split(".")[-1] if file.filename else "jpg"
    r2_key = f"fotos/{fecha}/{uuid.uuid4()}.{ext}"

    # Guardar la foto en SQL Server (sin R2): datos VARBINARY(MAX)
    try:
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO fotos_galeria (fecha, r2_key, tamaño, mime_type, datos, tipo, referencia, nota) "
            "VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
            (fecha, r2_key, len(data), file.content_type, data, tipo, referencia, nota),
        )
        conn.commit()
        cursor.execute("SELECT @@IDENTITY")
        photo_id = cursor.fetchone()[0]
        conn.close()
    except Exception as e:
        # Compatibilidad: si faltan columnas nuevas, guarda sin clasificacion.
        try:
            conn = get_connection()
            cursor = conn.cursor()
            cursor.execute(
                "INSERT INTO fotos_galeria (fecha, r2_key, tamaño, mime_type, datos) "
                "VALUES (%s, %s, %s, %s, %s)",
                (fecha, r2_key, len(data), file.content_type, data),
            )
            conn.commit()
            cursor.execute("SELECT @@IDENTITY")
            photo_id = cursor.fetchone()[0]
            conn.close()
        except Exception:
            raise HTTPException(status_code=500, detail=f"Error guardando foto: {str(e)}")

    return {
        "id": photo_id,
        "url": f"/api/photos/{photo_id}/image",
        "fecha": fecha,
        "tipo": tipo,
        "referencia": referencia,
    }

# Eliminación de fotos deshabilitada: las fotos son compartidas por todo el equipo
# y no se borran desde la app.


# ---------------------------------------------------------------------------
# WebAuthn endpoints
# ---------------------------------------------------------------------------

app.include_router(webauthn.router, tags=["passkey"])

# ---------------------------------------------------------------------------
# Health
# ---------------------------------------------------------------------------

@app.get("/health")
def health():
    return {"status": "ok", "app": "photo-gallery"}


# ---------------------------------------------------------------------------
# Static files (frontend build)
# ---------------------------------------------------------------------------

frontend_dist = os.path.join(os.path.dirname(__file__), "..", "..", "frontend", "dist")
if os.path.isdir(frontend_dist):
    app.mount("/", StaticFiles(directory=frontend_dist, html=True), name="frontend")