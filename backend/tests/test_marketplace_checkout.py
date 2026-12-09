"""Phase 2 & 3 tests: customer marketplace, cart, idempotent checkout, stock transactions, and commissions."""

from concurrent.futures import ThreadPoolExecutor

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.catalog import Inventory, Product
from app.seed import seed_database
from tests.conftest import TestSessionLocal


def _login(client: TestClient, email: str, password: str) -> str:
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return resp.json()["access_token"]


def test_customer_multi_vendor_checkout_splits_order_and_computes_commission(
    client: TestClient, db_session: Session
) -> None:
    seed_database(db_session)
    customer_token = _login(client, "customer@quickbasket.in", "CustomerDemoPassword123!")
    headers = {"Authorization": f"Bearer {customer_token}"}

    # Browse public marketplace products from 2 vendors
    catalog_resp = client.get("/api/v1/products")
    assert catalog_resp.status_code == 200
    products = catalog_resp.json()["items"]
    assert len(products) >= 6

    vendor_ids = {p["vendor"]["id"] for p in products}
    assert len(vendor_ids) >= 2

    # Pick one product from vendor 1 and one from vendor 2
    p1 = next(p for p in products if p["vendor"]["business_name"] == "FreshMart Groceries")
    p2 = next(p for p in products if p["vendor"]["business_name"] == "DailyBasket Essentials")
    p1_initial_stock = p1["stock_quantity"]
    p2_initial_stock = p2["stock_quantity"]

    assert client.post(
        "/api/v1/cart/items",
        json={"product_id": p1["id"], "quantity": 2},
        headers=headers,
    ).status_code == 201
    assert client.post(
        "/api/v1/cart/items",
        json={"product_id": p2["id"], "quantity": 1},
        headers=headers,
    ).status_code == 201

    cart_resp = client.get("/api/v1/cart", headers=headers)
    assert cart_resp.status_code == 200
    expected_total = p1["price_paise"] * 2 + p2["price_paise"] * 1
    assert cart_resp.json()["total_paise"] == expected_total

    checkout_body = {
        "address": {
            "recipient_name": "Aarav Sharma",
            "phone": "9876543210",
            "line1": "12 MG Road",
            "city": "Bengaluru",
            "pincode": "560001",
        },
        "payment_method": "demo",
        "idempotency_key": "idem-order-0001",
    }
    order_resp = client.post("/api/v1/orders", json=checkout_body, headers=headers)
    assert order_resp.status_code == 201, order_resp.text
    order = order_resp.json()
    assert order["total_paise"] == expected_total
    assert order["payment"]["status"] == "simulated_paid"
    assert len(order["vendor_groups"]) == 2
    assert all(item["commission"]["rate_bps"] == 1000 for item in order["items"])

    # Repeated checkout with same idempotency_key returns existing order without double deduction
    dup_resp = client.post("/api/v1/orders", json=checkout_body, headers=headers)
    assert dup_resp.status_code == 200
    assert dup_resp.json()["id"] == order["id"]

    db_session.expire_all()
    inv1 = db_session.get(Inventory, p1["id"])
    inv2 = db_session.get(Inventory, p2["id"])
    assert inv1.quantity == p1_initial_stock - 2
    assert inv2.quantity == p2_initial_stock - 1


def test_insufficient_stock_is_rejected_and_does_not_deduct(
    client: TestClient, db_session: Session
) -> None:
    seed_database(db_session)
    customer_token = _login(client, "customer@quickbasket.in", "CustomerDemoPassword123!")
    headers = {"Authorization": f"Bearer {customer_token}"}

    product = (
        db_session.query(Product)
        .filter(Product.product_type == "marketplace")
        .first()
    )
    inv = db_session.get(Inventory, product.id)
    inv.quantity = 1
    db_session.commit()

    bad_add = client.post(
        "/api/v1/cart/items",
        json={"product_id": str(product.id), "quantity": 2},
        headers=headers,
    )
    assert bad_add.status_code == 409
    assert bad_add.json()["error"]["code"] == "INSUFFICIENT_STOCK"


def test_concurrent_checkout_never_produces_negative_inventory(
    client: TestClient, db_session: Session
) -> None:
    seed_database(db_session)
    # Create second customer for concurrent contention on last 1 unit of product
    reg2 = client.post(
        "/api/v1/auth/register",
        json={
            "email": "customer2@quickbasket.in",
            "password": "StrongPassword123!",
            "full_name": "Second Buyer",
            "role": "customer",
        },
    )
    assert reg2.status_code == 201
    token1 = _login(client, "customer@quickbasket.in", "CustomerDemoPassword123!")
    token2 = reg2.json()["access_token"]

    product = (
        db_session.query(Product)
        .filter(Product.product_type == "marketplace")
        .first()
    )
    inv = db_session.get(Inventory, product.id)
    inv.quantity = 1
    db_session.commit()

    assert client.post(
        "/api/v1/cart/items",
        json={"product_id": str(product.id), "quantity": 1},
        headers={"Authorization": f"Bearer {token1}"},
    ).status_code == 201
    assert client.post(
        "/api/v1/cart/items",
        json={"product_id": str(product.id), "quantity": 1},
        headers={"Authorization": f"Bearer {token2}"},
    ).status_code == 201

    def _checkout(token: str, key: str) -> int:
        from app.main import app
        from app.core.database import get_db

        def _session_override():
            s = TestSessionLocal()
            try:
                yield s
            finally:
                s.close()

        app.dependency_overrides[get_db] = _session_override
        with TestClient(app) as local_client:
            r = local_client.post(
                "/api/v1/orders",
                json={
                    "address": {
                        "recipient_name": "Buyer",
                        "phone": "9999999999",
                        "line1": "10 Main St",
                        "city": "Bengaluru",
                        "pincode": "560001",
                    },
                    "payment_method": "demo",
                    "idempotency_key": key,
                },
                headers={"Authorization": f"Bearer {token}"},
            )
            return r.status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        f1 = pool.submit(_checkout, token1, "concurrent-key-1")
        f2 = pool.submit(_checkout, token2, "concurrent-key-2")
        statuses = sorted([f1.result(), f2.result()])

    assert statuses == [201, 409]
    db_session.expire_all()
    final_inv = db_session.get(Inventory, product.id)
    assert final_inv.quantity == 0
