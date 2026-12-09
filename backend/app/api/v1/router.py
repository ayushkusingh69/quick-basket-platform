"""Top-level v1 API router."""

from fastapi import APIRouter

from app.api.v1 import admin, admin_ingestion, auth, comparison, health, marketplace, vendor

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(comparison.router)
api_router.include_router(marketplace.router)
api_router.include_router(vendor.router)
api_router.include_router(admin.router)
api_router.include_router(admin_ingestion.router)
