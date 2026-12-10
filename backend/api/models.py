"""Pydantic models para photo-gallery."""
from pydantic import BaseModel
from typing import Optional


class LoginRequest(BaseModel):
    email: str
    password: str


class PhotoOut(BaseModel):
    id: int
    fecha: str
    url: str
    tamaño: int
    mime_type: str
    created_at: str