"""Administrator service: dashboard metrics, vendor approvals, categories, products, and orders."""

import re
import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import APIError
from app.models.audit import AuditLog
from app.models.catalog import Category, Product
from app.models.order import Commission, Order
from app.models.user import User, Vendor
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
from app.services.marketplace_service import serialize_order


def _slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def get_admin_dashboard(db: Session) -> AdminDashboardOut:
    total_users = db.query(func.count(User.id)).scalar() or 0
    total_customers = (
        db.query(func.count(User.id)).filter(User.role == "customer").scalar() or 0
    )
    vendors_pending = (
        db.query(func.count(Vendor.id)).filter(Vendor.status == "pending").scalar() or 0
    )
    vendors_approved = (
        db.query(func.count(Vendor.id)).filter(Vendor.status == "approved").scalar() or 0
    )
    vendors_rejected = (
        db.query(func.count(Vendor.id)).filter(Vendor.status == "rejected").scalar() or 0
    )
    marketplace_products_active = (
        db.query(func.count(Product.id))
        .filter(
            Product.product_type == "marketplace",
            Product.active.is_(True),
            Product.archived.is_(False),
        )
        .scalar()
        or 0
    )
    canonical_products = (
        db.query(func.count(Product.id))
        .filter(Product.product_type == "canonical")
        .scalar()
        or 0
    )
    total_orders = db.query(func.count(Order.id)).scalar() or 0
    gross_order_value_paise = (
        db.query(func.coalesce(func.sum(Order.total_paise), 0)).scalar() or 0
    )
    total_commission_paise = (
        db.query(func.coalesce(func.sum(Commission.amount_paise), 0)).scalar() or 0
    )

    return AdminDashboardOut(
        total_users=total_users,
        total_customers=total_customers,
        vendors_pending=vendors_pending,
        vendors_approved=vendors_approved,
        vendors_rejected=vendors_rejected,
        marketplace_products_active=marketplace_products_active,
        canonical_products=canonical_products,
        total_orders=total_orders,
        gross_order_value_paise=int(gross_order_value_paise),
        total_commission_paise=int(total_commission_paise),
    )


def list_all_vendors(
    db: Session, status_filter: Optional[str] = None
) -> list[AdminVendorOut]:
    query = db.query(Vendor).options(joinedload(Vendor.user)).order_by(Vendor.created_at.desc())
    if status_filter and status_filter.strip():
        query = query.filter(Vendor.status == status_filter.strip().lower())
    vendors = query.all()
    return [
        AdminVendorOut(
            id=v.id,
            user_id=v.user_id,
            owner_name=v.user.full_name,
            owner_email=v.user.email,
            business_name=v.business_name,
            contact_phone=v.contact_phone,
            contact_email=v.contact_email,
            status=v.status,
            rejection_reason=v.rejection_reason,
            reviewed_at=v.reviewed_at,
            created_at=v.created_at,
        )
        for v in vendors
    ]


def update_vendor_status(
    db: Session,
    vendor_id: uuid.UUID,
    admin_user: User,
    payload: VendorStatusUpdateRequest,
) -> AdminVendorOut:
    vendor = db.query(Vendor).options(joinedload(Vendor.user)).filter(Vendor.id == vendor_id).first()
    if not vendor:
        raise APIError(404, "VENDOR_NOT_FOUND", "Vendor not found.")

    if payload.status == "rejected" and (not payload.rejection_reason or not payload.rejection_reason.strip()):
        raise APIError(
            422,
            "REJECTION_REASON_REQUIRED",
            "Please provide a rejection_reason when rejecting a vendor.",
        )

    vendor.status = payload.status
    vendor.rejection_reason = (
        payload.rejection_reason.strip() if payload.status == "rejected" else None
    )
    vendor.reviewed_by = admin_user.id
    vendor.reviewed_at = datetime.now(timezone.utc)

    db.add(
        AuditLog(
            actor_user_id=admin_user.id,
            action=f"vendor_{payload.status}",
            target_type="vendor",
            target_id=str(vendor.id),
            details={"reason": vendor.rejection_reason},
        )
    )
    db.commit()
    db.refresh(vendor)
    return AdminVendorOut(
        id=vendor.id,
        user_id=vendor.user_id,
        owner_name=vendor.user.full_name,
        owner_email=vendor.user.email,
        business_name=vendor.business_name,
        contact_phone=vendor.contact_phone,
        contact_email=vendor.contact_email,
        status=vendor.status,
        rejection_reason=vendor.rejection_reason,
        reviewed_at=vendor.reviewed_at,
        created_at=vendor.created_at,
    )


def list_all_categories(db: Session) -> list[CategoryOut]:
    categories = db.query(Category).order_by(Category.name.asc()).all()
    return [CategoryOut.model_validate(c) for c in categories]


def create_category(
    db: Session, admin_user: User, payload: CategoryCreateRequest
) -> CategoryOut:
    name_clean = payload.name.strip()
    slug = _slugify(name_clean)
    existing = (
        db.query(Category)
        .filter((Category.name == name_clean) | (Category.slug == slug))
        .first()
    )
    if existing:
        raise APIError(409, "CATEGORY_EXISTS", "A category with this name already exists.")

    cat = Category(
        name=name_clean,
        slug=slug,
        description=payload.description.strip() if payload.description else None,
        active=payload.active,
    )
    db.add(cat)
    db.flush()
    db.add(
        AuditLog(
            actor_user_id=admin_user.id,
            action="category_created",
            target_type="category",
            target_id=str(cat.id),
            details={"name": cat.name},
        )
    )
    db.commit()
    db.refresh(cat)
    return CategoryOut.model_validate(cat)


def update_category(
    db: Session, category_id: uuid.UUID, admin_user: User, payload: CategoryUpdateRequest
) -> CategoryOut:
    cat = db.get(Category, category_id)
    if not cat:
        raise APIError(404, "CATEGORY_NOT_FOUND", "Category not found.")

    if payload.name is not None:
        name_clean = payload.name.strip()
        slug = _slugify(name_clean)
        conflict = (
            db.query(Category)
            .filter(
                Category.id != cat.id,
                ((Category.name == name_clean) | (Category.slug == slug)),
            )
            .first()
        )
        if conflict:
            raise APIError(409, "CATEGORY_EXISTS", "Another category already uses that name.")
        cat.name = name_clean
        cat.slug = slug
    if payload.description is not None:
        cat.description = payload.description.strip() or None
    if payload.active is not None:
        cat.active = payload.active

    db.add(
        AuditLog(
            actor_user_id=admin_user.id,
            action="category_updated",
            target_type="category",
            target_id=str(cat.id),
            details={"name": cat.name, "active": cat.active},
        )
    )
    db.commit()
    db.refresh(cat)
    return CategoryOut.model_validate(cat)


def delete_category(db: Session, category_id: uuid.UUID, admin_user: User) -> dict[str, str]:
    cat = db.get(Category, category_id)
    if not cat:
        raise APIError(404, "CATEGORY_NOT_FOUND", "Category not found.")
    referenced = db.query(Product).filter(Product.category_id == cat.id).first() is not None
    if referenced:
        raise APIError(
            409,
            "CATEGORY_IN_USE",
            "Cannot delete a category referenced by products; deactivate it instead.",
        )
    db.delete(cat)
    db.add(
        AuditLog(
            actor_user_id=admin_user.id,
            action="category_deleted",
            target_type="category",
            target_id=str(category_id),
        )
    )
    db.commit()
    return {"status": "deleted"}


def list_admin_products(db: Session) -> list[AdminProductOut]:
    products = (
        db.query(Product)
        .options(
            joinedload(Product.vendor),
            joinedload(Product.category),
            joinedload(Product.inventory),
        )
        .filter(Product.product_type == "marketplace")
        .order_by(Product.created_at.desc())
        .all()
    )
    return [
        AdminProductOut(
            id=p.id,
            name=p.name,
            brand=p.brand,
            pack_size=p.pack_size,
            price_paise=p.price_paise or 0,
            stock_quantity=p.inventory.quantity if p.inventory else 0,
            active=p.active,
            archived=p.archived,
            vendor_id=p.vendor_id,
            vendor_name=p.vendor.business_name if p.vendor else None,
            category_name=p.category.name if p.category else None,
            created_at=p.created_at,
        )
        for p in products
    ]


def moderate_product(
    db: Session,
    product_id: uuid.UUID,
    admin_user: User,
    payload: AdminProductModerationRequest,
) -> AdminProductOut:
    product = (
        db.query(Product)
        .options(
            joinedload(Product.vendor),
            joinedload(Product.category),
            joinedload(Product.inventory),
        )
        .filter(Product.id == product_id, Product.product_type == "marketplace")
        .first()
    )
    if not product:
        raise APIError(404, "PRODUCT_NOT_FOUND", "Marketplace product not found.")

    if payload.active is not None:
        product.active = payload.active
    if payload.archived is not None:
        product.archived = payload.archived
        if payload.archived:
            product.active = False

    db.add(
        AuditLog(
            actor_user_id=admin_user.id,
            action="product_moderated",
            target_type="product",
            target_id=str(product.id),
            details={"active": product.active, "archived": product.archived},
        )
    )
    db.commit()
    db.refresh(product)
    return AdminProductOut(
        id=product.id,
        name=product.name,
        brand=product.brand,
        pack_size=product.pack_size,
        price_paise=product.price_paise or 0,
        stock_quantity=product.inventory.quantity if product.inventory else 0,
        active=product.active,
        archived=product.archived,
        vendor_id=product.vendor_id,
        vendor_name=product.vendor.business_name if product.vendor else None,
        category_name=product.category.name if product.category else None,
        created_at=product.created_at,
    )


def list_all_orders(db: Session) -> list[OrderOut]:
    orders = db.query(Order).order_by(Order.created_at.desc()).limit(100).all()
    return [serialize_order(db, o) for o in orders]
