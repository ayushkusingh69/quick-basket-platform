"""Public marketplace catalog and Customer-only cart & order endpoints."""

import uuid
from typing import Literal, Optional

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import require_roles
from app.models.user import User
from app.schemas.common import PaginatedResponse
from app.schemas.marketplace import (
    CartItemAddRequest,
    CartItemUpdateRequest,
    CartOut,
    CategoryOut,
    CheckoutRequest,
    MarketplaceProductOut,
    OrderOut,
)
from app.services.marketplace_service import (
    add_cart_item,
    checkout_cart,
    get_customer_cart,
    get_customer_order_detail,
    get_marketplace_product_detail,
    list_customer_orders,
    list_marketplace_products,
    list_public_categories,
    remove_cart_item,
    update_cart_item,
)

router = APIRouter(tags=["marketplace"])


@router.get("/categories", response_model=list[CategoryOut])
def get_categories(db: Session = Depends(get_db)) -> list[CategoryOut]:
    return list_public_categories(db)


@router.get("/products", response_model=PaginatedResponse[MarketplaceProductOut])
def list_products(
    q: Optional[str] = Query(default=None, max_length=120),
    category: Optional[str] = Query(default=None, max_length=120),
    vendor_id: Optional[uuid.UUID] = Query(default=None),
    min_price_paise: Optional[int] = Query(default=None, ge=0),
    max_price_paise: Optional[int] = Query(default=None, ge=0),
    in_stock: bool = Query(default=False),
    sort: Literal["newest", "price_asc", "price_desc", "name_asc"] = Query(default="newest"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=50),
    db: Session = Depends(get_db),
) -> PaginatedResponse[MarketplaceProductOut]:
    return list_marketplace_products(
        db=db,
        q=q,
        category_slug=category,
        vendor_id=vendor_id,
        min_price_paise=min_price_paise,
        max_price_paise=max_price_paise,
        in_stock_only=in_stock,
        sort=sort,
        page=page,
        page_size=page_size,
    )


@router.get("/products/{product_id}", response_model=MarketplaceProductOut)
def get_product(product_id: uuid.UUID, db: Session = Depends(get_db)) -> MarketplaceProductOut:
    return get_marketplace_product_detail(db=db, product_id=product_id)


@router.get("/cart", response_model=CartOut)
def get_cart(
    current_customer: User = Depends(require_roles("customer")),
    db: Session = Depends(get_db),
) -> CartOut:
    return get_customer_cart(db=db, customer_id=current_customer.id)


@router.post("/cart/items", response_model=CartOut, status_code=201)
def post_cart_item(
    payload: CartItemAddRequest,
    current_customer: User = Depends(require_roles("customer")),
    db: Session = Depends(get_db),
) -> CartOut:
    return add_cart_item(
        db=db,
        customer_id=current_customer.id,
        product_id=payload.product_id,
        quantity=payload.quantity,
    )


@router.patch("/cart/items/{item_id}", response_model=CartOut)
def patch_cart_item(
    item_id: uuid.UUID,
    payload: CartItemUpdateRequest,
    current_customer: User = Depends(require_roles("customer")),
    db: Session = Depends(get_db),
) -> CartOut:
    return update_cart_item(
        db=db,
        customer_id=current_customer.id,
        item_id=item_id,
        quantity=payload.quantity,
    )


@router.delete("/cart/items/{item_id}", response_model=CartOut)
def delete_cart_item(
    item_id: uuid.UUID,
    current_customer: User = Depends(require_roles("customer")),
    db: Session = Depends(get_db),
) -> CartOut:
    return remove_cart_item(db=db, customer_id=current_customer.id, item_id=item_id)


@router.post("/orders", response_model=OrderOut, status_code=201)
def create_order(
    payload: CheckoutRequest,
    response: Response,
    current_customer: User = Depends(require_roles("customer")),
    db: Session = Depends(get_db),
) -> OrderOut:
    order_out, created_new = checkout_cart(
        db=db, customer_id=current_customer.id, payload=payload
    )
    if not created_new:
        response.status_code = 200
    return order_out


@router.get("/orders", response_model=PaginatedResponse[OrderOut])
def get_orders(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=50),
    current_customer: User = Depends(require_roles("customer")),
    db: Session = Depends(get_db),
) -> PaginatedResponse[OrderOut]:
    return list_customer_orders(
        db=db, customer_id=current_customer.id, page=page, page_size=page_size
    )


@router.get("/orders/{order_id}", response_model=OrderOut)
def get_order_detail(
    order_id: uuid.UUID,
    current_customer: User = Depends(require_roles("customer")),
    db: Session = Depends(get_db),
) -> OrderOut:
    return get_customer_order_detail(
        db=db, customer_id=current_customer.id, order_id=order_id
    )
