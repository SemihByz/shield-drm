import asyncio
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.network import get_client_ip
from app.core.security import verify_delivery_token
from app.models.download_log import DownloadLog
from app.models.license import License
from app.schemas.delivery import DeliveryInfoResponse
from app.services.license_service import (
    assert_license_usable,
    get_license_with_relations,
)
from app.services.pdf_watermark import apply_dynamic_watermark
from app.services.storage_service import has_product_pdf, read_product_pdf_bytes

router = APIRouter(prefix="/delivery", tags=["Customer Delivery Portal"])


async def _resolve_delivery_license(db: AsyncSession, token: str) -> License:
    claims = verify_delivery_token(token)
    if not claims:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Teslimat bağlantısı geçersiz veya süresi dolmuş.",
        )

    license_obj = await get_license_with_relations(db, claims["license_key"])
    if not license_obj or license_obj.product_id != claims["product_id"]:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lisans kaydı bulunamadı.",
        )

    assert_license_usable(license_obj)
    return license_obj


@router.get(
    "/{token}/info",
    response_model=DeliveryInfoResponse,
    summary="Get customer delivery portal details",
    description="Verify a signed delivery token and return product and license metadata.",
)
async def get_delivery_info(
    token: str,
    db: AsyncSession = Depends(get_db),
) -> DeliveryInfoResponse:
    license_obj = await _resolve_delivery_license(db, token)
    product = license_obj.product
    has_pdf = has_product_pdf(product.file_path)

    return DeliveryInfoResponse(
        product_id=product.id,
        product_name=product.name,
        product_description=product.description,
        has_pdf=has_pdf,
        original_filename=product.original_filename,
        license_key=license_obj.license_key,
        customer_name=license_obj.customer_name,
        customer_email=license_obj.customer_email,
        status=license_obj.status,
        active_devices=len(license_obj.activations),
        max_devices=product.max_devices,
        expires_at=license_obj.expires_at,
    )


@router.get(
    "/{token}/download",
    summary="One-click watermarked PDF download via delivery token",
    description=(
        "Verify the delivery token, generate an in-memory watermarked PDF copy "
        "for the buyer, record a forensic DownloadLog, and stream the file."
    ),
)
async def download_via_delivery_token(
    token: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> StreamingResponse:
    license_obj = await _resolve_delivery_license(db, token)
    product = license_obj.product

    source_bytes = await read_product_pdf_bytes(product.file_path)
    if not source_bytes:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Bu ürün için henüz PDF dosyası yüklenmemiş.",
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
