from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr


class DeliveryInfoResponse(BaseModel):
    product_id: str
    product_name: str
    product_description: Optional[str] = None
    has_pdf: bool
    original_filename: Optional[str] = None
    license_key: str
    customer_name: str
    customer_email: EmailStr
    status: str
    active_devices: int
    max_devices: int
    expires_at: Optional[datetime] = None
