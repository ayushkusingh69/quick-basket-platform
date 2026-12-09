"""Phase 2 & 3 tests: vendor approval, product ownership, fulfillment transitions, and admin management."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.seed import seed_database


def _login(client: TestClient, email: str, password: str) -> str:
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return resp.json()["access_token"]


def test_pending_vendor_blocked_until_admin_approves(
    client: TestClient, db_session: Session
) -> None:
    seed_database(db_session)
    pending_token = _login(client, "pending_vendor@quickbasket.in", "VendorDemoPassword123!")
    admin_token = _login(client, "admin@quickbasket.in", "AdminDemoPassword123!")

    categories = client.get("/api/v1/categories").json()
    cat_id = categories[0]["id"]

    # Pending vendor cannot publish
    forbidden_create = client.post(
        "/api/v1/vendor/products",
        json={
            "category_id": cat_id,
            "name": "Organic Honey 250g",
            "pack_size": "250g",
            "price_paise": 19900,
            "stock_quantity": 10,
        },
        headers={"Authorization": f"Bearer {pending_token}"},
    )
    assert forbidden_create.status_code == 403
    assert forbidden_create.json()["error"]["code"] == "VENDOR_NOT_APPROVED"

    # Admin approves the vendor
    vendor_me = client.get(
        "/api/v1/vendor/me", headers={"Authorization": f"Bearer {pending_token}"}
    ).json()
    approve_resp = client.patch(
        f"/api/v1/admin/vendors/{vendor_me['id']}/status",
        json={"status": "approved"},
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert approve_resp.status_code == 200
    assert approve_resp.json()["status"] == "approved"

    # Now vendor can publish
    ok_create = client.post(
        "/api/v1/vendor/products",
        json={
            "category_id": cat_id,
            "name": "Organic Honey 250g",
            "pack_size": "250g",
            "price_paise": 19900,
            "stock_quantity": 10,
        },
        headers={"Authorization": f"Bearer {pending_token}"},
    )
    assert ok_create.status_code == 201


def test_vendor_ownership_and_fulfillment_transitions(
    client: TestClient, db_session: Session
) -> None:
    seed_database(db_session)
    v1_token = _login(client, "vendor1@quickbasket.in", "VendorDemoPassword123!")
    v2_token = _login(client, "vendor2@quickbasket.in", "VendorDemoPassword123!")
    cust_token = _login(client, "customer@quickbasket.in", "CustomerDemoPassword123!")

    v1_products = client.get(
        "/api/v1/vendor/products", headers={"Authorization": f"Bearer {v1_token}"}
    ).json()
    v1_product = v1_products[0]

    # Vendor 2 cannot edit Vendor 1's product
    cross_edit = client.patch(
        f"/api/v1/vendor/products/{v1_product['id']}",
        json={"price_paise": 99900},
        headers={"Authorization": f"Bearer {v2_token}"},
    )
    assert cross_edit.status_code == 403

    # Customer places order for Vendor 1's product
    assert client.post(
        "/api/v1/cart/items",
        json={"product_id": v1_product["id"], "quantity": 1},
        headers={"Authorization": f"Bearer {cust_token}"},
    ).status_code == 201
    order = client.post(
        "/api/v1/orders",
        json={
            "address": {
                "recipient_name": "Customer",
                "phone": "9876543210",
                "line1": "22 Park St",
                "city": "Mumbai",
                "pincode": "400001",
            },
            "payment_method": "cod",
            "idempotency_key": "vendor-flow-001",
        },
        headers={"Authorization": f"Bearer {cust_token}"},
    ).json()

    v1_orders = client.get(
        "/api/v1/vendor/orders", headers={"Authorization": f"Bearer {v1_token}"}
    ).json()
    v2_orders = client.get(
        "/api/v1/vendor/orders", headers={"Authorization": f"Bearer {v2_token}"}
    ).json()
    assert len(v1_orders) == 1
    assert len(v2_orders) == 0  # Vendor 2 cannot see Vendor 1's order items

    item_id = v1_orders[0]["id"]
    # Invalid jump placed -> delivered must fail
    bad_jump = client.patch(
        f"/api/v1/vendor/order-items/{item_id}/status",
        json={"fulfillment_status": "delivered"},
        headers={"Authorization": f"Bearer {v1_token}"},
    )
    assert bad_jump.status_code == 400

    # Valid transitions: placed -> processing -> shipped -> delivered
    for step in ("processing", "shipped", "delivered"):
        r = client.patch(
            f"/api/v1/vendor/order-items/{item_id}/status",
            json={"fulfillment_status": step},
            headers={"Authorization": f"Bearer {v1_token}"},
        )
        assert r.status_code == 200
        assert r.json()["fulfillment_status"] == step

    # Delivered settles simulated commission
    final_v1 = client.get(
        "/api/v1/vendor/orders", headers={"Authorization": f"Bearer {v1_token}"}
    ).json()
    assert final_v1[0]["settlement_status"] == "settled_simulated"

    cust_order = client.get(
        f"/api/v1/orders/{order['id']}", headers={"Authorization": f"Bearer {cust_token}"}
    ).json()
    assert cust_order["status"] == "delivered"


def test_admin_dashboard_categories_and_product_moderation(
    client: TestClient, db_session: Session
) -> None:
    seed_database(db_session)
    admin_token = _login(client, "admin@quickbasket.in", "AdminDemoPassword123!")
    headers = {"Authorization": f"Bearer {admin_token}"}

    dash = client.get("/api/v1/admin/dashboard", headers=headers)
    assert dash.status_code == 200
    assert dash.json()["vendors_approved"] == 2
    assert dash.json()["vendors_pending"] == 1
    assert dash.json()["marketplace_products_active"] >= 6

    cat_create = client.post(
        "/api/v1/admin/categories",
        json={"name": "Fresh Fruits", "description": "Seasonal farm fruits"},
        headers=headers,
    )
    assert cat_create.status_code == 201
    cat_id = cat_create.json()["id"]

    # Unused category can be deleted
    cat_del = client.delete(f"/api/v1/admin/categories/{cat_id}", headers=headers)
    assert cat_del.status_code == 200
