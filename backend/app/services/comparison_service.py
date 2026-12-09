"""Comparison query service: normalized search, filtering, lowest-price logic, and sorting."""

import uuid
from typing import Optional

from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import APIError
from app.models.catalog import Product
from app.models.comparison import Platform, ProductPrice
from app.providers.matcher import normalize_text
from app.schemas.common import PaginatedResponse
from app.schemas.comparison import (
    CompareProductDetailOut,
    CompareProductOut,
    OfferOut,
    PlatformOut,
)


def _compute_offer_views(
    prices: list[ProductPrice],
    platform_filter: Optional[str] = None,
    availability_filter: Optional[str] = None,
) -> tuple[list[OfferOut], Optional[int], list[str], bool]:
    """Build OfferOut list and determine lowest available price (excluding unavailable/unknown)."""
    eligible_prices = [
        p
        for p in prices
        if p.availability == "in_stock" and p.price_paise is not None and p.platform.enabled
    ]
    lowest_price_paise = (
        min((p.price_paise for p in eligible_prices), default=None)
    )
    lowest_platforms: list[str] = []
    if lowest_price_paise is not None:
        lowest_platforms = sorted(
            {
                p.platform.name
                for p in eligible_prices
                if p.price_paise == lowest_price_paise
            }
        )

    offer_views: list[OfferOut] = []
    has_stale = False
    for p in prices:
        if not p.platform.enabled:
            continue
        if platform_filter and p.platform.slug != platform_filter.strip().lower():
            continue
        if availability_filter and p.availability != availability_filter.strip().lower():
            continue
        if p.is_stale:
            has_stale = True
        is_lowest = (
            lowest_price_paise is not None
            and p.availability == "in_stock"
            and p.price_paise == lowest_price_paise
        )
        offer_views.append(
            OfferOut(
                id=p.id,
                platform=p.platform.name,
                platform_slug=p.platform.slug,
                location=p.location,
                price_paise=p.price_paise,
                mrp_paise=p.mrp_paise,
                discount_percent=p.discount_percent,
                availability=p.availability,
                eta_minutes=p.eta_minutes,
                observed_at=p.observed_at,
                source_type=p.source_type,
                source_url=p.source_url,
                is_stale=p.is_stale,
                is_lowest_available=is_lowest,
            )
        )

    offer_views.sort(
        key=lambda o: (
            o.availability != "in_stock",
            o.price_paise if o.price_paise is not None else 10**12,
            o.platform,
        )
    )
    return offer_views, lowest_price_paise, lowest_platforms, has_stale


def list_comparison_products(
    db: Session,
    q: Optional[str] = None,
    location: Optional[str] = None,
    platform: Optional[str] = None,
    availability: Optional[str] = None,
    min_price_paise: Optional[int] = None,
    max_price_paise: Optional[int] = None,
    sort: str = "lowest_price_asc",
    page: int = 1,
    page_size: int = 10,
) -> PaginatedResponse[CompareProductOut]:
    """Search, filter, and sort canonical products with cross-platform offers."""
    products = (
        db.query(Product)
        .options(joinedload(Product.prices).joinedload(ProductPrice.platform))
        .filter(
            Product.product_type == "canonical",
            Product.active.is_(True),
            Product.archived.is_(False),
        )
        .all()
    )

    normalized_q = normalize_text(q) if q and q.strip() else None
    location_clean = location.strip().lower() if location and location.strip() else None

    results: list[CompareProductOut] = []
    for product in products:
        if normalized_q:
            haystack = " ".join(
                filter(
                    None,
                    [
                        product.normalized_name,
                        normalize_text(product.name),
                        normalize_text(product.brand or ""),
                        normalize_text(product.pack_size),
                    ],
                )
            )
            if not all(token in haystack for token in normalized_q.split()):
                continue

        scoped_prices = [
            p
            for p in product.prices
            if not location_clean or p.location.lower() == location_clean
        ]
        if not scoped_prices:
            continue

        offer_views, lowest_price, lowest_platforms, has_stale = _compute_offer_views(
            scoped_prices,
            platform_filter=platform,
            availability_filter=availability,
        )
        if not offer_views:
            continue

        # Price range filtering uses the lowest matching available price (or matching offer price)
        comparable_prices = [
            o.price_paise
            for o in offer_views
            if o.price_paise is not None and o.availability == "in_stock"
        ]
        if min_price_paise is not None:
            if not comparable_prices or min(comparable_prices) < min_price_paise:
                continue
        if max_price_paise is not None:
            if not comparable_prices or min(comparable_prices) > max_price_paise:
                continue

        results.append(
            CompareProductOut(
                id=product.id,
                name=product.name,
                normalized_name=product.normalized_name,
                brand=product.brand,
                pack_size=product.pack_size,
                image_url=product.image_url,
                lowest_price_paise=lowest_price,
                lowest_platforms=lowest_platforms,
                has_stale_offers=has_stale,
                offers=offer_views,
            )
        )

    if sort == "lowest_price_desc":
        results.sort(
            key=lambda item: (
                item.lowest_price_paise is None,
                -(item.lowest_price_paise or 0),
                item.name.lower(),
            )
        )
    elif sort == "name_asc":
        results.sort(key=lambda item: item.name.lower())
    else:  # lowest_price_asc
        results.sort(
            key=lambda item: (
                item.lowest_price_paise is None,
                item.lowest_price_paise if item.lowest_price_paise is not None else 10**12,
                item.name.lower(),
            )
        )

    total = len(results)
    start = (page - 1) * page_size
    paged_items = results[start : start + page_size]
    return PaginatedResponse(items=paged_items, total=total, page=page, page_size=page_size)


def get_comparison_product_detail(
    db: Session,
    product_id: uuid.UUID,
    location: Optional[str] = None,
) -> CompareProductDetailOut:
    """Return normalized offers and pack-size matching metadata for one canonical product."""
    product = (
        db.query(Product)
        .options(joinedload(Product.prices).joinedload(ProductPrice.platform))
        .filter(
            Product.id == product_id,
            Product.product_type == "canonical",
            Product.active.is_(True),
            Product.archived.is_(False),
        )
        .first()
    )
    if not product:
        raise APIError(404, "PRODUCT_NOT_FOUND", "Comparison product not found.")

    location_clean = location.strip().lower() if location and location.strip() else None
    scoped_prices = [
        p
        for p in product.prices
        if not location_clean or p.location.lower() == location_clean
    ]
    offer_views, lowest_price, lowest_platforms, has_stale = _compute_offer_views(scoped_prices)
    return CompareProductDetailOut(
        id=product.id,
        name=product.name,
        normalized_name=product.normalized_name,
        brand=product.brand,
        pack_size=product.pack_size,
        pack_unit=product.pack_unit,
        pack_quantity_value=product.pack_quantity_value,
        image_url=product.image_url,
        lowest_price_paise=lowest_price,
        lowest_platforms=lowest_platforms,
        has_stale_offers=has_stale,
        offers=offer_views,
    )


def list_platforms(db: Session) -> list[PlatformOut]:
    platforms = db.query(Platform).order_by(Platform.name.asc()).all()
    return [PlatformOut.model_validate(p) for p in platforms]
