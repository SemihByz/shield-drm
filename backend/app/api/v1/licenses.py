from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user, get_optional_api_key_user
from app.core.crypto import generate_license_key
from app.core.database import get_db
from app.core.network import get_client_ip, parse_valid_ip
from app.models.activation import Activation
from app.models.license import EmailStatus, License, LicenseStatus
from app.models.product import Product
from app.models.user import User
from app.schemas.license import (
    LicenseActivateRequest,
    LicenseActivateResponse,
    LicenseCreateRequest,
    LicenseResendEmailRequest,
    LicenseResponse,
    LicenseVerifyRequest,
    LicenseVerifyResponse,
)
from app.services.email_service import (
    build_delivery_url,
    deliver_license_email,
    send_license_email_background,
)
from app.services.license_service import (
    _ensure_utc,
    activate_license,
    get_license_with_relations,
    verify_license,
)

router = APIRouter(prefix="/licenses", tags=["Licenses"])


def _to_license_response(lic: License) -> LicenseResponse:
    resp = LicenseResponse.model_validate(lic)
    if (
        resp.status == LicenseStatus.ACTIVE.value
        and lic.expires_at is not None
        and _ensure_utc(lic.expires_at) <= datetime.now(timezone.utc)
    ):
        resp.status = LicenseStatus.EXPIRED.value
    resp.delivery_url = build_delivery_url(
        license_key=lic.license_key, product_id=lic.product_id
    )
    return resp


@router.post(
    "",
    response_model=LicenseResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Issue a new cryptographic license key",
    description=(
        "Generate an HMAC-SHA256 signed license key for a customer and optionally "
        "dispatch a real SMTP delivery email in the background."
    ),
)
async def create_license(
    payload: LicenseCreateRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> LicenseResponse:
    result = await db.execute(
        select(Product).where(
            Product.id == payload.product_id,
            Product.seller_id == current_user.id,
        )
    )
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found or does not belong to your account.",
        )

    license_key, signature = generate_license_key(
        product_id=product.id, prefix=product.slug_prefix
    )

    initial_email_status = (
        EmailStatus.PENDING.value if payload.send_email else EmailStatus.SKIPPED.value
    )

    expires_at = _ensure_utc(payload.expires_at) if payload.expires_at is not None else None

    license_obj = License(
        product_id=product.id,
        license_key=license_key,
        customer_name=payload.customer_name,
        customer_email=payload.customer_email.lower(),
        status=LicenseStatus.ACTIVE.value,
        signature=signature,
        email_status=initial_email_status,
        expires_at=expires_at,
    )
    db.add(license_obj)
    await db.commit()

    stmt = (
        select(License)
        .where(License.id == license_obj.id)
        .options(selectinload(License.activations))
    )
    created = (await db.execute(stmt)).scalar_one()

    if payload.send_email:
        background_tasks.add_task(
            send_license_email_background,
            created.id,
            payload.attach_pdf,
        )

    return _to_license_response(created)


@router.get(
    "",
    response_model=List[LicenseResponse],
    summary="List issued licenses",
    description="List all licenses for the authenticated seller, optionally filtered by product_id.",
)
async def list_licenses(
    product_id: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[LicenseResponse]:
    stmt = (
        select(License)
        .join(Product, License.product_id == Product.id)
        .where(Product.seller_id == current_user.id)
        .options(selectinload(License.activations))
        .order_by(License.created_at.desc())
    )
    if product_id:
        stmt = stmt.where(License.product_id == product_id)

    result = await db.execute(stmt)
    return [_to_license_response(lic) for lic in result.scalars().all()]


@router.post(
    "/{license_id}/resend-email",
    response_model=LicenseResponse,
    summary="Resend license delivery email via SMTP",
    description="Synchronously dispatch the delivery email via SMTP and return updated email_status.",
)
async def resend_license_email(
    license_id: str,
    payload: Optional[LicenseResendEmailRequest] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> LicenseResponse:
    stmt = (
        select(License)
        .join(Product, License.product_id == Product.id)
        .where(License.id == license_id, Product.seller_id == current_user.id)
        .options(selectinload(License.product), selectinload(License.activations))
    )
    result = await db.execute(stmt)
    license_obj = result.scalar_one_or_none()

    if not license_obj:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="License not found.",
        )

    attach_pdf = payload.attach_pdf if payload else False
    await deliver_license_email(db=db, license_obj=license_obj, attach_pdf=attach_pdf)
    await db.refresh(license_obj)
    return _to_license_response(license_obj)


@router.post(
    "/{license_id}/revoke",
    response_model=LicenseResponse,
    summary="Revoke a license",
    description="Immediately revoke a license (e.g., on suspected leak or chargeback).",
)
async def revoke_license(
    license_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> LicenseResponse:
    stmt = (
        select(License)
        .join(Product, License.product_id == Product.id)
        .where(License.id == license_id, Product.seller_id == current_user.id)
        .options(selectinload(License.activations))
    )
    result = await db.execute(stmt)
    license_obj = result.scalar_one_or_none()

    if not license_obj:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="License not found.",
        )

    license_obj.status = LicenseStatus.REVOKED.value
    await db.commit()
    await db.refresh(license_obj)
    return _to_license_response(license_obj)


@router.delete(
    "/{license_id}/activations/{activation_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Deactivate a bound device",
    description="Remove a specific HWID activation from a license to free up a slot.",
)
async def remove_activation(
    license_id: str,
    activation_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    stmt = (
        select(Activation)
        .join(License, Activation.license_id == License.id)
        .join(Product, License.product_id == Product.id)
        .where(
            Activation.id == activation_id,
            Activation.license_id == license_id,
            Product.seller_id == current_user.id,
        )
    )
    result = await db.execute(stmt)
    activation = result.scalar_one_or_none()
    if not activation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Activation record not found.",
        )

    await db.delete(activation)
    await db.commit()


# ---------------------------------------------------------------------------
# Public Client-Facing Endpoints (No Seller Auth Required)
# ---------------------------------------------------------------------------


@router.post(
    "/verify",
    response_model=LicenseVerifyResponse,
    summary="Verify a license key",
    description=(
        "Public endpoint to cryptographically verify a license key's authenticity, "
        "revocation/expiration status, and optional device binding."
    ),
    responses={
        403: {"description": "License signature invalid, revoked, or expired."},
        404: {"description": "License key not found."},
    },
)
async def verify_license_endpoint(
    payload: LicenseVerifyRequest,
    db: AsyncSession = Depends(get_db),
) -> LicenseVerifyResponse:
    data = await verify_license(
        db=db,
        license_key=payload.license_key,
        hwid_fingerprint=payload.hwid_fingerprint,
    )
    return LicenseVerifyResponse(**data)


@router.post(
    "/activate",
    response_model=LicenseActivateResponse,
    summary="Activate a license on a device",
    description=(
        "Public endpoint to bind a device HWID/Fingerprint and IP address to a license. "
        "Returns 403 Forbidden if max_devices or max_ips limit is exceeded. "
        "Client IP override via `ip_address` is only honored for authenticated seller "
        "server-to-server calls using a valid X-API-Key owning the product."
    ),
    responses={
        401: {"description": "Invalid or inactive X-API-Key header."},
        403: {"description": "Device/IP limit exceeded, unauthorized IP override, or license revoked/expired/invalid."},
        404: {"description": "License key not found."},
    },
)
async def activate_license_endpoint(
    payload: LicenseActivateRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    proxy_user: Optional[User] = Depends(get_optional_api_key_user),
) -> LicenseActivateResponse:
    client_ip = get_client_ip(request)

    if payload.ip_address and proxy_user is not None:
        validated_override = parse_valid_ip(payload.ip_address)
        if validated_override is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid ip_address format.",
            )
        license_obj = await get_license_with_relations(db, payload.license_key)
        if not license_obj:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="License key not found.",
            )
        if license_obj.product.seller_id != proxy_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="X-API-Key does not have permission to override IP for this license.",
            )
        client_ip = validated_override

    data = await activate_license(
        db=db,
        license_key=payload.license_key,
        hwid_fingerprint=payload.hwid_fingerprint,
        ip_address=client_ip,
        device_label=payload.device_label,
    )
    return LicenseActivateResponse(**data)
