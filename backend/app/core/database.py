from collections.abc import AsyncGenerator

from sqlalchemy import text
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from app.core.config import settings

connect_args = {}
if settings.DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

engine = create_async_engine(
    settings.DATABASE_URL,
    echo=settings.DEBUG,
    future=True,
    connect_args=connect_args,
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
    # Import models so Base.metadata registers all tables
    import app.models  # noqa: F401

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

        # Lightweight migration for existing SQLite databases when new columns are added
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
                    text("ALTER TABLE licenses ADD COLUMN email_error TEXT")
                )
