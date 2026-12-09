"""Vendor product, inventory, and fulfillment management service with strict ownership checks."""

import uuid
from datetime import datetime, timezone

from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import APIError
from app.models.catalog import Category, Inventory, Product
from app.models.order import Commission, Order, OrderItem
from app.models.user import Vendor
from app.providers.matcher import parse_pack_size, strip_pack_from_name
from app.schemas.vendor import (
    VendorOrderItemOut,
    VendorProductCreate,
    VendorProductOut,
    VendorProductUpdate,
    VendorProfileOut,
)

ALLOWED_FULFILLMENT_TRANSITIONS: dict[str, set[str]] = {
    "placed": {"processing", "cancelled"},
    "processing": {"shipped", "cancelled"},
    "shipped": {"delivered"},
    "delivered": set(),
    "cancelled": set(),
}


def _to_vendor_product_out(product: Product) -> VendorProductOut:
    return VendorProductOut(
        id=product.id,
        vendor_id=product.vendor_id,
        category_id=product.category_id,
        category_name=product.category.name if product.category else None,
        name=product.name,
        brand=product.brand,
        description=product.description,
        pack_size=product.pack_size,
        image_url=product.image_url,
        price_paise=product.price_paise or 0,
        stock_quantity=product.inventory.quantity if product.inventory else 0,
        active=product.active,
        archived=product.archived,
        created_at=product.created_at,
        updated_at=product.updated_at,
    )


def get_vendor_profile(db: Session, user_id: uuid.UUID) -> VendorProfileOut:
    vendor = db.query(Vendor).filter(Vendor.user_id == user_id).first()
    if not vendor:
        raise APIError(404, "VENDOR_NOT_FOUND", "Vendor profile not found.")
    return VendorProfileOut.model_validate(vendor)


def list_vendor_products(db: Session, vendor: Vendor) -> list[VendorProductOut]:
    products = (
        db.query(Product)
        .options(joinedload(Product.category), joinedload(Product.inventory))
        .filter(
            Product.vendor_id == vendor.id,
            Product.product_type == "marketplace",
            Product.archived.is_(False),
        )
        .order_by(Product.created_at.desc())
        .all()
    )
    return [_to_vendor_product_out(p) for p in products]


def create_vendor_product(
    db: Session, vendor: Vendor, payload: VendorProductCreate
) -> VendorProductOut:
    category = db.get(Category, payload.category_id)
    if not category or not category.active:
        raise APIError(400, "INVALID_CATEGORY", "Selected category does not exist or is inactive.")

    parsed_pack = parse_pack_size(payload.pack_size)
    product = Product(
        vendor_id=vendor.id,
        category_id=category.id,
        name=payload.name.strip(),
        normalized_name=strip_pack_from_name(payload.name, payload.pack_size),
        brand=payload.brand.strip() if payload.brand else None,
        description=payload.description.strip() if payload.description else None,
        pack_size=payload.pack_size.strip(),
        pack_quantity_value=parsed_pack.quantity_value,
        pack_unit=parsed_pack.base_unit,
        image_url=payload.image_url.strip() if payload.image_url else "/images/milk.svg",
        price_paise=payload.price_paise,
        active=payload.active,
        archived=False,
        product_type="marketplace",
    )
    db.add(product)
    db.flush()

    db.add(Inventory(product_id=product.id, quantity=payload.stock_quantity))
    db.commit()

    loaded = (
        db.query(Product)
        .options(joinedload(Product.category), joinedload(Product.inventory))
        .filter(Product.id == product.id)
        .one()
    )
    return _to_vendor_product_out(loaded)


def _get_owned_product(db: Session, vendor: Vendor, product_id: uuid.UUID) -> Product:
    product = (
        db.query(Product)
        .options(joinedload(Product.category), joinedload(Product.inventory))
        .filter(
            Product.id == product_id,
            Product.product_type == "marketplace",
        )
        .first()
    )
    if not product:
        raise APIError(404, "PRODUCT_NOT_FOUND", "Product not found.")
    if product.vendor_id != vendor.id:
        raise APIError(403, "FORBIDDEN", "You can only manage your own products.")
    return product


def update_vendor_product(
    db: Session, vendor: Vendor, product_id: uuid.UUID, payload: VendorProductUpdate
) -> VendorProductOut:
    product = _get_owned_product(db, vendor, product_id)

    if payload.category_id is not None:
        category = db.get(Category, payload.category_id)
        if not category or not category.active:
            raise APIError(400, "INVALID_CATEGORY", "Selected category is invalid or inactive.")
        product.category_id = category.id

    if payload.name is not None:
        product.name = payload.name.strip()
    if payload.pack_size is not None:
        product.pack_size = payload.pack_size.strip()
        parsed_pack = parse_pack_size(product.pack_size)
        product.pack_quantity_value = parsed_pack.quantity_value
        product.pack_unit = parsed_pack.base_unit
    product.normalized_name = strip_pack_from_name(product.name, product.pack_size)

    if payload.brand is not None:
        product.brand = payload.brand.strip() or None
    if payload.description is not None:
        product.description = payload.description.strip() or None
    if payload.image_url is not None:
        product.image_url = payload.image_url.strip() or "/images/milk.svg"
    if payload.price_paise is not None:
        product.price_paise = payload.price_paise
    if payload.active is not None:
        product.active = payload.active

    db.commit()
    db.refresh(product)
    return _to_vendor_product_out(product)


def archive_or_delete_vendor_product(
    db: Session, vendor: Vendor, product_id: uuid.UUID
) -> dict[str, str]:
    product = _get_owned_product(db, vendor, product_id)
    has_orders = db.query(OrderItem).filter(OrderItem.product_id == product.id).first() is not None
    if has_orders:
        # Preserve referenced order history; archive instead of hard-deleting
        product.archived = True
        product.active = False
        db.commit()
        return {"status": "archived", "message": "Product archived because it has order history."}

    product.archived = True
    product.active = False
    db.commit()
    return {"status": "archived", "message": "Product removed from active catalog."}


def update_vendor_inventory(
    db: Session, vendor: Vendor, product_id: uuid.UUID, quantity: int
) -> VendorProductOut:
    product = _get_owned_product(db, vendor, product_id)
    if product.inventory:
        product.inventory.quantity = quantity
    else:
        db.add(Inventory(product_id=product.id, quantity=quantity))
    db.commit()
    db.refresh(product)
    return _to_vendor_product_out(product)


def list_vendor_order_items(db: Session, vendor: Vendor) -> list[VendorOrderItemOut]:
    items = (
        db.query(OrderItem)
        .options(joinedload(OrderItem.order), joinedload(OrderItem.commission))
        .filter(OrderItem.vendor_id == vendor.id)
        .order_by(OrderItem.created_at.desc())
        .all()
    )
    results: list[VendorOrderItemOut] = []
    for oi in items:
        city = None
        if oi.order and isinstance(oi.order.address_snapshot, dict):
            city = oi.order.address_snapshot.get("city")
        results.append(
            VendorOrderItemOut(
                id=oi.id,
                order_id=oi.order_id,
                product_id=oi.product_id,
                name_snapshot=oi.name_snapshot,
                quantity=oi.quantity,
                unit_price_paise=oi.unit_price_paise,
                subtotal_paise=oi.subtotal_paise,
                fulfillment_status=oi.fulfillment_status,
                order_status=oi.order.status if oi.order else oi.fulfillment_status,
                customer_city=city,  # privacy: do not expose street address to unrelated fulfillment view
                commission_rate_bps=oi.commission.rate_bps if oi.commission else None,
                commission_amount_paise=oi.commission.amount_paise if oi.commission else None,
                settlement_status=oi.commission.settlement_status if oi.commission else None,
                created_at=oi.created_at,
            )
        )
    return results


def _derive_parent_order_status(statuses: list[str]) -> str:
    if not statuses:
        return "placed"
    unique = set(statuses)
    if unique == {"cancelled"}:
        return "cancelled"
    non_cancelled = [s for s in statuses if s != "cancelled"]
    if all(s == "delivered" for s in non_cancelled):
        return "delivered"
    if any(s == "shipped" for s in non_cancelled) or any(s == "delivered" for s in non_cancelled):
        return "shipped"
    if any(s == "processing" for s in non_cancelled):
        return "processing"
    return "placed"


def update_vendor_order_item_status(
    db: Session, vendor: Vendor, item_id: uuid.UUID, new_status: str
) -> VendorOrderItemOut:
    item = (
        db.query(OrderItem)
        .options(joinedload(OrderItem.order), joinedload(OrderItem.commission))
        .filter(OrderItem.id == item_id)
        .first()
    )
    if not item:
        raise APIError(404, "ORDER_ITEM_NOT_FOUND", "Order item not found.")
    if item.vendor_id != vendor.id:
        raise APIError(403, "FORBIDDEN", "You can only update fulfillment for your own order items.")

    allowed = ALLOWED_FULFILLMENT_TRANSITIONS.get(item.fulfillment_status, set())
    if new_status not in allowed:
        raise APIError(
            400,
            "INVALID_STATUS_TRANSITION",
            f"Cannot transition fulfillment status from '{item.fulfillment_status}' to '{new_status}'.",
            {"current_status": item.fulfillment_status, "allowed_next": sorted(allowed)},
        )

    item.fulfillment_status = new_status

    # Bonus: simulate vendor commission settlement when delivered
    if new_status == "delivered" and item.commission:
        item.commission.settlement_status = "settled_simulated"
        item.commission.settled_at = datetime.now(timezone.utc)

    # Sync parent order summary status
    sibling_items = db.query(OrderItem).filter(OrderItem.order_id == item.order_id).all()
    if item.order:
        item.order.status = _derive_parent_order_status(
            [s.fulfillment_status for s in sibling_items]
        )

    db.commit()
    db.refresh(item)
    city = (
        item.order.address_snapshot.get("city")
        if item.order and isinstance(item.order.address_snapshot, dict)
        else None
    )
    return VendorOrderItemOut(
        id=item.id,
        order_id=item.order_id,
        product_id=item.product_id,
        name_snapshot=item.name_snapshot,
        quantity=item.quantity,
        unit_price_paise=item.unit_price_paise,
        subtotal_paise=item.subtotal_paise,
        fulfillment_status=item.fulfillment_status,
        order_status=item.order.status if item.order else item.fulfillment_status,
        customer_city=city,
        commission_rate_bps=item.commission.rate_bps if item.commission else None,
        commission_amount_paise=item.commission.amount_paise if item.commission else None,
        settlement_status=item.commission.settlement_status if item.commission else None,
        created_at=item.created_at,
    )
