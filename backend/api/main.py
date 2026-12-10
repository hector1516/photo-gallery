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
from fastapi.responses import JSONResponse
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

@app.get("/api/photos")
def list_photos(
    fecha: str = Query(None, description="Fecha YYYY-MM-DD"),
    token: str = Depends(get_token),
):
    """Lista fotos, opcionalmente filtradas por fecha."""
    user = get_current_user(token)
    try:
        conn = get_connection()
        cursor = conn.cursor()
        if fecha:
            cursor.execute(
                "SELECT id, fecha, r2_key, tamaño, mime_type, created_at FROM fotos_galeria WHERE fecha = %s ORDER BY created_at DESC",
                (fecha,),
            )
        else:
            cursor.execute(
                "SELECT id, fecha, r2_key, tamaño, mime_type, created_at FROM fotos_galeria ORDER BY fecha DESC, created_at DESC"
            )
        rows = cursor.fetchall()
        conn.close()

        photos = []
        for row in rows:
            photos.append({
                "id": row[0],
                "fecha": str(row[1]),
                "url": photo_url(row[2]),
                "tamaño": row[3],
                "mime_type": row[4],
                "created_at": str(row[5]),
            })
        return {"photos": photos, "total": len(photos)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error listing photos: {str(e)}")


@app.post("/api/upload")
async def upload_photo(
    file: UploadFile = File(...),
    token: str | None = Form(None),
    authorization: str | None = Header(None),
):
    """Sube una foto a R2 y registra metadata en SQL. Sin atribución de usuario."""
    user = get_current_user(get_token(authorization=authorization, token=token))

    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Solo se permiten imágenes")

    data = await file.read()
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Archivo muy grande (máx 5MB)")

    ext = file.filename.split(".")[-1] if file.filename else "jpg"
    fecha = datetime.now().strftime("%Y-%m-%d")
    r2_key = f"fotos/{fecha}/{uuid.uuid4()}.{ext}"

    # Subir a R2
    try:
        r2 = get_r2_client()
        r2.put_object(
            Bucket=R2_BUCKET,
            Key=r2_key,
            Body=data,
            ContentType=file.content_type,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error subiendo a R2: {str(e)}")

    # Registrar metadata en SQL (sin usuario_id)
    try:
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO fotos_galeria (fecha, r2_key, tamaño, mime_type) VALUES (%s, %s, %s, %s)",
            (fecha, r2_key, len(data), file.content_type),
        )
        conn.commit()
        cursor.execute("SELECT @@IDENTITY")
        photo_id = cursor.fetchone()[0]
        conn.close()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error guardando metadata: {str(e)}")

    return {
        "id": photo_id,
        "url": photo_url(r2_key),
        "fecha": fecha,
    }


@app.delete("/api/photos/{photo_id}")
def delete_photo(photo_id: int, token: str = Depends(get_token)):
    """Elimina una foto (requiere auth)."""
    user = get_current_user(token)
    try:
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT r2_key FROM fotos_galeria WHERE id = %s", (photo_id,))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Foto no encontrada")
        r2_key = row[0]

        r2 = get_r2_client()
        r2.delete_object(Bucket=R2_BUCKET, Key=r2_key)

        cursor.execute("DELETE FROM fotos_galeria WHERE id = %s", (photo_id,))
        conn.commit()
        conn.close()

        return {"deleted": photo_id}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error eliminando foto: {str(e)}")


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