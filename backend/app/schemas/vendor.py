"""Vendor management schemas."""

import uuid
from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


class VendorProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    business_name: str
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None
    status: str
    rejection_reason: Optional[str] = None
    reviewed_at: Optional[datetime] = None
    created_at: datetime


class VendorProductCreate(BaseModel):
    category_id: uuid.UUID
    name: str = Field(min_length=2, max_length=200)
    brand: Optional[str] = Field(default=None, max_length=120)
    description: Optional[str] = Field(default=None, max_length=1000)
    pack_size: str = Field(min_length=1, max_length=60)
    image_url: Optional[str] = Field(default="/images/milk.svg", max_length=500)
    price_paise: int = Field(ge=100, le=100_000_000)
    stock_quantity: int = Field(ge=0, le=100_000)
    active: bool = True


class VendorProductUpdate(BaseModel):
    category_id: Optional[uuid.UUID] = None
    name: Optional[str] = Field(default=None, min_length=2, max_length=200)
    brand: Optional[str] = Field(default=None, max_length=120)
    description: Optional[str] = Field(default=None, max_length=1000)
    pack_size: Optional[str] = Field(default=None, min_length=1, max_length=60)
    image_url: Optional[str] = Field(default=None, max_length=500)
    price_paise: Optional[int] = Field(default=None, ge=100, le=100_000_000)
    active: Optional[bool] = None


class InventoryUpdateRequest(BaseModel):
    quantity: int = Field(ge=0, le=100_000)


class VendorProductOut(BaseModel):
    id: uuid.UUID
    vendor_id: uuid.UUID
    category_id: Optional[uuid.UUID] = None
    category_name: Optional[str] = None
    name: str
    brand: Optional[str] = None
    description: Optional[str] = None
    pack_size: str
    image_url: Optional[str] = None
    price_paise: int
    stock_quantity: int
    active: bool
    archived: bool
    created_at: datetime
    updated_at: datetime


class VendorOrderItemOut(BaseModel):
    id: uuid.UUID
    order_id: uuid.UUID
    product_id: uuid.UUID
    name_snapshot: str
    quantity: int
    unit_price_paise: int
    subtotal_paise: int
    fulfillment_status: str
    order_status: str
    customer_city: Optional[str] = None
    commission_rate_bps: Optional[int] = None
    commission_amount_paise: Optional[int] = None
    settlement_status: Optional[str] = None
    created_at: datetime


class OrderItemStatusUpdateRequest(BaseModel):
    fulfillment_status: Literal["placed", "processing", "shipped", "delivered", "cancelled"]
