"""Customer marketplace, cart, and checkout Pydantic schemas."""

import uuid
from datetime import datetime
from typing import Any, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    slug: str
    description: Optional[str] = None
    active: bool


class MarketplaceVendorOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    business_name: str


class MarketplaceProductOut(BaseModel):
    id: uuid.UUID
    name: str
    brand: Optional[str] = None
    description: Optional[str] = None
    pack_size: str
    image_url: Optional[str] = None
    price_paise: int
    stock_quantity: int
    active: bool
    category: Optional[CategoryOut] = None
    vendor: MarketplaceVendorOut
    created_at: datetime


class CartItemAddRequest(BaseModel):
    product_id: uuid.UUID
    quantity: int = Field(ge=1, le=100)


class CartItemUpdateRequest(BaseModel):
    quantity: int = Field(ge=1, le=100)


class CartItemOut(BaseModel):
    id: uuid.UUID
    product_id: uuid.UUID
    product_name: str
    pack_size: str
    image_url: Optional[str] = None
    vendor_id: uuid.UUID
    vendor_name: str
    unit_price_paise: int
    quantity: int
    subtotal_paise: int
    available_stock: int


class CartOut(BaseModel):
    items: list[CartItemOut]
    total_items: int
    total_paise: int


class AddressSnapshot(BaseModel):
    recipient_name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=7, max_length=20)
    line1: str = Field(min_length=4, max_length=200)
    city: str = Field(min_length=2, max_length=80)
    pincode: str = Field(min_length=4, max_length=12)


class CheckoutRequest(BaseModel):
    address: AddressSnapshot
    payment_method: Literal["demo", "cod"] = "demo"
    idempotency_key: str = Field(min_length=4, max_length=120)

    @field_validator("idempotency_key")
    @classmethod
    def strip_key(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 4:
            raise ValueError("idempotency_key must be at least 4 characters.")
        return cleaned


class CommissionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    rate_bps: int
    amount_paise: int
    settlement_status: str
    settled_at: Optional[datetime] = None


class OrderItemOut(BaseModel):
    id: uuid.UUID
    product_id: uuid.UUID
    vendor_id: uuid.UUID
    vendor_name: Optional[str] = None
    name_snapshot: str
    quantity: int
    unit_price_paise: int
    subtotal_paise: int
    fulfillment_status: str
    commission: Optional[CommissionOut] = None


class VendorFulfillmentGroupOut(BaseModel):
    vendor_id: uuid.UUID
    vendor_name: str
    subtotal_paise: int
    commission_total_paise: int
    items: list[OrderItemOut]


class PaymentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    method: str
    amount_paise: int
    status: str
    reference: str
    created_at: datetime


class OrderOut(BaseModel):
    id: uuid.UUID
    customer_id: uuid.UUID
    address_snapshot: dict[str, Any]
    total_paise: int
    status: str
    idempotency_key: str
    created_at: datetime
    items: list[OrderItemOut]
    vendor_groups: list[VendorFulfillmentGroupOut]
    payment: Optional[PaymentOut] = None
