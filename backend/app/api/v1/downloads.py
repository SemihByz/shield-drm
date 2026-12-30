import asyncio
from pathlib import Path
from typing import List, Optional

from fastapi import (
    APIRouter,
    Depends,
    File,
    Header,
    HTTPException,
    Query,
    Request,
    UploadFile,
    status,
)
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.core.network import get_client_ip
from app.models.download_log import DownloadLog
from app.models.license import License
from app.models.product import Product
from app.models.user import User
from app.schemas.download import DownloadLogResponse, ForensicInspectResponse
from app.services.license_service import (
    assert_license_usable,
    get_license_with_relations,
)
from app.services.pdf_watermark import (
    apply_dynamic_watermark,
    inspect_pdf_forensics,
)
from app.services.storage_service import read_product_pdf_bytes

router = APIRouter(tags=["Downloads & Forensics"])


@router.get(
    "/products/{product_id}/download",
    summary="Download dynamically watermarked PDF",
    description=(
        "Validate the license key and stream an in-memory watermarked copy of the product PDF "
        "containing visible buyer details and encrypted forensic metadata."
    ),
    responses={
        200: {"content": {"application/pdf": {}}, "description": "Watermarked PDF stream"},
        403: {"description": "Invalid, revoked, expired, or mismatched license."},
        404: {"description": "Product, PDF file, or license not found."},
    },
)
async def download_watermarked_pdf(
    product_id: str,
    request: Request,
    license_key: Optional[str] = Query(
        default=None, min_length=8, max_length=64, description="Valid license key"
    ),
    x_license_key: Optional[str] = Header(default=None, alias="X-License-Key"),
    db: AsyncSession = Depends(get_db),
) -> StreamingResponse:
    provided_key = (license_key or x_license_key or "").strip()
    if not provided_key:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="License key must be provided via 'license_key' query param or 'X-License-Key' header.",
        )

    license_obj = await get_license_with_relations(db, provided_key)
    if not license_obj:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="License key not found.",
        )

    if license_obj.product_id != product_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This license key is not valid for the requested product.",
        )

    assert_license_usable(license_obj)

    product = license_obj.product
    source_bytes = await read_product_pdf_bytes(product.file_path)
    if not source_bytes:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product PDF file has not been uploaded yet.",
        )

    client_ip = get_client_ip(request)
    user_agent = request.headers.get("User-Agent")

    pdf_stream, forensic_hash = await asyncio.to_thread(
        apply_dynamic_watermark,
        source_bytes=source_bytes,
        customer_name=license_obj.customer_name,
        customer_email=license_obj.customer_email,
        license_key=license_obj.license_key,
        product_id=product.id,
        ip_address=client_ip,
        license_id=license_obj.id,
    )

    log_entry = DownloadLog(
        license_id=license_obj.id,
        product_id=product.id,
        ip_address=client_ip,
        user_agent=user_agent[:500] if user_agent else None,
        forensic_hash=forensic_hash,
    )
    db.add(log_entry)
    await db.commit()

    safe_filename = product.original_filename or f"{product.slug_prefix.lower()}.pdf"
    return StreamingResponse(
        pdf_stream,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{safe_filename}"',
            "X-Forensic-Ref": forensic_hash[:16],
            "Cache-Control": "no-store",
        },
    )


@router.get(
    "/downloads/logs",
    response_model=List[DownloadLogResponse],
    summary="List forensic download logs",
    description="Retrieve download audit logs for the authenticated seller's products.",
)
async def list_download_logs(
    product_id: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[DownloadLog]:
    stmt = (
        select(DownloadLog)
        .join(Product, DownloadLog.product_id == Product.id)
        .where(Product.seller_id == current_user.id)
        .order_by(DownloadLog.downloaded_at.desc())
    )
    if product_id:
        stmt = stmt.where(DownloadLog.product_id == product_id)

    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.post(
    "/downloads/inspect",
    response_model=ForensicInspectResponse,
    summary="Inspect a leaked PDF for forensic watermark",
    description=(
        "Upload a suspected leaked PDF file to decrypt its invisible forensic metadata "
        "(Layer 1) or recover its hidden steganographic license ID (Layer 2) even if "
        "metadata was stripped."
    ),
)
async def inspect_leaked_pdf(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ForensicInspectResponse:
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    pdf_bytes = await file.read(max_bytes + 1)
    if not pdf_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(pdf_bytes) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )

    try:
        result = await asyncio.to_thread(
            inspect_pdf_forensics,
            pdf_bytes,
            settings.MAX_INSPECT_PAGES,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    stego_license_id = result.get("stego_license_id")
    stego_license_key = result.pop("stego_license_key", None)

    if result.get("detected"):
        layer1_payload = result.get("payload")
        lookup_license_id = stego_license_id or (
            layer1_payload.get("license_id") if isinstance(layer1_payload, dict) else None
        )
        lookup_license_key = stego_license_key or (
            layer1_payload.get("license_key") if isinstance(layer1_payload, dict) else None
        )
        lookup_product_id = (
            layer1_payload.get("product_id") if isinstance(layer1_payload, dict) else None
        )

        # Verify ownership so sellers cannot view another seller's buyer PII
        lic: Optional[License] = None
        if lookup_license_id or lookup_license_key:
            stmt = (
                select(License)
                .join(Product, License.product_id == Product.id)
                .where(Product.seller_id == current_user.id)
                .options(selectinload(License.product))
            )
            if lookup_license_id:
                stmt = stmt.where(License.id == lookup_license_id)
            else:
                stmt = stmt.where(License.license_key == lookup_license_key)

            lic = (await db.execute(stmt)).scalar_one_or_none()

        if lic is not None:
            latest_log_stmt = (
                select(DownloadLog)
                .where(DownloadLog.license_id == lic.id)
                .order_by(DownloadLog.downloaded_at.desc())
                .limit(1)
            )
            latest_log = (await db.execute(latest_log_stmt)).scalar_one_or_none()

            if result["payload"] is None:
                result["payload"] = {
                    "license_id": lic.id,
                    "license_key": lic.license_key,
                    "product_id": lic.product_id,
                    "product_name": lic.product.name,
                    "customer_name": lic.customer_name,
                    "customer_email": lic.customer_email,
                    "license_status": lic.status,
                    "ip_address": (
                        latest_log.ip_address
                        if latest_log
                        else "Steganografi Kurtarma"
                    ),
                    "downloaded_at": (
                        latest_log.downloaded_at.isoformat()
                        if latest_log
                        else lic.created_at.isoformat()
                    ),
                    "recovery_source": (
                        "visible_watermark_db_lookup"
                        if result.get("detection_method") == "visible_watermark_fallback"
                        else "layer2_steganography_db_lookup"
                    ),
                }
                if latest_log and not result.get("forensic_hash"):
                    result["forensic_hash"] = latest_log.forensic_hash
            else:
                result["payload"].setdefault("license_id", lic.id)
                result["payload"].setdefault("product_name", lic.product.name)
                result["payload"]["license_status"] = lic.status
        elif lookup_license_id or lookup_license_key or lookup_product_id:
            # Detected DRM trace belongs to another seller (or deleted license)
            result["payload"] = None
            result["stego_license_id"] = None
            result["message"] = (
                "DRM forensic watermark detected, but the associated license "
                "was not found under your seller account."
            )

    return ForensicInspectResponse(**result)
