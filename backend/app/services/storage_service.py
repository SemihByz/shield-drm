from pathlib import Path
from typing import Optional

import httpx

from app.core.config import settings

SUPABASE_PREFIX = "supabase://"


def _use_supabase() -> bool:
    return (
        settings.STORAGE_BACKEND.lower() == "supabase"
        and bool(settings.SUPABASE_URL.strip())
        and bool(settings.SUPABASE_SERVICE_ROLE_KEY.strip())
    )


def _supabase_headers(content_type: Optional[str] = None) -> dict[str, str]:
    key = settings.SUPABASE_SERVICE_ROLE_KEY.strip()
    headers = {
        "Authorization": f"Bearer {key}",
        "apikey": key,
    }
    if content_type:
        headers["Content-Type"] = content_type
    return headers


def _object_url(object_key: str) -> str:
    base = settings.SUPABASE_URL.rstrip("/")
    bucket = settings.SUPABASE_STORAGE_BUCKET.strip()
    return f"{base}/storage/v1/object/{bucket}/{object_key}"


async def save_product_pdf(product_id: str, content: bytes) -> str:
    """Persist master PDF bytes to local disk or Supabase Storage and return file_path locator."""
    object_key = f"{product_id}.pdf"

    if _use_supabase():
        url = _object_url(object_key)
        headers = {
            **_supabase_headers("application/pdf"),
            "x-upsert": "true",
        }
        async with httpx.AsyncClient(timeout=30.0) as client:
            res = await client.post(url, headers=headers, content=content)
            if res.status_code >= 400:
                raise RuntimeError(
                    f"Supabase Storage upload failed ({res.status_code}): {res.text}"
                )
        return f"{SUPABASE_PREFIX}{object_key}"

    storage_dir = Path(settings.STORAGE_DIR)
    storage_dir.mkdir(parents=True, exist_ok=True)
    dest_path = storage_dir / object_key
    dest_path.write_bytes(content)
    return str(dest_path)


async def read_product_pdf_bytes(file_path: Optional[str]) -> Optional[bytes]:
    """Read master PDF bytes from local filesystem or Supabase Storage."""
    if not file_path:
        return None

    if file_path.startswith(SUPABASE_PREFIX):
        if not _use_supabase():
            return None
        object_key = file_path[len(SUPABASE_PREFIX) :]
        url = _object_url(object_key)
        async with httpx.AsyncClient(timeout=30.0) as client:
            res = await client.get(url, headers=_supabase_headers())
            if res.status_code == 200:
                return res.content
            return None

    path = Path(file_path)
    if not path.is_file():
        return None
    return path.read_bytes()


def has_product_pdf(file_path: Optional[str]) -> bool:
    """Fast check whether a product has a stored PDF locator."""
    if not file_path:
        return False
    if file_path.startswith(SUPABASE_PREFIX):
        return _use_supabase()
    return Path(file_path).is_file()


async def delete_product_pdf(file_path: Optional[str]) -> None:
    """Remove stored master PDF from local disk or Supabase Storage."""
    if not file_path:
        return

    if file_path.startswith(SUPABASE_PREFIX):
        if not _use_supabase():
            return
        object_key = file_path[len(SUPABASE_PREFIX) :]
        url = _object_url(object_key)
        async with httpx.AsyncClient(timeout=20.0) as client:
            await client.delete(url, headers=_supabase_headers())
        return

    Path(file_path).unlink(missing_ok=True)
