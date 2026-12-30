import base64
import hashlib
from pathlib import Path
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env file."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    APP_NAME: str = "DRM & Anti-Leak Licensing Platform"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    # Database
    DATABASE_URL: str = "sqlite+aiosqlite:///./itp_platform.db"

    # JWT Authentication & Delivery Tokens
    SECRET_KEY: str = "dev-jwt-secret-key-change-in-production-min-32-chars"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours
    DELIVERY_TOKEN_EXPIRE_HOURS: int = 72  # 3 days

    # License & Forensic Cryptography
    LICENSE_HMAC_SECRET: str = "dev-hmac-secret-key-change-in-production-min-32-chars"
    FORENSIC_FERNET_KEY: str = ""

    # Real SMTP Email Delivery
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_NAME: str = "ShieldDRM Teslimat"
    SMTP_USE_TLS: bool = True
    FRONTEND_URL: str = "http://localhost:3000"

    # File Storage & Inspection Limits
    STORAGE_DIR: str = "./storage/originals"
    MAX_UPLOAD_SIZE_MB: int = 50
    MAX_INSPECT_PAGES: int = 200

    # Proxy & Network Security
    # Keep False unless running behind a trusted reverse proxy (Nginx, Cloudflare, etc.)
    TRUST_PROXY_HEADERS: bool = False

    # CORS
    CORS_ORIGINS: List[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]

    @field_validator("STORAGE_DIR")
    @classmethod
    def ensure_storage_dir(cls, v: str) -> str:
        Path(v).mkdir(parents=True, exist_ok=True)
        return v

    def get_fernet_key(self) -> bytes:
        """Return a valid 32-byte URL-safe base64 Fernet key."""
        if self.FORENSIC_FERNET_KEY:
            return self.FORENSIC_FERNET_KEY.encode("utf-8")
        digest = hashlib.sha256(self.SECRET_KEY.encode("utf-8")).digest()
        return base64.urlsafe_b64encode(digest)


settings = Settings()
