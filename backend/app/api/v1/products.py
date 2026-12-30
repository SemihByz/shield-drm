from pathlib import Path
from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.crypto import normalize_prefix
from app.core.database import get_db
from app.models.product import Product
from app.models.user import User
from app.schemas.product import (
    ProductCreateRequest,
    ProductResponse,
    ProductUpdateRequest,
)

router = APIRouter(prefix="/products", tags=["Products"])


@router.post(
    "",
    response_model=ProductResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a digital product",
    description="Register a new digital product with per-license device and IP limits.",
)
async def create_product(
    payload: ProductCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Product:
    product = Product(
        seller_id=current_user.id,
        name=payload.name,
        description=payload.description,
        slug_prefix=normalize_prefix(payload.slug_prefix),
        max_devices=payload.max_devices,
        max_ips=payload.max_ips,
    )
    db.add(product)
    await db.commit()
    await db.refresh(product)
    return product


@router.get(
    "",
    response_model=List[ProductResponse],
    summary="List seller products",
    description="Retrieve all digital products owned by the authenticated seller.",
)
async def list_products(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[Product]:
    result = await db.execute(
        select(Product)
        .where(Product.seller_id == current_user.id)
        .order_by(Product.created_at.desc())
    )
    return list(result.scalars().all())


@router.get(
    "/{product_id}",
    response_model=ProductResponse,
    summary="Get product details",
)
async def get_product(
    product_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Product:
    result = await db.execute(
        select(Product).where(
            Product.id == product_id, Product.seller_id == current_user.id
        )
    )
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found.",
        )
    return product


@router.patch(
    "/{product_id}",
    response_model=ProductResponse,
    summary="Update product settings",
    description="Update product metadata or adjust max_devices / max_ips limits.",
)
async def update_product(
    product_id: str,
    payload: ProductUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Product:
    result = await db.execute(
        select(Product).where(
            Product.id == product_id, Product.seller_id == current_user.id
        )
    )
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found.",
        )

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(product, field, value)

    await db.commit()
    await db.refresh(product)
    return product


@router.delete(
    "/{product_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a product",
)
async def delete_product(
    product_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> None:
    result = await db.execute(
        select(Product).where(
            Product.id == product_id, Product.seller_id == current_user.id
        )
    )
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found.",
        )

    file_path = product.file_path
    await db.delete(product)
    await db.commit()
    if file_path:
        Path(file_path).unlink(missing_ok=True)


@router.post(
    "/{product_id}/upload",
    response_model=ProductResponse,
    summary="Upload original PDF file for a product",
    description=(
        "Upload the master PDF file to protected server storage. "
        "The original file is never modified; downloads are watermarked in memory."
    ),
)
async def upload_product_pdf(
    product_id: str,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Product:
    result = await db.execute(
        select(Product).where(
            Product.id == product_id, Product.seller_id == current_user.id
        )
    )
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found.",
        )

    filename = file.filename or "document.pdf"
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF files (.pdf) are supported.",
        )

    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    content = await file.read()
    if len(content) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )
    if not content.startswith(b"%PDF-"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid PDF signature (%PDF- header missing).",
        )

    storage_dir = Path(settings.STORAGE_DIR)
    storage_dir.mkdir(parents=True, exist_ok=True)
    dest_path = storage_dir / f"{product.id}.pdf"
    dest_path.write_bytes(content)

    product.file_path = str(dest_path)
    product.original_filename = Path(filename).name
    product.file_size_bytes = len(content)
    await db.commit()
    await db.refresh(product)
    return product
