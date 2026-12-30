from collections.abc import AsyncGenerator
from typing import Any, Dict

from sqlalchemy import text
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from app.core.config import settings

connect_args: Dict[str, Any] = {}
engine_kwargs: Dict[str, Any] = {
    "echo": settings.DEBUG,
    "future": True,
    "pool_pre_ping": True,
}

if settings.DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}
elif "asyncpg" in settings.DATABASE_URL:
    # Disable prepared statement cache for Supabase PgBouncer transaction pooler compatibility
    connect_args = {"statement_cache_size": 0}
    if "supabase.co" in settings.DATABASE_URL or "supabase.com" in settings.DATABASE_URL:
        connect_args["ssl"] = "require"
    engine_kwargs["pool_size"] = 5
    engine_kwargs["max_overflow"] = 10

engine = create_async_engine(
    settings.DATABASE_URL,
    connect_args=connect_args,
    **engine_kwargs,
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
    autocommit=False,
)


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy ORM models."""
    pass


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """FastAPI dependency providing an async database session."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


async def init_db() -> None:
    """Create database tables on startup and apply lightweight column migrations."""
    import app.models  # noqa: F401

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

        if conn.dialect.name == "sqlite":
            result = await conn.execute(text("PRAGMA table_info(licenses)"))
            existing_cols = {row[1] for row in result.fetchall()}
            if "email_status" not in existing_cols:
                await conn.execute(
                    text(
                        "ALTER TABLE licenses ADD COLUMN email_status VARCHAR(20) NOT NULL DEFAULT 'pending'"
                    )
                )
            if "email_error" not in existing_cols:
                await conn.execute(
                    text(
                        "ALTER TABLE licenses ADD COLUMN email_error TEXT"
                    )
                )
