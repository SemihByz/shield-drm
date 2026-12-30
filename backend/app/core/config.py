import base64
import hashlib
import json
from pathlib import Path
from typing import Any, List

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

    APP_NAME: str = "ShieldDRM — Dynamic Licensing & Anti-Leak Platform"
    APP_VERSION: str = "2.0.0"
    ENVIRONMENT: str = "development"
    DEBUG: bool = False

    # Database (SQLite locally, Supabase PostgreSQL in production)
    DATABASE_URL: str = "sqlite+aiosqlite:///./itp_platform.db"

    # JWT Authentication & Delivery Tokens
    SECRET_KEY: str = "dev-jwt-secret-key-change-in-production-min-32-chars"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours
    DELIVERY_TOKEN_EXPIRE_HOURS: int = 72  # 3 days

    # License & Forensic Cryptography
    LICENSE_HMAC_SECRET: str = "dev-hmac-secret-key-change-in-production-min-32-chars"
    FORENSIC_FERNET_KEY: str = ""

    # Email Delivery: Resend HTTP API (preferred in cloud) or SMTP
    RESEND_API_KEY: str = ""
    RESEND_FROM_EMAIL: str = "ShieldDRM <onboarding@resend.dev>"
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_NAME: str = "ShieldDRM Teslimat"
    SMTP_USE_TLS: bool = True
    FRONTEND_URL: str = "http://localhost:3000"

    # Persistent File Storage ("local" for dev/tests, "supabase" for production)
    STORAGE_BACKEND: str = "local"
    STORAGE_DIR: str = "./storage/originals"
    SUPABASE_URL: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    SUPABASE_STORAGE_BUCKET: str = "originals"

    MAX_UPLOAD_SIZE_MB: int = 50
    MAX_INSPECT_PAGES: int = 200

    # One-Click Live Demo Account
    DEMO_ENABLED: bool = True
    DEMO_EMAIL: str = "demo@shielddrm.app"

    # Proxy & Network Security
    TRUST_PROXY_HEADERS: bool = False

    # CORS (accepts JSON array or comma-separated origins string)
    CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://semihbyz.github.io",
    ]

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def normalize_database_url(cls, v: str) -> str:
        if not isinstance(v, str):
            return v
        url = v.strip()
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql+asyncpg://", 1)
        elif url.startswith("postgresql://") and "+asyncpg" not in url:
            url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
        # asyncpg does not accept libpq query params like sslmode=require
        if "asyncpg" in url and "sslmode=" in url:
            from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

            parts = urlsplit(url)
            filtered = [
                (k, val)
                for k, val in parse_qsl(parts.query, keep_blank_values=True)
                if k.lower() != "sslmode"
            ]
            url = urlunsplit(parts._replace(query=urlencode(filtered)))
        return url

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, v: Any) -> List[str]:
        if isinstance(v, list):
            return v
        if isinstance(v, str):
            raw = v.strip()
            if raw.startswith("["):
                return json.loads(raw)
            return [item.strip() for item in raw.split(",") if item.strip()]
        return ["http://localhost:3000"]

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
