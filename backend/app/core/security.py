from datetime import datetime, timedelta, timezone
import secrets
from typing import Any, Dict, Optional

import bcrypt
from jose import JWTError, jwt

from app.core.config import settings


def hash_password(password: str) -> str:
    """Hash a plaintext password using bcrypt."""
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password.encode("utf-8"), salt)
    return hashed.decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against a stored bcrypt hash."""
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8"),
            hashed_password.encode("utf-8"),
        )
    except ValueError:
        return False


def create_access_token(subject: str, expires_delta: Optional[timedelta] = None) -> str:
    """Create a signed JWT access token for a seller user ID."""
    now = datetime.now(timezone.utc)
    expire = now + (
        expires_delta
        if expires_delta is not None
        else timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    payload = {
        "sub": subject,
        "iat": now,
        "exp": expire,
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_access_token(token: str) -> Optional[str]:
    """Decode a JWT access token and return the subject (user ID) if valid."""
    try:
        payload = jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.ALGORITHM],
        )
        subject: Optional[str] = payload.get("sub")
        return subject
    except JWTError:
        return None


def generate_api_key() -> str:
    """Generate a cryptographically strong seller API key."""
    return f"sk_live_{secrets.token_urlsafe(32)}"


def create_delivery_token(
    license_key: str,
    product_id: str,
    expires_hours: Optional[int] = None,
) -> str:
    """
    Create a time-limited signed JWT delivery token for one-click customer
    portal access and watermarked PDF download.
    """
    now = datetime.now(timezone.utc)
    hours = (
        expires_hours
        if expires_hours is not None
        else settings.DELIVERY_TOKEN_EXPIRE_HOURS
    )
    expire = now + timedelta(hours=hours)
    payload: Dict[str, Any] = {
        "type": "delivery",
        "license_key": license_key.strip().upper(),
        "product_id": product_id,
        "iat": now,
        "exp": expire,
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def verify_delivery_token(token: str) -> Optional[Dict[str, str]]:
    """
    Verify a delivery token's signature and expiration.
    Returns {"license_key": ..., "product_id": ...} if valid, else None.
    """
    try:
        payload = jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.ALGORITHM],
        )
        if payload.get("type") != "delivery":
            return None
        license_key = payload.get("license_key")
        product_id = payload.get("product_id")
        if not isinstance(license_key, str) or not isinstance(product_id, str):
            return None
        return {"license_key": license_key, "product_id": product_id}
    except JWTError:
        return None
