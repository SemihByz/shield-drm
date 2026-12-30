from datetime import datetime
from typing import Any, Dict, Optional

from pydantic import BaseModel, ConfigDict


class DownloadLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    license_id: str
    product_id: str
    ip_address: str
    user_agent: Optional[str]
    forensic_hash: str
    downloaded_at: datetime


class ForensicInspectResponse(BaseModel):
    detected: bool
    detection_method: Optional[str] = None
    layer1_metadata_present: bool = False
    layer2_steganography_present: bool = False
    metadata_stripped: bool = False
    stego_license_id: Optional[str] = None
    forensic_hash: Optional[str] = None
    payload: Optional[Dict[str, Any]] = None
    message: str
