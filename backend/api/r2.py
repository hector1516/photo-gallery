"""Cliente para Cloudflare R2 (S3-compatible).

El import no toca la red ni exige credenciales: solo `get_r2_client()` y
`photo_url()` fallan al usarse si faltan variables.
"""
import os
import boto3

R2_ENDPOINT = os.getenv("R2_ENDPOINT", "https://84ec9dbdadf08ff9de06c52939172ba4.r2.cloudflarestorage.com")
R2_ACCESS_KEY = os.getenv("R2_ACCESS_KEY", "")
R2_SECRET_KEY = os.getenv("R2_SECRET_KEY", "")
R2_BUCKET = os.getenv("R2_BUCKET", "eccsa-photo-gallery")
R2_PUBLIC_BASE = os.getenv("R2_PUBLIC_BASE", "")


def get_r2_client():
    return boto3.client(
        "s3",
        endpoint_url=R2_ENDPOINT,
        aws_access_key_id=R2_ACCESS_KEY,
        aws_secret_access_key=R2_SECRET_KEY,
        region_name="auto",
    )


def photo_url(key: str) -> str:
    """URL pública de una foto.

    Con `R2_PUBLIC_BASE` (dominio público del bucket) arma la URL directa. Sin
    ella genera un presigned GET de una hora contra el endpoint S3.
    """
    if R2_PUBLIC_BASE:
        return f"{R2_PUBLIC_BASE.rstrip('/')}/{key}"
    return get_r2_client().generate_presigned_url(
        "get_object",
        Params={"Bucket": R2_BUCKET, "Key": key},
        ExpiresIn=3600,
    )
