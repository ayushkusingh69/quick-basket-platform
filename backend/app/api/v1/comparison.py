"""Public price comparison endpoints."""

import uuid
from typing import Literal, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.common import PaginatedResponse
from app.schemas.comparison import CompareProductDetailOut, CompareProductOut, PlatformOut
from app.services.comparison_service import (
    get_comparison_product_detail,
    list_comparison_products,
    list_platforms,
)

router = APIRouter(tags=["comparison"])


@router.get("/compare/products", response_model=PaginatedResponse[CompareProductOut])
def compare_products(
    q: Optional[str] = Query(default=None, max_length=120),
    location: Optional[str] = Query(default=None, max_length=100),
    platform: Optional[str] = Query(default=None, max_length=80),
    availability: Optional[Literal["in_stock", "out_of_stock", "unknown"]] = Query(default=None),
    min_price_paise: Optional[int] = Query(default=None, ge=0),
    max_price_paise: Optional[int] = Query(default=None, ge=0),
    sort: Literal["lowest_price_asc", "lowest_price_desc", "name_asc"] = Query(
        default="lowest_price_asc"
    ),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=50),
    db: Session = Depends(get_db),
) -> PaginatedResponse[CompareProductOut]:
    """Search, filter, and compare canonical products across quick-commerce platforms."""
    return list_comparison_products(
        db=db,
        q=q,
        location=location,
        platform=platform,
        availability=availability,
        min_price_paise=min_price_paise,
        max_price_paise=max_price_paise,
        sort=sort,
        page=page,
        page_size=page_size,
    )


@router.get("/compare/products/{product_id}", response_model=CompareProductDetailOut)
def compare_product_detail(
    product_id: uuid.UUID,
    location: Optional[str] = Query(default=None, max_length=100),
    db: Session = Depends(get_db),
) -> CompareProductDetailOut:
    """Get normalized cross-platform offers for a single canonical product."""
    return get_comparison_product_detail(db=db, product_id=product_id, location=location)


@router.get("/platforms", response_model=list[PlatformOut])
def get_platforms(db: Session = Depends(get_db)) -> list[PlatformOut]:
    """List supported quick-commerce comparison platforms."""
    return list_platforms(db)
