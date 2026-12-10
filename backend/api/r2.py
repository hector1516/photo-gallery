"""Cliente para Cloudflare R2 (S3-compatible)."""
import os
import boto3

R2_ENDPOINT = os.getenv("R2_ENDPOINT", "https://84ec9dbdadf08ff9de06c52939172ba4.r2.cloudflarestorage.com")
R2_ACCESS_KEY = os.getenv("R2_ACCESS_KEY", "")
R2_SECRET_KEY = os.getenv("R2_SECRET_KEY", "")
R2_BUCKET = os.getenv("R2_BUCKET", "eccsa-photo-gallery")


def get_r2_client():
    return boto3.client(
        "s3",
        endpoint_url=R2_ENDPOINT,
        aws_access_key_id=R2_ACCESS_KEY,
        aws_secret_access_key=R2_SECRET_KEY,
        region_name="auto",
    )