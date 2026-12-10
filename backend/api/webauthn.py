"""WebAuthn (passkey) endpoints.

Registro y login con passkey usando `webauthn==2.5.0`.

- Login discoverable: el cliente pide opciones sin email y el navegador elige
  la credencial; el backend resuelve al usuario por `credential_id` en la tabla
  `dbo.Passkeys`.
- Login con email: las credenciales del usuario van en `allowCredentials`.
- Todo challenge es de un solo uso y caduca a los 5 minutos.
- No se emite token sin verificar la firma contra la llave pública guardada.
"""
import base64
import json
import os
import secrets
import threading
import time
from datetime import datetime, timedelta
from typing import Optional

import pymssql
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, EmailStr
from webauthn import (
    generate_authentication_options,
    generate_registration_options,
    options_to_json,
    verify_authentication_response,
    verify_registration_response,
)
from webauthn.helpers.structs import (
    AuthenticatorSelectionCriteria,
    AuthenticatorTransport,
    PublicKeyCredentialDescriptor,
    PublicKeyCredentialType,
    ResidentKeyRequirement,
    UserVerificationRequirement,
)

from .db import get_connection

router = APIRouter(prefix="/api/passkey", tags=["passkey"])

# RP configuration
RP_ID = os.getenv("WEBAUTHN_RP_ID", "ecc-sa.com.mx")
RP_NAME = "ECCSA Photo Gallery"
ORIGIN = os.getenv("WEBAUTHN_ORIGIN", "https://photos.ecc-sa.com.mx")

CHALLENGE_TTL_MINUTES = 5

# In-memory challenge store: clave = challenge en base64url.
CHALLENGES: dict[str, dict] = {}

_MISSING_TABLE = (
    "Falta la tabla dbo.Passkeys. Aplica backend/sql/passkeys.sql en la base de datos."
)


# ---------------------------------------------------------------------------
# Pydantic models
# ---------------------------------------------------------------------------


class PasskeyRegisterStart(BaseModel):
    email: Optional[EmailStr] = None
    username: Optional[str] = None
    display_name: Optional[str] = None


class PasskeyRegisterFinish(BaseModel):
    credential: dict
    email: Optional[EmailStr] = None


class PasskeyLoginStart(BaseModel):
    email: Optional[EmailStr] = None


class PasskeyLoginFinish(BaseModel):
    credential: dict
    email: Optional[EmailStr] = None


# ---------------------------------------------------------------------------
# Encoding helpers
# ---------------------------------------------------------------------------


def base64url_to_bytes(b64url: str) -> bytes:
    """Convert base64url string to bytes."""
    padding = "=" * (-len(b64url) % 4)
    return base64.urlsafe_b64decode(b64url + padding)


def bytes_to_base64url(data: bytes) -> str:
    """Convert bytes to base64url string (unpadded)."""
    return base64.urlsafe_b64encode(data).decode().rstrip("=")


def generate_challenge() -> str:
    """Generate a random challenge for WebAuthn."""
    return bytes_to_base64url(secrets.token_bytes(32))


def _normalize_challenge(challenge: str) -> str:
    return bytes_to_base64url(base64url_to_bytes(challenge))


# ---------------------------------------------------------------------------
# Challenge store
# ---------------------------------------------------------------------------


def cleanup_expired_challenges() -> None:
    """Borra challenges expirados (limpieza perezosa, en cada request)."""
    now = datetime.now()
    expired = [key for key, data in list(CHALLENGES.items()) if data["expires"] < now]
    for key in expired:
        CHALLENGES.pop(key, None)


def _save_challenge(challenge: str, kind: str, email: Optional[str]) -> None:
    CHALLENGES[_normalize_challenge(challenge)] = {
        "challenge": challenge,
        "type": kind,
        "email": email,
        "expires": datetime.now() + timedelta(minutes=CHALLENGE_TTL_MINUTES),
    }


def _challenge_from_credential(credential: dict) -> str:
    """Extrae el challenge del clientDataJSON de la credencial."""
    try:
        client_data_json = credential["response"]["clientDataJSON"]
        client_data = json.loads(base64url_to_bytes(client_data_json))
        challenge = client_data["challenge"]
    except Exception:
        raise HTTPException(status_code=400, detail="Challenge expirado o inválido")
    if not isinstance(challenge, str) or not challenge:
        raise HTTPException(status_code=400, detail="Challenge expirado o inválido")
    return _normalize_challenge(challenge)


def _take_challenge(challenge: str, kind: str) -> dict:
    """Devuelve y consume el challenge (un solo uso)."""
    record = CHALLENGES.get(challenge)
    if not record or record["type"] != kind or record["expires"] < datetime.now():
        raise HTTPException(status_code=400, detail="Challenge expirado o inválido")
    CHALLENGES.pop(challenge, None)
    return record


# ---------------------------------------------------------------------------
# DB helpers
# ---------------------------------------------------------------------------


def _passkeys_table_ready(cursor) -> bool:
    cursor.execute("SELECT OBJECT_ID('dbo.Passkeys', 'U')")
    row = cursor.fetchone()
    return bool(row and row[0] is not None)


def _require_passkeys_table(cursor) -> None:
    if not _passkeys_table_ready(cursor):
        raise HTTPException(status_code=500, detail=_MISSING_TABLE)


def _find_active_user(cursor, email: str):
    cursor.execute(
        "SELECT Id, Nombre, Email FROM HUB_Users WHERE LTRIM(RTRIM(Email)) = %s AND Activo = 1",
        (email.strip().lower(),),
    )
    return cursor.fetchone()


def _passkeys_for_email(cursor, email: str):
    cursor.execute(
        "SELECT credential_id, transports FROM dbo.Passkeys WHERE LTRIM(RTRIM(email)) = %s",
        (email.strip().lower(),),
    )
    return cursor.fetchall()


def _credential_id_of(credential: dict) -> str:
    raw = credential.get("id") or credential.get("rawId")
    if not isinstance(raw, str) or not raw:
        raise HTTPException(status_code=400, detail="Passkey inválida")
    return _normalize_challenge(raw)


def _parse_transports(value) -> list:
    if not value:
        return []
    known = {t.value for t in AuthenticatorTransport}
    if isinstance(value, str):
        items = [part.strip() for part in value.split(",")]
    else:
        items = [str(part).strip() for part in value]
    return [AuthenticatorTransport(item) for item in items if item in known]


def _transports_string(credential: dict) -> Optional[str]:
    response = credential.get("response") or {}
    transports = response.get("transports") or credential.get("transports") or []
    valid = sorted({t.value for t in _parse_transports(transports)})
    return ",".join(valid) if valid else None


def _descriptor(credential_id: str, transports) -> PublicKeyCredentialDescriptor:
    return PublicKeyCredentialDescriptor(
        id=base64url_to_bytes(credential_id),
        type=PublicKeyCredentialType.PUBLIC_KEY,
        transports=_parse_transports(transports),
    )


def _issue_token(user) -> dict:
    user_id, nombre, email = user
    timestamp = int(time.time())
    return {
        "token": f"{email}|{timestamp}",
        "user": {"id": user_id, "nombre": nombre, "email": email},
        "expiresAt": (timestamp + 7 * 24 * 3600) * 1000,
    }


# ---------------------------------------------------------------------------
# Login
# ---------------------------------------------------------------------------


@router.post("/login/options")
async def passkey_login_options(body: Optional[PasskeyLoginStart] = None):
    """Opciones de autenticación. Acepta body vacío (flujo discoverable)."""
    cleanup_expired_challenges()

    email = body.email.strip().lower() if body and body.email else None
    allow_credentials: list[PublicKeyCredentialDescriptor] = []

    if email:
        conn = get_connection()
        try:
            cursor = conn.cursor()
            user = _find_active_user(cursor, email)
            if not user:
                raise HTTPException(status_code=404, detail="Usuario no encontrado")
            _require_passkeys_table(cursor)
            allow_credentials = [
                _descriptor(credential_id, transports)
                for credential_id, transports in _passkeys_for_email(cursor, email)
            ]
        finally:
            conn.close()

    options = generate_authentication_options(
        rp_id=RP_ID,
        allow_credentials=allow_credentials,
        user_verification=UserVerificationRequirement.REQUIRED,
        timeout=60000,
    )
    payload = json.loads(options_to_json(options))
    _save_challenge(payload["challenge"], "login", email)
    return payload


@router.post("/login/verify")
async def passkey_login_verify(body: PasskeyLoginFinish):
    """Verifica la aserción de la passkey y emite el token."""
    cleanup_expired_challenges()

    credential = body.credential or {}
    challenge = _challenge_from_credential(credential)
    record = _take_challenge(challenge, "login")

    credential_id = _credential_id_of(credential)
    body_email = body.email.strip().lower() if body.email else None

    conn = get_connection()
    try:
        cursor = conn.cursor()
        _require_passkeys_table(cursor)

        cursor.execute(
            "SELECT id, email, credential_id, public_key, sign_count "
            "FROM dbo.Passkeys WHERE credential_id = %s",
            (credential_id,),
        )
        row = cursor.fetchone()
        if not row:
            raise HTTPException(
                status_code=400, detail="No hay passkey registrada para este usuario"
            )

        passkey_id, stored_email, _stored_cred, public_key, sign_count = row
        stored_email = str(stored_email).strip().lower()

        if record.get("email") and record["email"] != stored_email:
            raise HTTPException(status_code=401, detail="Passkey inválida")
        if body_email and body_email != stored_email:
            raise HTTPException(status_code=401, detail="Passkey inválida")

        user = _find_active_user(cursor, stored_email)
        if not user:
            raise HTTPException(
                status_code=400, detail="No hay passkey registrada para este usuario"
            )

        try:
            verification = verify_authentication_response(
                credential=credential,
                expected_challenge=base64url_to_bytes(challenge),
                expected_rp_id=RP_ID,
                expected_origin=ORIGIN,
                credential_public_key=bytes(public_key),
                credential_current_sign_count=int(sign_count or 0),
                require_user_verification=True,
            )
        except Exception:
            raise HTTPException(status_code=401, detail="Passkey inválida")

        cursor.execute(
            "UPDATE dbo.Passkeys SET sign_count = %s WHERE id = %s",
            (int(verification.new_sign_count), passkey_id),
        )
        conn.commit()
    finally:
        conn.close()

    return _issue_token(user)


# ---------------------------------------------------------------------------
# Registration
# ---------------------------------------------------------------------------


@router.post("/register/options")
async def passkey_register_options(body: Optional[PasskeyRegisterStart] = None):
    """Opciones para registrar una passkey nueva."""
    cleanup_expired_challenges()

    if not body or not body.email:
        raise HTTPException(
            status_code=400,
            detail="Se requiere email para registrar una passkey",
        )
    email = body.email.strip().lower()

    conn = get_connection()
    try:
        cursor = conn.cursor()
        user = _find_active_user(cursor, email)
        if not user:
            raise HTTPException(status_code=404, detail="Usuario no encontrado")
        _require_passkeys_table(cursor)
        exclude_credentials = [
            _descriptor(credential_id, transports)
            for credential_id, transports in _passkeys_for_email(cursor, email)
        ]
    finally:
        conn.close()

    user_id, nombre, _email = user
    options = generate_registration_options(
        rp_id=RP_ID,
        rp_name=RP_NAME,
        user_name=email,
        user_id=str(user_id).encode(),
        user_display_name=(body.display_name or nombre or email),
        timeout=60000,
        authenticator_selection=AuthenticatorSelectionCriteria(
            resident_key=ResidentKeyRequirement.PREFERRED,
            user_verification=UserVerificationRequirement.REQUIRED,
        ),
        exclude_credentials=exclude_credentials,
    )
    payload = json.loads(options_to_json(options))
    _save_challenge(payload["challenge"], "register", email)
    return payload


@router.post("/register/verify")
async def passkey_register_verify(body: PasskeyRegisterFinish):
    """Verifica el attestation y guarda la passkey."""
    cleanup_expired_challenges()

    credential = body.credential or {}
    challenge = _challenge_from_credential(credential)
    record = _take_challenge(challenge, "register")

    email = (body.email or record.get("email") or "").strip().lower()
    if not email:
        raise HTTPException(status_code=400, detail="Usuario no encontrado")

    conn = get_connection()
    try:
        cursor = conn.cursor()
        _require_passkeys_table(cursor)

        user = _find_active_user(cursor, email)
        if not user:
            raise HTTPException(status_code=404, detail="Usuario no encontrado")

        try:
            verification = verify_registration_response(
                credential=credential,
                expected_challenge=base64url_to_bytes(challenge),
                expected_rp_id=RP_ID,
                expected_origin=ORIGIN,
                require_user_verification=True,
            )
        except Exception:
            raise HTTPException(status_code=401, detail="Passkey inválida")

        credential_id = bytes_to_base64url(verification.credential_id)
        cursor.execute(
            "INSERT INTO dbo.Passkeys (email, credential_id, public_key, sign_count, transports) "
            "VALUES (%s, %s, %s, %s, %s)",
            (
                email,
                credential_id,
                bytes(verification.credential_public_key),
                int(verification.sign_count or 0),
                _transports_string(credential),
            ),
        )
        conn.commit()
    except HTTPException:
        raise
    except pymssql.Error as exc:
        message = str(exc)
        if "2601" in message or "2627" in message:
            raise HTTPException(status_code=409, detail="Passkey ya registrada")
        raise HTTPException(status_code=500, detail="Error guardando la passkey")
    finally:
        conn.close()

    return {"success": True, "message": "Passkey registrado correctamente"}


# ---------------------------------------------------------------------------
# Cleanup thread (la limpieza principal es perezosa; esto solo ayuda)
# ---------------------------------------------------------------------------


def cleanup_loop():
    while True:
        time.sleep(300)  # 5 minutes
        try:
            cleanup_expired_challenges()
        except Exception:
            pass


threading.Thread(target=cleanup_loop, daemon=True).start()
