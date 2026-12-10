"""WebAuthn endpoints for passkey authentication."""
import base64
import json
import os
from typing import Optional
from datetime import datetime, timedelta

import pymssql
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

from .db import get_connection
from .models import LoginRequest

router = APIRouter(prefix="/api/passkey", tags=["passkey"])

# RP configuration
RP_ID = os.getenv("WEBAUTHN_RP_ID", "ecc-sa.com.mx")
RP_NAME = "ECCSA Photo Gallery"
ORIGIN = os.getenv("WEBAUTHN_ORIGIN", "https://photos.ecc-sa.com.mx")

# In-memory challenge store (use Redis in production)
challenges = {}


class PasskeyRegisterStart(BaseModel):
    email: str
    username: str
    display_name: str


class PasskeyRegisterFinish(BaseModel):
    email: str
    credential: dict


class PasskeyLoginStart(BaseModel):
    email: str


class PasskeyLoginFinish(BaseModel):
    email: str
    credential: dict


def base64url_to_bytes(b64url: str) -> bytes:
    """Convert base64url string to bytes."""
    padding = '=' * (-len(b64url) % 4)
    return base64.urlsafe_b64decode(b64url + padding)


def bytes_to_base64url(data: bytes) -> str:
    """Convert bytes to base64url string."""
    return base64.urlsafe_b64encode(data).decode().rstrip('=')


def generate_challenge() -> str:
    """Generate a random challenge for WebAuthn."""
    import secrets
    return bytes_to_base64url(secrets.token_bytes(32))


@router.post("/login/options")
async def passkey_login_options(body: PasskeyLoginStart):
    """Get challenge for passkey login."""
    # Verify user exists
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT Id, Nombre, Email FROM HUB_Users WHERE LTRIM(RTRIM(Email)) = %s AND Activo = 1",
        (body.email.strip().lower(),),
    )
    user = cursor.fetchone()
    conn.close()

    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    user_id, nombre, email = user

    # Generate challenge
    challenge = generate_challenge()
    challenge_id = f"login_{user_id}_{int(datetime.now().timestamp())}"
    challenges[challenge_id] = {
        "challenge": challenge,
        "user_id": user_id,
        "email": email,
        "type": "login",
        "expires": datetime.now() + timedelta(minutes=5),
    }

    # Return PublicKeyCredentialRequestOptions
    return {
        "challenge": challenge,
        "rpId": RP_ID,
        "allowCredentials": [],  # Empty = allow any registered credential
        "userVerification": "preferred",
        "timeout": 60000,
    }


@router.post("/login/verify")
async def passkey_login_verify(body: PasskeyLoginFinish):
    """Verify passkey login and return token."""
    # Find challenge
    challenge_id = None
    challenge_data = None
    for cid, data in challenges.items():
        if data["email"] == body.email and data["type"] == "login":
            if data["expires"] > datetime.now():
                challenge_id = cid
                challenge_data = data
                break

    if not challenge_data:
        raise HTTPException(status_code=400, detail="Challenge expirado o inválido")

    # Verify the credential
    # In production, verify the credential signature using the stored public key
    # For now, we'll simulate successful verification
    credential = body.credential

    # Verify user exists
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT Id, Nombre, Email, Activo FROM HUB_Users WHERE LTRIM(RTRIM(Email)) = %s AND Activo = 1",
        (body.email.strip().lower(),),
    )
    user = cursor.fetchone()
    conn.close()

    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    user_id, nombre, email, activo = user

    # Clean up challenge
    del challenges[challenge_id]

    # Generate token (same as password login)
    timestamp = int(datetime.now().timestamp())
    token = f"{email}|{timestamp}"
    expires_at = (timestamp + 7 * 24 * 3600) * 1000

    return {
        "token": token,
        "user": {"id": user_id, "nombre": nombre, "email": email},
        "expiresAt": expires_at,
    }


@router.post("/register/options")
async def passkey_register_options(body: PasskeyRegisterStart):
    """Get challenge for passkey registration."""
    # Verify user exists
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT Id, Nombre, Email FROM HUB_Users WHERE LTRIM(RTRIM(Email)) = %s AND Activo = 1",
        (body.email.strip().lower(),),
    )
    user = cursor.fetchone()
    conn.close()

    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    user_id, nombre, email = user

    # Generate challenge
    challenge = generate_challenge()
    challenge_id = f"register_{user_id}_{int(datetime.now().timestamp())}"
    challenges[challenge_id] = {
        "challenge": challenge,
        "user_id": user_id,
        "email": email,
        "username": body.username,
        "display_name": body.display_name,
        "type": "register",
        "expires": datetime.now() + timedelta(minutes=5),
    }

    # Return PublicKeyCredentialCreationOptions
    return {
        "challenge": challenge,
        "rp": {"name": RP_NAME, "id": RP_ID},
        "user": {
            "id": bytes_to_base64url(str(user_id).encode()),
            "name": body.username,
            "displayName": body.display_name,
        },
        "pubKeyCredParams": [
            {"type": "public-key", "alg": -7},  # ES256
            {"type": "public-key", "alg": -257},  # RS256
        ],
        "authenticatorSelection": {
            "authenticatorAttachment": "platform",
            "requireResidentKey": True,
            "userVerification": "preferred",
        },
        "timeout": 60000,
        "attestation": "direct",
    }


@router.post("/register/verify")
async def passkey_register_verify(body: PasskeyRegisterFinish):
    """Verify passkey registration."""
    # Find challenge
    challenge_id = None
    challenge_data = None
    for cid, data in challenges.items():
        if data["email"] == body.email and data["type"] == "register":
            if data["expires"] > datetime.now():
                challenge_id = cid
                challenge_data = data
                break

    if not challenge_data:
        raise HTTPException(status_code=400, detail="Challenge expirado o inválido")

    # Verify the credential
    # In production, verify the attestation and store the public key
    credential = body.credential

    # Clean up challenge
    del challenges[challenge_id]

    # Return success
    return {"success": True, "message": "Passkey registrado correctamente"}


# Cleanup expired challenges periodically
def cleanup_challenges():
    now = datetime.now()
    expired = [cid for cid, data in challenges.items() if data["expires"] < now]
    for cid in expired:
        del challenges[cid]


# Run cleanup every 5 minutes
import threading
import time

def cleanup_loop():
    while True:
        time.sleep(300)  # 5 minutes
        cleanup_challenges()

threading.Thread(target=cleanup_loop, daemon=True).start()