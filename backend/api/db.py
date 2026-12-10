"""Conexión a SQL Server (pymssql)."""
import os
import pymssql

SQL_SERVER = os.getenv("SQL_SERVER", "10.188.141.15")
SQL_DATABASE = os.getenv("SQL_DATABASE", "ECCSA_Admon")
SQL_USER = os.getenv("SQL_USER", "sa")
SQL_PASSWORD = os.getenv("SQL_PASSWORD", "")


def get_connection():
    return pymssql.connect(
        server=SQL_SERVER,
        user=SQL_USER,
        password=SQL_PASSWORD,
        database=SQL_DATABASE,
    )