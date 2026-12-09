"""Vendor endpoints: approval status, own products CRUD, inventory, and fulfillment updates."""

import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import require_approved_vendor, require_roles
from app.models.user import User, Vendor
from app.schemas.vendor import (
    InventoryUpdateRequest,
    OrderItemStatusUpdateRequest,
    VendorOrderItemOut,
    VendorProductCreate,
    VendorProductOut,
    VendorProductUpdate,
    VendorProfileOut,
)
from app.services.vendor_service import (
    archive_or_delete_vendor_product,
    create_vendor_product,
    get_vendor_profile,
    list_vendor_order_items,
    list_vendor_products,
    update_vendor_inventory,
    update_vendor_order_item_status,
    update_vendor_product,
)

router = APIRouter(prefix="/vendor", tags=["vendor"])


@router.get("/me", response_model=VendorProfileOut)
def vendor_me(
    current_vendor_user: User = Depends(require_roles("vendor")),
    db: Session = Depends(get_db),
) -> VendorProfileOut:
    """Return the authenticated vendor's profile and pending/approved/rejected status."""
    return get_vendor_profile(db=db, user_id=current_vendor_user.id)


@router.get("/products", response_model=list[VendorProductOut])
def get_own_products(
    vendor: Vendor = Depends(require_approved_vendor),
    db: Session = Depends(get_db),
) -> list[VendorProductOut]:
    return list_vendor_products(db=db, vendor=vendor)


@router.post("/products", response_model=VendorProductOut, status_code=201)
def create_own_product(
    payload: VendorProductCreate,
    vendor: Vendor = Depends(require_approved_vendor),
    db: Session = Depends(get_db),
) -> VendorProductOut:
    return create_vendor_product(db=db, vendor=vendor, payload=payload)


@router.patch("/products/{product_id}", response_model=VendorProductOut)
def patch_own_product(
    product_id: uuid.UUID,
    payload: VendorProductUpdate,
    vendor: Vendor = Depends(require_approved_vendor),
    db: Session = Depends(get_db),
) -> VendorProductOut:
    return update_vendor_product(db=db, vendor=vendor, product_id=product_id, payload=payload)


@router.delete("/products/{product_id}")
def delete_own_product(
    product_id: uuid.UUID,
    vendor: Vendor = Depends(require_approved_vendor),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    return archive_or_delete_vendor_product(db=db, vendor=vendor, product_id=product_id)


@router.patch("/products/{product_id}/inventory", response_model=VendorProductOut)
def patch_own_inventory(
    product_id: uuid.UUID,
    payload: InventoryUpdateRequest,
    vendor: Vendor = Depends(require_approved_vendor),
    db: Session = Depends(get_db),
) -> VendorProductOut:
    return update_vendor_inventory(
        db=db, vendor=vendor, product_id=product_id, quantity=payload.quantity
    )


@router.get("/orders", response_model=list[VendorOrderItemOut])
def get_own_orders(
    vendor: Vendor = Depends(require_approved_vendor),
    db: Session = Depends(get_db),
) -> list[VendorOrderItemOut]:
    return list_vendor_order_items(db=db, vendor=vendor)


@router.patch("/order-items/{item_id}/status", response_model=VendorOrderItemOut)
def patch_order_item_status(
    item_id: uuid.UUID,
    payload: OrderItemStatusUpdateRequest,
    vendor: Vendor = Depends(require_approved_vendor),
    db: Session = Depends(get_db),
) -> VendorOrderItemOut:
    return update_vendor_order_item_status(
        db=db,
        vendor=vendor,
        item_id=item_id,
        new_status=payload.fulfillment_status,
    )
