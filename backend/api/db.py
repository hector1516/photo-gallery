"""Conexión a SQL Server (pymssql).

Mismos nombres de variables que Admon y Field (`HUB_DB_*`) para que hereden
del `.env.global` de Arcane sin configuración duplicada.
"""
import os

import pymssql


def db_config():
    """Configuración de la BD. Falla al arrancar si falta la contraseña."""
    cfg = {
        "server": os.getenv("HUB_DB_SERVER", "10.188.141.15"),
        "user": os.getenv("HUB_DB_USER", "sa"),
        "password": os.getenv("HUB_DB_PASSWORD", ""),
        "database": os.getenv("HUB_DB_DATABASE", "ECCSA_Admon"),
    }
    if not cfg["password"]:
        raise RuntimeError("HUB_DB_PASSWORD no definida — no se puede conectar a la BD")
    return cfg


def get_connection():
    return pymssql.connect(**db_config())
