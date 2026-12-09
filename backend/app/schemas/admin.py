"""Administrator management schemas."""

import uuid
from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field


class AdminVendorOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    owner_name: str
    owner_email: str
    business_name: str
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None
    status: str
    rejection_reason: Optional[str] = None
    reviewed_at: Optional[datetime] = None
    created_at: datetime


class VendorStatusUpdateRequest(BaseModel):
    status: Literal["approved", "rejected"]
    rejection_reason: Optional[str] = Field(default=None, max_length=500)


class CategoryCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    description: Optional[str] = Field(default=None, max_length=500)
    active: bool = True


class CategoryUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    description: Optional[str] = Field(default=None, max_length=500)
    active: Optional[bool] = None


class AdminProductModerationRequest(BaseModel):
    active: Optional[bool] = None
    archived: Optional[bool] = None


class AdminProductOut(BaseModel):
    id: uuid.UUID
    name: str
    brand: Optional[str] = None
    pack_size: str
    price_paise: int
    stock_quantity: int
    active: bool
    archived: bool
    vendor_id: Optional[uuid.UUID] = None
    vendor_name: Optional[str] = None
    category_name: Optional[str] = None
    created_at: datetime


class AdminDashboardOut(BaseModel):
    total_users: int
    total_customers: int
    vendors_pending: int
    vendors_approved: int
    vendors_rejected: int
    marketplace_products_active: int
    canonical_products: int
    total_orders: int
    gross_order_value_paise: int
    total_commission_paise: int
