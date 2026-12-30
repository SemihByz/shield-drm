from datetime import datetime, timezone
import enum
import uuid
from typing import TYPE_CHECKING, List, Optional

from sqlalchemy import DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.activation import Activation
    from app.models.download_log import DownloadLog
    from app.models.product import Product


class LicenseStatus(str, enum.Enum):
    ACTIVE = "active"
    REVOKED = "revoked"
    EXPIRED = "expired"


class EmailStatus(str, enum.Enum):
    PENDING = "pending"
    SENT = "sent"
    FAILED = "failed"
    SKIPPED = "skipped"


class License(Base):
    """Cryptographically signed license key issued to a customer for a product."""

    __tablename__ = "licenses"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    product_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("products.id", ondelete="CASCADE"), index=True, nullable=False
    )
    license_key: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    customer_name: Mapped[str] = mapped_column(String(150), nullable=False)
    customer_email: Mapped[str] = mapped_column(String(255), index=True, nullable=False)
    status: Mapped[str] = mapped_column(
        String(20), default=LicenseStatus.ACTIVE.value, index=True, nullable=False
    )
    signature: Mapped[str] = mapped_column(String(128), nullable=False)
    email_status: Mapped[str] = mapped_column(
        String(20), default=EmailStatus.PENDING.value, nullable=False
    )
    email_error: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    product: Mapped["Product"] = relationship("Product", back_populates="licenses")
    activations: Mapped[List["Activation"]] = relationship(
        "Activation", back_populates="license", cascade="all, delete-orphan"
    )
    download_logs: Mapped[List["DownloadLog"]] = relationship(
        "DownloadLog", back_populates="license", cascade="all, delete-orphan"
    )
