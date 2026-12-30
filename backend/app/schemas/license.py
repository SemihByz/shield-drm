from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class LicenseCreateRequest(BaseModel):
    product_id: str
    customer_name: str = Field(..., min_length=2, max_length=150)
    customer_email: EmailStr
    expires_at: Optional[datetime] = Field(
        default=None, description="Optional UTC expiration timestamp."
    )
    send_email: bool = Field(
        default=True,
        description="Automatically dispatch license delivery email via SMTP.",
    )
    attach_pdf: bool = Field(
        default=False,
        description="Attach dynamically watermarked PDF directly to the delivery email.",
    )


class LicenseResendEmailRequest(BaseModel):
    attach_pdf: bool = Field(
        default=False,
        description="Attach dynamically watermarked PDF when resending.",
    )


class ActivationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    hwid_fingerprint: str
    ip_address: str
    device_label: Optional[str]
    first_activated_at: datetime
    last_seen_at: datetime


class LicenseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    product_id: str
    license_key: str
    customer_name: str
    customer_email: EmailStr
    status: str
    email_status: str = "pending"
    email_error: Optional[str] = None
    delivery_url: Optional[str] = None
    expires_at: Optional[datetime]
    created_at: datetime
    activations: List[ActivationResponse] = Field(default_factory=list)


class LicenseVerifyRequest(BaseModel):
    license_key: str = Field(..., min_length=8, max_length=64)
    hwid_fingerprint: Optional[str] = Field(
        default=None,
        min_length=3,
        max_length=255,
        description="Optional device HWID to check if this device is already bound.",
    )


class LicenseVerifyResponse(BaseModel):
    valid: bool
    status: str
    license_key: str
    product_id: str
    customer_name: str
    expires_at: Optional[datetime]
    active_devices: int
    max_devices: int
    device_bound: Optional[bool] = None
    message: str


class LicenseActivateRequest(BaseModel):
    license_key: str = Field(..., min_length=8, max_length=64)
    hwid_fingerprint: str = Field(..., min_length=3, max_length=255)
    device_label: Optional[str] = Field(default=None, max_length=150)
    ip_address: Optional[str] = Field(
        default=None,
        max_length=45,
        description=(
            "Optional client IP override for authenticated seller server-to-server calls "
            "(requires valid X-API-Key owning the product). Ignored on public requests."
        ),
    )


class LicenseActivateResponse(BaseModel):
    activated: bool
    license_key: str
    product_id: str
    hwid_fingerprint: str
    ip_address: str
    active_devices: int
    max_devices: int
    active_ips: int
    max_ips: int
    message: str
