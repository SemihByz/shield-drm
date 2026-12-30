from datetime import datetime, timezone
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.crypto import verify_license_key_signature
from app.models.activation import Activation
from app.models.license import License, LicenseStatus


def _ensure_utc(dt: datetime) -> datetime:
    """Normalize naive datetimes (e.g., from SQLite) to UTC."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


async def get_license_with_relations(
    db: AsyncSession, license_key: str
) -> Optional[License]:
    """Fetch a license by key along with its product and activations."""
    normalized_key = license_key.strip().upper()
    stmt = (
        select(License)
        .where(License.license_key == normalized_key)
        .options(selectinload(License.product), selectinload(License.activations))
    )
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


def assert_license_usable(license_obj: License) -> None:
    """
    Validate cryptographic signature, revocation status, and expiration.
    Raises 403 Forbidden if the license cannot be used.
    """
    if not verify_license_key_signature(
        license_key=license_obj.license_key,
        product_id=license_obj.product_id,
        stored_signature=license_obj.signature,
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="License signature verification failed.",
        )

    if license_obj.status == LicenseStatus.REVOKED.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="License has been revoked by the seller.",
        )

    if license_obj.expires_at is not None:
        now = datetime.now(timezone.utc)
        if _ensure_utc(license_obj.expires_at) <= now:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="License has expired.",
            )


async def verify_license(
    db: AsyncSession,
    license_key: str,
    hwid_fingerprint: Optional[str] = None,
) -> dict:
    """Check license validity, signature, status, and optional device binding."""
    license_obj = await get_license_with_relations(db, license_key)
    if not license_obj:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="License key not found.",
        )

    assert_license_usable(license_obj)

    device_bound: Optional[bool] = None
    if hwid_fingerprint is not None:
        device_bound = any(
            act.hwid_fingerprint == hwid_fingerprint for act in license_obj.activations
        )

    return {
        "valid": True,
        "status": license_obj.status,
        "license_key": license_obj.license_key,
        "product_id": license_obj.product_id,
        "customer_name": license_obj.customer_name,
        "expires_at": license_obj.expires_at,
        "active_devices": len(license_obj.activations),
        "max_devices": license_obj.product.max_devices,
        "device_bound": device_bound,
        "message": "License is valid.",
    }


async def activate_license(
    db: AsyncSession,
    license_key: str,
    hwid_fingerprint: str,
    ip_address: str,
    device_label: Optional[str] = None,
) -> dict:
    """
    Bind a device HWID and IP to a license.
    Enforces per-product max_devices and max_ips limits, returning 403 Forbidden if exceeded.
    """
    license_obj = await get_license_with_relations(db, license_key)
    if not license_obj:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="License key not found.",
        )

    assert_license_usable(license_obj)

    product = license_obj.product
    activations = license_obj.activations
    unique_ips = {act.ip_address for act in activations}

    existing_activation = next(
        (act for act in activations if act.hwid_fingerprint == hwid_fingerprint),
        None,
    )

    if existing_activation is not None:
        if ip_address not in unique_ips and len(unique_ips) >= product.max_ips:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"IP address limit reached (max {product.max_ips} unique IPs allowed).",
            )
        existing_activation.ip_address = ip_address
        existing_activation.last_seen_at = datetime.now(timezone.utc)
        if device_label:
            existing_activation.device_label = device_label
        await db.commit()

        updated_ips = {act.ip_address for act in activations}
        return {
            "activated": True,
            "license_key": license_obj.license_key,
            "product_id": product.id,
            "hwid_fingerprint": hwid_fingerprint,
            "ip_address": ip_address,
            "active_devices": len(activations),
            "max_devices": product.max_devices,
            "active_ips": len(updated_ips),
            "max_ips": product.max_ips,
            "message": "Device already activated; heartbeat updated.",
        }

    # New device activation: enforce device & IP limits
    if len(activations) >= product.max_devices:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Device activation limit reached (max {product.max_devices} devices allowed).",
        )

    if ip_address not in unique_ips and len(unique_ips) >= product.max_ips:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"IP address limit reached (max {product.max_ips} unique IPs allowed).",
        )

    new_activation = Activation(
        license_id=license_obj.id,
        hwid_fingerprint=hwid_fingerprint,
        ip_address=ip_address,
        device_label=device_label,
    )
    db.add(new_activation)
    await db.commit()

    unique_ips.add(ip_address)
    return {
        "activated": True,
        "license_key": license_obj.license_key,
        "product_id": product.id,
        "hwid_fingerprint": hwid_fingerprint,
        "ip_address": ip_address,
        "active_devices": len(activations) + 1,
        "max_devices": product.max_devices,
        "active_ips": len(unique_ips),
        "max_ips": product.max_ips,
        "message": "Device activated successfully.",
    }
