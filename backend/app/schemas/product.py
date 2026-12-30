from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class ProductCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=200, examples=["Cybersecurity Field Guide"])
    description: Optional[str] = Field(default=None, max_length=2000)
    slug_prefix: str = Field(
        default="PROD",
        min_length=2,
        max_length=16,
        description="Prefix used when generating license keys (e.g., EBOOK, UIKIT).",
    )
    max_devices: int = Field(default=2, ge=1, le=100, description="Max unique HWIDs per license.")
    max_ips: int = Field(default=3, ge=1, le=500, description="Max unique IP addresses per license.")


class ProductUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=200)
    description: Optional[str] = Field(default=None, max_length=2000)
    max_devices: Optional[int] = Field(default=None, ge=1, le=100)
    max_ips: Optional[int] = Field(default=None, ge=1, le=500)


class ProductResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    seller_id: str
    name: str
    description: Optional[str]
    slug_prefix: str
    original_filename: Optional[str]
    file_size_bytes: int
    max_devices: int
    max_ips: int
    created_at: datetime
