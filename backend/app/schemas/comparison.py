"""Price comparison and ingestion schemas."""

import uuid
from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


class PlatformOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    slug: str
    source_url: Optional[str] = None
    enabled: bool


class OfferOut(BaseModel):
    id: uuid.UUID
    platform: str
    platform_slug: str
    location: str
    price_paise: Optional[int] = None
    mrp_paise: Optional[int] = None
    discount_percent: Optional[int] = None
    availability: str
    eta_minutes: Optional[int] = None
    observed_at: datetime
    source_type: str
    source_url: Optional[str] = None
    is_stale: bool
    is_lowest_available: bool = False


class CompareProductOut(BaseModel):
    id: uuid.UUID
    name: str
    normalized_name: str
    brand: Optional[str] = None
    pack_size: str
    image_url: Optional[str] = None
    lowest_price_paise: Optional[int] = None
    lowest_platforms: List[str] = Field(default_factory=list)
    has_stale_offers: bool = False
    offers: List[OfferOut]


class CompareProductDetailOut(CompareProductOut):
    pack_unit: Optional[str] = None
    pack_quantity_value: Optional[float] = None
    matching_note: str = (
        "Offers are matched strictly by normalized product name, brand, and exact pack size."
    )


class IngestionRefreshRequest(BaseModel):
    adapter: Literal["fixture_json", "fixture_html", "fixture_playwright", "authorized_api"] = (
        "fixture_json"
    )
    location: str = Field(default="Bengaluru-560001", min_length=2, max_length=100)


class IngestionRunOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    platform_id: Optional[uuid.UUID] = None
    adapter_name: str
    location: str
    status: str
    records_fetched: int
    records_persisted: int
    error_message: Optional[str] = None
    started_at: datetime
    finished_at: Optional[datetime] = None
