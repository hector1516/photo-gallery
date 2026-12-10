"""WebAuthn (passkey) endpoints — tabla compartida `HUB_Passkeys`.

Las passkeys son las MISMAS de Admon y Field: tabla `HUB_Passkeys`, RP raíz
`ecc-sa.com.mx`. El `RpId` de la credencial debe coincidir con `RP_ID`; las
legacy de Field (`field.ecc-sa.com.mx`) no se pueden usar aquí porque el
navegador exige que el rpId coincida con el dominio de la página.

- Login discoverable: el cliente pide opciones sin email y el navegador elige
  la credencial; el backend resuelve al usuario por `CredentialId`.
- El challenge viaja en un JWT (sobrevive reinicios y varios workers) y
  caduca a los 5 minutos.
- No se emite token sin verificar la firma contra la llave pública guardada.
"""
import base64
import json
import os
import time
from typing import Optional
from urllib.parse import urlparse

import jwt as pyjwt
import pymssql
from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel
from webauthn import (
    generate_authentication_options,
    generate_registration_options,
    options_to_json,
    verify_authentication_response,
    verify_registration_response,
)
from webauthn.helpers.structs import (
    AuthenticatorAttachment,
    AuthenticatorSelectionCriteria,
    AuthenticatorTransport,
    PublicKeyCredentialDescriptor,
    PublicKeyCredentialType,
    ResidentKeyRequirement,
    UserVerificationRequirement,
)

from .db import get_connection

router = APIRouter(prefix="/api/passkey", tags=["passkey"])

# --- Configuración ---------------------------------------------------------
# El RP es el raíz: `photos.ecc-sa.com.mx` cuelga de `ecc-sa.com.mx`, así que
# el navegador acepta la credencial registrada en Admon con el mismo rpId.
RP_ID = os.getenv("WEBAUTHN_RP_ID", "ecc-sa.com.mx")
RP_NAME = "ECCSA"
CHALLENGE_TTL = 5 * 60
SECRET_CONFIG_KEY = "photo_gallery_passkey_secret"

_secret_cache: dict[str, str] = {}


# --- Modelos ---------------------------------------------------------------


class PasskeyLoginStart(BaseModel):
    email: Optional[str] = None


class PasskeyLoginFinish(BaseModel):
    credential: dict
    state: str


class PasskeyRegisterStart(BaseModel):
    email: Optional[str] = None
    display_name: Optional[str] = None


class PasskeyRegisterFinish(BaseModel):
    credential: dict
    state: str


# --- Encoding --------------------------------------------------------------


def base64url_to_bytes(b64url: str) -> bytes:
    """base64url (sin padding) -> bytes."""
    padding = "=" * (-len(b64url) % 4)
    return base64.urlsafe_b64decode(b64url + padding)


def bytes_to_base64url(data: bytes) -> str:
    """bytes -> base64url (sin padding)."""
    return base64.urlsafe_b64encode(data).decode("ascii").rstrip("=")


# --- Secreto de los challenges --------------------------------------------


def _passkey_secret() -> str:
    """Secreto HS256 para los JWT de los challenges.

    Orden: env PASSKEY_JWT_SECRET > HUB_Config 'photo_gallery_passkey_secret'
    (se genera y persiste la primera vez).
    """
    if _secret_cache.get("secret"):
        return _secret_cache["secret"]
    env = os.getenv("PASSKEY_JWT_SECRET")
    if env:
        _secret_cache["secret"] = env
        return env

    conn = get_connection()
    try:
        cursor = conn.cursor(as_dict=True)
        cursor.execute("SELECT Valor FROM HUB_Config WHERE Clave = %s", (SECRET_CONFIG_KEY,))
        row = cursor.fetchone()
        secret = (row.get("Valor") or "").strip() if row else ""
        if not secret:
            secret = base64.urlsafe_b64encode(os.urandom(48)).decode("ascii").rstrip("=")
            cursor.execute(
                "UPDATE HUB_Config SET Valor = %s, Actualizado = GETDATE() WHERE Clave = %s",
                (secret, SECRET_CONFIG_KEY),
            )
            if cursor.rowcount == 0:
                cursor.execute(
                    "INSERT INTO HUB_Config (Clave, Valor, Actualizado) VALUES (%s, %s, GETDATE())",
                    (SECRET_CONFIG_KEY, secret),
                )
            conn.commit()
    finally:
        conn.close()
    _secret_cache["secret"] = secret
    return secret


# --- Origin ----------------------------------------------------------------


def _is_allowed_origin(origin: str) -> bool:
    """Allowlist: https://ecc-sa.com.mx o cualquier subdominio
    (*.ecc-sa.com.mx), más localhost para desarrollo."""
    if not origin:
        return False
    p = urlparse(origin)
    if p.hostname in ("localhost", "127.0.0.1"):
        return True
    if p.scheme != "https":
        return False
    host = p.hostname or ""
    return host == "ecc-sa.com.mx" or host.endswith(".ecc-sa.com.mx")


def _origin_for_request(request: Request) -> str:
    """Origin real de la petición, validado contra la allowlist."""
    origin = request.headers.get("origin", "") if request else ""
    if not _is_allowed_origin(origin):
        raise HTTPException(status_code=400, detail="Origin no permitido")
    return origin


# --- Challenges (JWT stateless) -------------------------------------------


def _issue_challenge(purpose: str):
    """Challenge aleatorio envuelto en JWT stateless (seguro entre reinicios)."""
    raw = os.urandom(32)
    now = int(time.time())
    token = pyjwt.encode(
        {"purpose": purpose, "ch": bytes_to_base64url(raw), "iat": now, "exp": now + CHALLENGE_TTL},
        _passkey_secret(),
        algorithm="HS256",
    )
    return token, raw


def _read_challenge(state: str, purpose: str) -> bytes:
    try:
        data = pyjwt.decode(state, _passkey_secret(), algorithms=["HS256"])
    except pyjwt.ExpiredSignatureError:
        raise HTTPException(status_code=400, detail="Desafío expirado, intenta de nuevo")
    except pyjwt.InvalidTokenError:
        raise HTTPException(status_code=400, detail="Desafío inválido")
    if data.get("purpose") != purpose or not data.get("ch"):
        raise HTTPException(status_code=400, detail="Desafío inválido")
    return base64url_to_bytes(data["ch"])


# --- DB --------------------------------------------------------------------


def _user_by_id(cursor, user_id: int):
    cursor.execute(
        "SELECT Id, Nombre, Email FROM HUB_Users WHERE Id = %s AND Activo = 1",
        (user_id,),
    )
    return cursor.fetchone()


def _user_by_email(cursor, email: str):
    cursor.execute(
        "SELECT Id, Nombre, Email FROM HUB_Users "
        "WHERE LTRIM(RTRIM(Email)) = %s AND Activo = 1",
        (email.strip().lower(),),
    )
    return cursor.fetchone()


def _passkeys_for_user(cursor, user_id: int):
    """Credenciales del usuario con el rpId de esta app."""
    cursor.execute(
        "SELECT CredentialId, Transports FROM HUB_Passkeys "
        "WHERE IdUsuario = %s AND RpId = %s ORDER BY FechaCreacion DESC",
        (user_id, RP_ID),
    )
    return cursor.fetchall()


def _parse_transports(value) -> list:
    known = {t.value for t in AuthenticatorTransport}
    if not value:
        return []
    if isinstance(value, str):
        items = [part.strip() for part in value.split(",")]
    else:
        items = [str(part).strip() for part in value]
    return [AuthenticatorTransport(item) for item in items if item in known]


def _transports_string(credential: dict) -> str:
    response = credential.get("response") or {}
    transports = response.get("transports") or credential.get("transports") or []
    valid = sorted({t.value for t in _parse_transports(transports)})
    return ",".join(valid)


def _descriptor(credential_id: str, transports) -> PublicKeyCredentialDescriptor:
    return PublicKeyCredentialDescriptor(
        id=base64url_to_bytes(credential_id),
        type=PublicKeyCredentialType.PUBLIC_KEY,
        transports=_parse_transports(transports),
    )


def _credential_id_of(credential: dict) -> str:
    raw = credential.get("id") or credential.get("rawId")
    if not isinstance(raw, str) or not raw:
        raise HTTPException(status_code=400, detail="Passkey inválida")
    return raw


def _issue_token(user) -> dict:
    """Token simple `email|timestamp`, el mismo contrato que Admon y Field."""
    user_id, nombre, email = user
    timestamp = int(time.time())
    return {
        "token": f"{email}|{timestamp}",
        "user": {"id": user_id, "nombre": nombre, "email": email},
        "expiresAt": (timestamp + 7 * 24 * 3600) * 1000,
    }


def _current_user(authorization: str | None = Header(None), token: str | None = None):
    """Sesión válida (mismo `email|timestamp` que usa Admon)."""
    from .main import get_current_user, get_token

    return get_current_user(get_token(authorization=authorization, token=token))


# --- Login -----------------------------------------------------------------


@router.post("/login/options")
def passkey_login_options(body: Optional[PasskeyLoginStart] = None):
    """Opciones de autenticación. Acepta body vacío (flujo discoverable)."""
    email = body.email.strip().lower() if body and body.email else None
    allow_credentials: list[PublicKeyCredentialDescriptor] = []

    if email:
        conn = get_connection()
        try:
            cursor = conn.cursor()
            user = _user_by_email(cursor, email)
            if not user:
                raise HTTPException(status_code=404, detail="Usuario no encontrado")
            allow_credentials = [
                _descriptor(credential_id, transports)
                for credential_id, transports in _passkeys_for_user(cursor, user[0])
            ]
        finally:
            conn.close()

    # El challenge del JWT debe ser EXACTAMENTE el que se manda al navegador:
    # si difieren, la verificación falla siempre con InvalidChallenge.
    state, challenge = _issue_challenge("login")
    options = generate_authentication_options(
        rp_id=RP_ID,
        challenge=challenge,
        allow_credentials=allow_credentials or None,
        user_verification=UserVerificationRequirement.PREFERRED,
        timeout=60000,
    )
    return {"options": json.loads(options_to_json(options)), "state": state, "rp": RP_ID}


@router.post("/login/verify")
def passkey_login_verify(body: PasskeyLoginFinish, request: Request = None):
    """Verifica la aserción de la passkey y emite el token."""
    challenge = _read_challenge(body.state, "login")
    origin = _origin_for_request(request)
    credential = body.credential or {}
    credential_id = _credential_id_of(credential)

    conn = get_connection()
    try:
        cursor = conn.cursor(as_dict=True)
        cursor.execute(
            "SELECT p.Id, p.IdUsuario, p.CredentialId, p.PublicKey, p.SignCount, p.RpId, "
            "u.Id AS UId, u.Nombre, u.Email, u.Activo "
            "FROM HUB_Passkeys p JOIN HUB_Users u ON u.Id = p.IdUsuario "
            "WHERE p.CredentialId = %s",
            (credential_id,),
        )
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=401, detail="Passkey no reconocida en este equipo")

        # Passkeys legacy (field.ecc-sa.com.mx) no sirven aquí: el navegador
        # exige que el rpId coincida con el dominio actual.
        cred_rp = (row.get("RpId") or "").strip()
        if cred_rp != RP_ID:
            raise HTTPException(
                status_code=401,
                detail="Tu passkey es de otra app (Field/HUB). Crea una aquí desde Admon.",
            )
        if not row.get("Activo"):
            raise HTTPException(status_code=401, detail="Usuario no válido o inactivo")

        # El userHandle debe corresponder al dueño de la credencial.
        try:
            raw_handle = (credential.get("response") or {}).get("userHandle")
            handle_uid = (
                int(base64url_to_bytes(raw_handle).decode("utf-8")) if raw_handle else row["IdUsuario"]
            )
        except Exception:
            handle_uid = row["IdUsuario"]
        if handle_uid != row["IdUsuario"]:
            raise HTTPException(status_code=401, detail="Passkey no válida para este usuario")

        try:
            verification = verify_authentication_response(
                credential=credential,
                expected_challenge=challenge,
                expected_rp_id=RP_ID,
                expected_origin=origin,
                credential_public_key=base64url_to_bytes(row["PublicKey"]),
                credential_current_sign_count=int(row["SignCount"] or 0),
                require_user_verification=False,
            )
        except Exception as exc:
            print(f"[passkey] login FAIL cred={credential_id[:12]}: {exc}", flush=True)
            raise HTTPException(status_code=401, detail="No se pudo verificar la passkey")

        # El sign count es anti-replay best effort; no bloquea el login.
        try:
            cursor.execute(
                "UPDATE HUB_Passkeys SET SignCount = %s, UltimoUso = GETDATE() WHERE Id = %s",
                (int(verification.new_sign_count), row["Id"]),
            )
            conn.commit()
        except Exception:
            pass
    finally:
        conn.close()

    return _issue_token((row["UId"], row["Nombre"], row["Email"]))


# --- Registro --------------------------------------------------------------


@router.post("/register/options")
def passkey_register_options(
    body: Optional[PasskeyRegisterStart] = None,
    current_user: dict = Depends(_current_user),
    request: Request = None,
):
    """Opciones para registrar una passkey nueva (requiere sesión)."""
    _origin_for_request(request)

    conn = get_connection()
    try:
        cursor = conn.cursor()
        exclude_credentials = [
            _descriptor(credential_id, transports)
            for credential_id, transports in _passkeys_for_user(cursor, current_user["id"])
        ]
    finally:
        conn.close()

    state, challenge = _issue_challenge("register")
    options = generate_registration_options(
        rp_id=RP_ID,
        rp_name=RP_NAME,
        challenge=challenge,
        user_id=str(current_user["id"]).encode("utf-8"),
        user_name=current_user["email"],
        user_display_name=(body.display_name if body else None) or current_user["nombre"],
        authenticator_selection=AuthenticatorSelectionCriteria(
            authenticator_attachment=AuthenticatorAttachment.PLATFORM,
            resident_key=ResidentKeyRequirement.REQUIRED,
            user_verification=UserVerificationRequirement.PREFERRED,
        ),
        exclude_credentials=exclude_credentials or None,
        timeout=60000,
    )
    return {"options": json.loads(options_to_json(options)), "state": state}


@router.post("/register/verify")
def passkey_register_verify(
    body: PasskeyRegisterFinish,
    current_user: dict = Depends(_current_user),
    request: Request = None,
):
    """Verifica la attestation y guarda la passkey en `HUB_Passkeys`."""
    challenge = _read_challenge(body.state, "register")
    origin = _origin_for_request(request)
    credential = body.credential or {}

    try:
        verification = verify_registration_response(
            credential=credential,
            expected_challenge=challenge,
            expected_rp_id=RP_ID,
            expected_origin=origin,
            require_user_verification=False,
        )
    except Exception as exc:
        print(f"[passkey] register FAIL uid={current_user['id']}: {exc}", flush=True)
        raise HTTPException(status_code=400, detail="No se pudo registrar la passkey")

    cred_id = bytes_to_base64url(verification.credential_id)
    pubkey = bytes_to_base64url(verification.credential_public_key)
    transports = _transports_string(credential)
    label = "Mi equipo"[:100]

    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT Id FROM HUB_Passkeys WHERE CredentialId = %s", (cred_id,))
        if cursor.fetchone():
            raise HTTPException(status_code=400, detail="Esta passkey ya está registrada")
        cursor.execute(
            "INSERT INTO HUB_Passkeys "
            "(IdUsuario, CredentialId, PublicKey, SignCount, Transports, Etiqueta, RpId) "
            "VALUES (%s, %s, %s, %s, %s, %s, %s)",
            (
                current_user["id"],
                cred_id,
                pubkey,
                int(verification.sign_count or 0),
                transports,
                label,
                RP_ID,
            ),
        )
        conn.commit()
    except HTTPException:
        raise
    except pymssql.Error as exc:
        message = str(exc)
        if "2601" in message or "2627" in message:
            raise HTTPException(status_code=409, detail="Esta passkey ya está registrada")
        raise HTTPException(status_code=500, detail="Error al guardar la passkey")
    finally:
        conn.close()

    return {"ok": True, "message": "Passkey registrada correctamente"}


@router.get("/mine")
def passkey_mine(current_user: dict = Depends(_current_user)):
    """Passkeys del usuario con el rpId de esta app."""
    conn = get_connection()
    try:
        cursor = conn.cursor(as_dict=True)
        cursor.execute(
            "SELECT Id, Etiqueta, FechaCreacion, UltimoUso, RpId FROM HUB_Passkeys "
            "WHERE IdUsuario = %s AND RpId = %s ORDER BY FechaCreacion DESC",
            (current_user["id"], RP_ID),
        )
        rows = [dict(r) for r in cursor.fetchall()]
    finally:
        conn.close()
    for r in rows:
        for k in ("FechaCreacion", "UltimoUso"):
            if r.get(k) is not None:
                r[k] = str(r[k])
        r["EsNueva"] = (r.get("RpId") or "").strip() == RP_ID
    return {"passkeys": rows}
