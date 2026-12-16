"""Pydantic models para photo-gallery."""
from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class PhotoOut(BaseModel):
    id: int
    fecha: str
    url: str
    tamaño: int
    mime_type: str
    created_at: str
    tipo: Optional[str] = None
    referencia: Optional[str] = None
    nota: Optional[str] = None

    class Config:
        from_attributes = True


class PhotoUploadResponse(BaseModel):
    id: int
    url: str
    fecha: str
    tipo: Optional[str] = None
    referencia: Optional[str] = None


class PasskeyLoginStart(BaseModel):
    email: EmailStr


class PasskeyLoginFinish(BaseModel):
    email: EmailStr
    credential: dict


class PasskeyRegisterStart(BaseModel):
    email: EmailStr
    username: str
    display_name: str


class PasskeyRegisterFinish(BaseModel):
    email: EmailStr
    credential: dict


class HealthResponse(BaseModel):
    status: str
    app: str