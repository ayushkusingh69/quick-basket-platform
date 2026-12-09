"""Abstract provider adapter interface: fetch_products -> normalize -> persist."""

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Optional

from sqlalchemy.orm import Session

from app.models.catalog import Product
from app.models.comparison import Platform, ProductPrice
from app.providers.matcher import normalize_text, parse_pack_size, strip_pack_from_name


class ProviderFetchError(Exception):
    """Raised when an external or fixture provider fails to fetch records."""

    def __init__(self, message: str, status_code: Optional[int] = None) -> None:
        self.status_code = status_code
        super().__init__(message)


@dataclass
class FetchPage:
    records: list[dict[str, Any]]
    next_cursor: Optional[str] = None


@dataclass
class NormalizedOffer:
    platform_name: str
    platform_slug: str
    platform_source_url: Optional[str]
    product_name: str
    normalized_name: str
    brand: Optional[str]
    pack_size: str
    pack_quantity_value: Optional[float]
    pack_unit: Optional[str]
    image_url: Optional[str]
    location: str
    external_id: Optional[str]
    price_paise: Optional[int]
    mrp_paise: Optional[int]
    discount_percent: Optional[int]
    availability: str
    eta_minutes: Optional[int]
    source_type: str
    source_url: Optional[str]
    observed_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))


class ProviderAdapter(ABC):
    """Contract implemented by all permitted external/fixture comparison adapters."""

    adapter_name: str = "base"

    @abstractmethod
    def fetch_products(self, location: str, cursor: Optional[str] = None) -> FetchPage:
        """Fetch one page of raw product records for a location."""

    def normalize(self, record: dict[str, Any]) -> NormalizedOffer:
        """Normalize a raw provider record into canonical units and integer paise."""
        product_name = str(record["product_name"]).strip()
        pack_size = str(record["pack_size"]).strip()
        parsed_pack = parse_pack_size(pack_size)
        base_name = strip_pack_from_name(product_name, pack_size)

        price_paise = record.get("price_paise")
        if price_paise is None and record.get("price_inr") is not None:
            price_paise = int(round(float(record["price_inr"]) * 100))

        mrp_paise = record.get("mrp_paise")
        if mrp_paise is None and record.get("mrp_inr") is not None:
            mrp_paise = int(round(float(record["mrp_inr"]) * 100))

        discount_percent = record.get("discount_percent")
        if (
            discount_percent is None
            and price_paise is not None
            and mrp_paise is not None
            and mrp_paise > price_paise
        ):
            discount_percent = int(round(((mrp_paise - price_paise) / mrp_paise) * 100))

        availability = str(record.get("availability", "unknown")).strip().lower()
        if availability not in {"in_stock", "out_of_stock", "unknown"}:
            availability = "unknown"

        observed_raw = record.get("observed_at")
        if isinstance(observed_raw, str):
            observed_at = datetime.fromisoformat(observed_raw.replace("Z", "+00:00"))
        elif isinstance(observed_raw, datetime):
            observed_at = observed_raw
        else:
            observed_at = datetime.now(timezone.utc)

        platform_name = str(record["platform"]).strip()
        platform_slug = normalize_text(platform_name).replace(" ", "-")

        return NormalizedOffer(
            platform_name=platform_name,
            platform_slug=platform_slug,
            platform_source_url=record.get("platform_source_url"),
            product_name=product_name,
            normalized_name=base_name,
            brand=record.get("brand"),
            pack_size=pack_size,
            pack_quantity_value=parsed_pack.quantity_value,
            pack_unit=parsed_pack.base_unit,
            image_url=record.get("image_url"),
            location=str(record.get("location", "Bengaluru-560001")).strip(),
            external_id=record.get("external_id"),
            price_paise=price_paise,
            mrp_paise=mrp_paise,
            discount_percent=discount_percent,
            availability=availability,
            eta_minutes=record.get("eta_minutes"),
            source_type=str(record.get("source_type", "sample")),
            source_url=record.get("source_url"),
            observed_at=observed_at,
        )

    def persist(self, db: Session, normalized_records: list[NormalizedOffer]) -> int:
        """Upsert canonical products and per-platform/location price offers."""
        persisted_count = 0
        for item in normalized_records:
            platform = (
                db.query(Platform).filter(Platform.slug == item.platform_slug).first()
            )
            if not platform:
                platform = Platform(
                    name=item.platform_name,
                    slug=item.platform_slug,
                    source_url=item.platform_source_url,
                    enabled=True,
                )
                db.add(platform)
                db.flush()

            # Match strictly on normalized base name + parsed pack quantity/unit
            query = db.query(Product).filter(
                Product.product_type == "canonical",
                Product.normalized_name == item.normalized_name,
            )
            if item.pack_unit is not None and item.pack_quantity_value is not None:
                query = query.filter(
                    Product.pack_unit == item.pack_unit,
                    Product.pack_quantity_value == item.pack_quantity_value,
                )
            else:
                query = query.filter(Product.pack_size == item.pack_size)

            matches = query.all()
            needs_manual_review = len(matches) > 1
            if matches:
                canonical = matches[0]
                if item.image_url and not canonical.image_url:
                    canonical.image_url = item.image_url
            else:
                canonical = Product(
                    name=item.product_name,
                    normalized_name=item.normalized_name,
                    brand=item.brand,
                    pack_size=item.pack_size,
                    pack_quantity_value=item.pack_quantity_value,
                    pack_unit=item.pack_unit,
                    image_url=item.image_url,
                    price_paise=None,
                    active=True,
                    archived=False,
                    product_type="canonical",
                )
                db.add(canonical)
                db.flush()

            existing_price = (
                db.query(ProductPrice)
                .filter(
                    ProductPrice.canonical_product_id == canonical.id,
                    ProductPrice.platform_id == platform.id,
                    ProductPrice.location == item.location,
                )
                .first()
            )
            if existing_price:
                existing_price.external_id = item.external_id
                existing_price.price_paise = item.price_paise
                existing_price.mrp_paise = item.mrp_paise
                existing_price.discount_percent = item.discount_percent
                existing_price.availability = item.availability
                existing_price.eta_minutes = item.eta_minutes
                existing_price.source_type = item.source_type
                existing_price.source_url = item.source_url
                existing_price.observed_at = item.observed_at
                existing_price.is_stale = False
                existing_price.needs_manual_review = needs_manual_review
            else:
                db.add(
                    ProductPrice(
                        canonical_product_id=canonical.id,
                        platform_id=platform.id,
                        location=item.location,
                        external_id=item.external_id,
                        price_paise=item.price_paise,
                        mrp_paise=item.mrp_paise,
                        discount_percent=item.discount_percent,
                        availability=item.availability,
                        eta_minutes=item.eta_minutes,
                        source_type=item.source_type,
                        source_url=item.source_url,
                        observed_at=item.observed_at,
                        is_stale=False,
                        needs_manual_review=needs_manual_review,
                    )
                )
            persisted_count += 1

        db.commit()
        return persisted_count
