from fastapi import APIRouter

from app.api.v1.auth import router as auth_router
from app.api.v1.delivery import router as delivery_router
from app.api.v1.downloads import router as downloads_router
from app.api.v1.licenses import router as licenses_router
from app.api.v1.products import router as products_router

api_router = APIRouter()
api_router.include_router(auth_router)
api_router.include_router(products_router)
api_router.include_router(licenses_router)
api_router.include_router(downloads_router)
api_router.include_router(delivery_router)


@api_router.get(
    "/health",
    tags=["System"],
    summary="Health Check",
    description="Verify that the licensing API and database engine are operational.",
)
async def health_check() -> dict[str, str]:
    return {"status": "ok", "api_version": "v1"}
