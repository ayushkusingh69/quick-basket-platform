"""Customer marketplace catalog, cart, and transactional checkout service."""

import uuid
from collections import defaultdict
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import asc, desc
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.exceptions import APIError
from app.models.catalog import Category, Inventory, Product
from app.models.order import Cart, CartItem, Commission, Order, OrderItem, Payment
from app.models.user import Vendor
from app.providers.matcher import normalize_text
from app.schemas.common import PaginatedResponse
from app.schemas.marketplace import (
    CartItemOut,
    CartOut,
    CategoryOut,
    CheckoutRequest,
    CommissionOut,
    MarketplaceProductOut,
    MarketplaceVendorOut,
    OrderItemOut,
    OrderOut,
    PaymentOut,
    VendorFulfillmentGroupOut,
)


def _to_marketplace_product_out(product: Product) -> MarketplaceProductOut:
    stock_qty = product.inventory.quantity if product.inventory else 0
    return MarketplaceProductOut(
        id=product.id,
        name=product.name,
        brand=product.brand,
        description=product.description,
        pack_size=product.pack_size,
        image_url=product.image_url,
        price_paise=product.price_paise or 0,
        stock_quantity=stock_qty,
        active=product.active,
        category=CategoryOut.model_validate(product.category) if product.category else None,
        vendor=MarketplaceVendorOut.model_validate(product.vendor),
        created_at=product.created_at,
    )


def list_public_categories(db: Session) -> list[CategoryOut]:
    categories = (
        db.query(Category)
        .filter(Category.active.is_(True))
        .order_by(Category.name.asc())
        .all()
    )
    return [CategoryOut.model_validate(c) for c in categories]


def list_marketplace_products(
    db: Session,
    q: Optional[str] = None,
    category_slug: Optional[str] = None,
    vendor_id: Optional[uuid.UUID] = None,
    min_price_paise: Optional[int] = None,
    max_price_paise: Optional[int] = None,
    in_stock_only: bool = False,
    sort: str = "newest",
    page: int = 1,
    page_size: int = 12,
) -> PaginatedResponse[MarketplaceProductOut]:
    query = (
        db.query(Product)
        .join(Vendor, Product.vendor_id == Vendor.id)
        .outerjoin(Category, Product.category_id == Category.id)
        .outerjoin(Inventory, Product.id == Inventory.product_id)
        .options(
            joinedload(Product.vendor),
            joinedload(Product.category),
            joinedload(Product.inventory),
        )
        .filter(
            Product.product_type == "marketplace",
            Product.active.is_(True),
            Product.archived.is_(False),
            Vendor.status == "approved",
        )
    )

    if category_slug and category_slug.strip():
        query = query.filter(Category.slug == category_slug.strip().lower())
    if vendor_id:
        query = query.filter(Product.vendor_id == vendor_id)
    if min_price_paise is not None:
        query = query.filter(Product.price_paise >= min_price_paise)
    if max_price_paise is not None:
        query = query.filter(Product.price_paise <= max_price_paise)
    if in_stock_only:
        query = query.filter(Inventory.quantity > 0)

    if sort == "price_asc":
        query = query.order_by(asc(Product.price_paise), asc(Product.name))
    elif sort == "price_desc":
        query = query.order_by(desc(Product.price_paise), asc(Product.name))
    elif sort == "name_asc":
        query = query.order_by(asc(Product.name))
    else:
        query = query.order_by(desc(Product.created_at))

    all_rows = query.all()
    if q and q.strip():
        tokens = normalize_text(q).split()
        filtered = []
        for p in all_rows:
            haystack = " ".join(
                filter(
                    None,
                    [
                        p.normalized_name,
                        normalize_text(p.name),
                        normalize_text(p.brand or ""),
                        normalize_text(p.vendor.business_name),
                    ],
                )
            )
            if all(tok in haystack for tok in tokens):
                filtered.append(p)
        all_rows = filtered

    total = len(all_rows)
    start = (page - 1) * page_size
    paged = all_rows[start : start + page_size]
    return PaginatedResponse(
        items=[_to_marketplace_product_out(p) for p in paged],
        total=total,
        page=page,
        page_size=page_size,
    )


def get_marketplace_product_detail(db: Session, product_id: uuid.UUID) -> MarketplaceProductOut:
    product = (
        db.query(Product)
        .join(Vendor, Product.vendor_id == Vendor.id)
        .options(
            joinedload(Product.vendor),
            joinedload(Product.category),
            joinedload(Product.inventory),
        )
        .filter(
            Product.id == product_id,
            Product.product_type == "marketplace",
            Product.active.is_(True),
            Product.archived.is_(False),
            Vendor.status == "approved",
        )
        .first()
    )
    if not product:
        raise APIError(404, "PRODUCT_NOT_FOUND", "Marketplace product not found.")
    return _to_marketplace_product_out(product)


def _get_or_create_cart(db: Session, customer_id: uuid.UUID) -> Cart:
    cart = db.query(Cart).filter(Cart.customer_id == customer_id).first()
    if not cart:
        cart = Cart(customer_id=customer_id)
        db.add(cart)
        db.flush()
    return cart


def _serialize_cart(db: Session, cart: Cart) -> CartOut:
    cart_items = (
        db.query(CartItem)
        .filter(CartItem.cart_id == cart.id)
        .order_by(CartItem.created_at.asc())
        .all()
    )
    items_out: list[CartItemOut] = []
    total_paise = 0
    total_items = 0

    for ci in cart_items:
        product = (
            db.query(Product)
            .options(joinedload(Product.vendor), joinedload(Product.inventory))
            .filter(Product.id == ci.product_id)
            .first()
        )
        if (
            not product
            or not product.active
            or product.archived
            or not product.vendor
            or product.vendor.status != "approved"
        ):
            continue
        unit_price = product.price_paise or 0
        subtotal = unit_price * ci.quantity
        stock = product.inventory.quantity if product.inventory else 0
        total_paise += subtotal
        total_items += ci.quantity
        items_out.append(
            CartItemOut(
                id=ci.id,
                product_id=product.id,
                product_name=product.name,
                pack_size=product.pack_size,
                image_url=product.image_url,
                vendor_id=product.vendor.id,
                vendor_name=product.vendor.business_name,
                unit_price_paise=unit_price,
                quantity=ci.quantity,
                subtotal_paise=subtotal,
                available_stock=stock,
            )
        )

    return CartOut(items=items_out, total_items=total_items, total_paise=total_paise)


def get_customer_cart(db: Session, customer_id: uuid.UUID) -> CartOut:
    cart = _get_or_create_cart(db, customer_id)
    db.commit()
    return _serialize_cart(db, cart)


def add_cart_item(
    db: Session, customer_id: uuid.UUID, product_id: uuid.UUID, quantity: int
) -> CartOut:
    product = (
        db.query(Product)
        .options(joinedload(Product.vendor), joinedload(Product.inventory))
        .filter(
            Product.id == product_id,
            Product.product_type == "marketplace",
            Product.active.is_(True),
            Product.archived.is_(False),
        )
        .first()
    )
    if not product or not product.vendor or product.vendor.status != "approved":
        raise APIError(404, "PRODUCT_NOT_FOUND", "Product is unavailable for purchase.")

    stock = product.inventory.quantity if product.inventory else 0
    cart = _get_or_create_cart(db, customer_id)

    existing = (
        db.query(CartItem)
        .filter(CartItem.cart_id == cart.id, CartItem.product_id == product.id)
        .first()
    )
    new_qty = (existing.quantity if existing else 0) + quantity
    if new_qty > stock:
        raise APIError(
            409,
            "INSUFFICIENT_STOCK",
            f"Only {stock} unit(s) of '{product.name}' are available in stock.",
            {"available_stock": stock, "requested": new_qty},
        )

    if existing:
        existing.quantity = new_qty
    else:
        db.add(CartItem(cart_id=cart.id, product_id=product.id, quantity=quantity))

    cart.updated_at = datetime.now(timezone.utc)
    db.commit()
    return _serialize_cart(db, cart)


def update_cart_item(
    db: Session, customer_id: uuid.UUID, item_id: uuid.UUID, quantity: int
) -> CartOut:
    cart = _get_or_create_cart(db, customer_id)
    item = (
        db.query(CartItem)
        .filter(CartItem.id == item_id, CartItem.cart_id == cart.id)
        .first()
    )
    if not item:
        raise APIError(404, "CART_ITEM_NOT_FOUND", "Cart item not found.")

    product = (
        db.query(Product)
        .options(joinedload(Product.inventory))
        .filter(Product.id == item.product_id)
        .first()
    )
    stock = product.inventory.quantity if product and product.inventory else 0
    if quantity > stock:
        raise APIError(
            409,
            "INSUFFICIENT_STOCK",
            f"Only {stock} unit(s) available in stock.",
            {"available_stock": stock, "requested": quantity},
        )

    item.quantity = quantity
    cart.updated_at = datetime.now(timezone.utc)
    db.commit()
    return _serialize_cart(db, cart)


def remove_cart_item(db: Session, customer_id: uuid.UUID, item_id: uuid.UUID) -> CartOut:
    cart = _get_or_create_cart(db, customer_id)
    item = (
        db.query(CartItem)
        .filter(CartItem.id == item_id, CartItem.cart_id == cart.id)
        .first()
    )
    if not item:
        raise APIError(404, "CART_ITEM_NOT_FOUND", "Cart item not found.")
    db.delete(item)
    cart.updated_at = datetime.now(timezone.utc)
    db.commit()
    return _serialize_cart(db, cart)


def serialize_order(db: Session, order: Order) -> OrderOut:
    items = (
        db.query(OrderItem)
        .options(joinedload(OrderItem.commission))
        .filter(OrderItem.order_id == order.id)
        .order_by(OrderItem.created_at.asc())
        .all()
    )
    vendor_ids = {item.vendor_id for item in items}
    vendors = {
        v.id: v.business_name
        for v in db.query(Vendor).filter(Vendor.id.in_(vendor_ids)).all()
    } if vendor_ids else {}

    item_outs: list[OrderItemOut] = []
    grouped: dict[uuid.UUID, list[OrderItemOut]] = defaultdict(list)

    for oi in items:
        v_name = vendors.get(oi.vendor_id, "Vendor")
        comm_out = CommissionOut.model_validate(oi.commission) if oi.commission else None
        out = OrderItemOut(
            id=oi.id,
            product_id=oi.product_id,
            vendor_id=oi.vendor_id,
            vendor_name=v_name,
            name_snapshot=oi.name_snapshot,
            quantity=oi.quantity,
            unit_price_paise=oi.unit_price_paise,
            subtotal_paise=oi.subtotal_paise,
            fulfillment_status=oi.fulfillment_status,
            commission=comm_out,
        )
        item_outs.append(out)
        grouped[oi.vendor_id].append(out)

    vendor_groups: list[VendorFulfillmentGroupOut] = []
    for vid, v_items in grouped.items():
        vendor_groups.append(
            VendorFulfillmentGroupOut(
                vendor_id=vid,
                vendor_name=vendors.get(vid, "Vendor"),
                subtotal_paise=sum(i.subtotal_paise for i in v_items),
                commission_total_paise=sum(
                    i.commission.amount_paise if i.commission else 0 for i in v_items
                ),
                items=v_items,
            )
        )

    payment = db.query(Payment).filter(Payment.order_id == order.id).first()
    return OrderOut(
        id=order.id,
        customer_id=order.customer_id,
        address_snapshot=order.address_snapshot,
        total_paise=order.total_paise,
        status=order.status,
        idempotency_key=order.idempotency_key,
        created_at=order.created_at,
        items=item_outs,
        vendor_groups=vendor_groups,
        payment=PaymentOut.model_validate(payment) if payment else None,
    )


def checkout_cart(
    db: Session, customer_id: uuid.UUID, payload: CheckoutRequest
) -> tuple[OrderOut, bool]:
    """Transactionally validate inventory with row locks, deduct stock, split order by vendor, and compute commissions.

    Returns (OrderOut, created_new: bool). Repeated idempotency_key returns existing order without double deduction.
    """
    existing_order = (
        db.query(Order)
        .filter(
            Order.customer_id == customer_id,
            Order.idempotency_key == payload.idempotency_key,
        )
        .first()
    )
    if existing_order:
        return serialize_order(db, existing_order), False

    cart = db.query(Cart).filter(Cart.customer_id == customer_id).first()
    if not cart:
        raise APIError(400, "EMPTY_CART", "Your cart is empty.")

    cart_items = (
        db.query(CartItem)
        .filter(CartItem.cart_id == cart.id)
        .order_by(CartItem.product_id.asc())  # deterministic lock ordering prevents deadlocks
        .all()
    )
    if not cart_items:
        raise APIError(400, "EMPTY_CART", "Your cart is empty.")

    settings = get_settings()
    rate_bps = settings.default_commission_rate_bps

    try:
        total_paise = 0
        line_entries: list[tuple[Product, Inventory, int, int, int]] = []

        for ci in cart_items:
            product = (
                db.query(Product)
                .options(joinedload(Product.vendor))
                .filter(Product.id == ci.product_id)
                .first()
            )
            if (
                not product
                or product.product_type != "marketplace"
                or not product.active
                or product.archived
                or not product.vendor
                or product.vendor.status != "approved"
                or product.price_paise is None
            ):
                raise APIError(
                    400,
                    "PRODUCT_UNAVAILABLE",
                    "One or more products in your cart are no longer available.",
                )

            inv = (
                db.query(Inventory)
                .filter(Inventory.product_id == product.id)
                .with_for_update()
                .first()
            )
            if not inv or inv.quantity < ci.quantity:
                avail = inv.quantity if inv else 0
                raise APIError(
                    409,
                    "INSUFFICIENT_STOCK",
                    f"Insufficient stock for '{product.name}'. Available: {avail}.",
                    {"product_id": str(product.id), "available_stock": avail},
                )

            unit_price = product.price_paise
            subtotal = unit_price * ci.quantity
            total_paise += subtotal
            line_entries.append((product, inv, ci.quantity, unit_price, subtotal))

        order = Order(
            customer_id=customer_id,
            address_snapshot=payload.address.model_dump(),
            total_paise=total_paise,
            status="placed",
            idempotency_key=payload.idempotency_key,
        )
        db.add(order)
        db.flush()

        for product, inv, qty, unit_price, subtotal in line_entries:
            inv.quantity -= qty
            order_item = OrderItem(
                order_id=order.id,
                product_id=product.id,
                vendor_id=product.vendor_id,
                quantity=qty,
                unit_price_paise=unit_price,
                subtotal_paise=subtotal,
                name_snapshot=f"{product.name} ({product.pack_size})",
                fulfillment_status="placed",
            )
            db.add(order_item)
            db.flush()

            # Bonus: store configurable commission snapshot at checkout
            commission_paise = (subtotal * rate_bps) // 10_000
            db.add(
                Commission(
                    order_item_id=order_item.id,
                    rate_bps=rate_bps,
                    amount_paise=commission_paise,
                    settlement_status="pending",
                )
            )

        payment_status = "simulated_paid" if payload.payment_method == "demo" else "pending_cod"
        db.add(
            Payment(
                order_id=order.id,
                method=payload.payment_method,
                amount_paise=total_paise,
                status=payment_status,
                reference=f"SIM-{str(order.id)[:8].upper()}",
            )
        )

        # Clear customer cart atomically within the same transaction
        db.query(CartItem).filter(CartItem.cart_id == cart.id).delete(synchronize_session=False)
        db.commit()
        db.refresh(order)
        return serialize_order(db, order), True

    except Exception:
        db.rollback()
        raise


def list_customer_orders(
    db: Session, customer_id: uuid.UUID, page: int = 1, page_size: int = 10
) -> PaginatedResponse[OrderOut]:
    query = (
        db.query(Order)
        .filter(Order.customer_id == customer_id)
        .order_by(Order.created_at.desc())
    )
    total = query.count()
    orders = query.offset((page - 1) * page_size).limit(page_size).all()
    return PaginatedResponse(
        items=[serialize_order(db, o) for o in orders],
        total=total,
        page=page,
        page_size=page_size,
    )


def get_customer_order_detail(
    db: Session, customer_id: uuid.UUID, order_id: uuid.UUID
) -> OrderOut:
    order = (
        db.query(Order)
        .filter(Order.id == order_id, Order.customer_id == customer_id)
        .first()
    )
    if not order:
        raise APIError(404, "ORDER_NOT_FOUND", "Order not found.")
    return serialize_order(db, order)
