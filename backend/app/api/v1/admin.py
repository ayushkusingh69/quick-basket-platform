"""Admin management endpoints: dashboard, vendor approvals, categories, products, orders."""

import uuid
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import require_roles
from app.models.user import User
from app.schemas.admin import (
    AdminDashboardOut,
    AdminProductModerationRequest,
    AdminProductOut,
    AdminVendorOut,
    CategoryCreateRequest,
    CategoryUpdateRequest,
    VendorStatusUpdateRequest,
)
from app.schemas.marketplace import CategoryOut, OrderOut
from app.services.admin_service import (
    create_category,
    delete_category,
    get_admin_dashboard,
    list_admin_products,
    list_all_categories,
    list_all_orders,
    list_all_vendors,
    moderate_product,
    update_category,
    update_vendor_status,
)

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/dashboard", response_model=AdminDashboardOut)
def admin_dashboard(
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> AdminDashboardOut:
    return get_admin_dashboard(db=db)


@router.get("/vendors", response_model=list[AdminVendorOut])
def admin_list_vendors(
    status: Optional[str] = Query(default=None),
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> list[AdminVendorOut]:
    return list_all_vendors(db=db, status_filter=status)


@router.patch("/vendors/{vendor_id}/status", response_model=AdminVendorOut)
def admin_update_vendor_status(
    vendor_id: uuid.UUID,
    payload: VendorStatusUpdateRequest,
    admin_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> AdminVendorOut:
    return update_vendor_status(
        db=db, vendor_id=vendor_id, admin_user=admin_user, payload=payload
    )


@router.get("/categories", response_model=list[CategoryOut])
def admin_list_categories(
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> list[CategoryOut]:
    return list_all_categories(db=db)


@router.post("/categories", response_model=CategoryOut, status_code=201)
def admin_create_category(
    payload: CategoryCreateRequest,
    admin_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> CategoryOut:
    return create_category(db=db, admin_user=admin_user, payload=payload)


@router.patch("/categories/{category_id}", response_model=CategoryOut)
def admin_update_category(
    category_id: uuid.UUID,
    payload: CategoryUpdateRequest,
    admin_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> CategoryOut:
    return update_category(
        db=db, category_id=category_id, admin_user=admin_user, payload=payload
    )


@router.delete("/categories/{category_id}")
def admin_delete_category(
    category_id: uuid.UUID,
    admin_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    return delete_category(db=db, category_id=category_id, admin_user=admin_user)


@router.get("/products", response_model=list[AdminProductOut])
def admin_list_products(
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> list[AdminProductOut]:
    return list_admin_products(db=db)


@router.patch("/products/{product_id}", response_model=AdminProductOut)
def admin_moderate_product(
    product_id: uuid.UUID,
    payload: AdminProductModerationRequest,
    admin_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> AdminProductOut:
    return moderate_product(
        db=db, product_id=product_id, admin_user=admin_user, payload=payload
    )


@router.get("/orders", response_model=list[OrderOut])
def admin_list_orders(
    _admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
) -> list[OrderOut]:
    return list_all_orders(db=db)
