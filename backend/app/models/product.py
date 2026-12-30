from datetime import datetime, timezone
import uuid
from typing import TYPE_CHECKING, List, Optional

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.download_log import DownloadLog
    from app.models.license import License
    from app.models.user import User


class Product(Base):
    """Digital product (e.g., PDF e-book, guide, template) protected by licensing."""

    __tablename__ = "products"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    seller_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    slug_prefix: Mapped[str] = mapped_column(String(16), default="PROD", nullable=False)
    file_path: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    original_filename: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    file_size_bytes: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    max_devices: Mapped[int] = mapped_column(Integer, default=2, nullable=False)
    max_ips: Mapped[int] = mapped_column(Integer, default=3, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    seller: Mapped["User"] = relationship("User", back_populates="products")
    licenses: Mapped[List["License"]] = relationship(
        "License", back_populates="product", cascade="all, delete-orphan"
    )
    download_logs: Mapped[List["DownloadLog"]] = relationship(
        "DownloadLog", back_populates="product", cascade="all, delete-orphan"
    )
