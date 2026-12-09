"""Phase 1 tests for authentication, JWT validation, and RBAC enforcement."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.user import User


def _register_and_token(client: TestClient, email: str, role: str = "customer", business_name: str | None = None) -> tuple[str, dict]:
    body = {
        "email": email,
        "password": "StrongPassword123!",
        "full_name": "Test User",
        "role": role,
    }
    if business_name:
        body["business_name"] = business_name
    resp = client.post("/api/v1/auth/register", json=body)
    assert resp.status_code == 201, resp.text
    data = resp.json()
    return data["access_token"], data["user"]


def test_public_registration_rejects_admin_role(client: TestClient) -> None:
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "email": "attacker@example.com",
            "password": "StrongPassword123!",
            "full_name": "Attacker",
            "role": "admin",
        },
    )
    assert resp.status_code == 422
    assert resp.json()["error"]["code"] == "VALIDATION_ERROR"


def test_vendor_registration_starts_pending(client: TestClient) -> None:
    token, user = _register_and_token(
        client,
        email="newvendor@example.com",
        role="vendor",
        business_name="Green Valley Foods",
    )
    assert user["role"] == "vendor"
    assert user["vendor"]["status"] == "pending"

    me_resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_resp.status_code == 200
    assert me_resp.json()["vendor"]["business_name"] == "Green Valley Foods"


def test_invalid_login_and_invalid_token_return_401(client: TestClient) -> None:
    _register_and_token(client, email="buyer@example.com", role="customer")

    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "buyer@example.com", "password": "WrongPassword999"},
    )
    assert bad_login.status_code == 401
    assert bad_login.json()["error"]["code"] == "INVALID_CREDENTIALS"

    unauth_me = client.get("/api/v1/auth/me")
    assert unauth_me.status_code == 401

    bad_token_me = client.get(
        "/api/v1/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"}
    )
    assert bad_token_me.status_code == 401


def test_customer_calling_admin_ingestion_returns_403(client: TestClient) -> None:
    customer_token, _ = _register_and_token(client, email="cust@example.com", role="customer")

    resp = client.post(
        "/api/v1/admin/ingestion/refresh",
        json={"adapter": "fixture_json", "location": "Bengaluru-560001"},
        headers={"Authorization": f"Bearer {customer_token}"},
    )
    assert resp.status_code == 403
    assert resp.json()["error"]["code"] == "FORBIDDEN"


def test_admin_can_trigger_ingestion_refresh(client: TestClient, db_session: Session) -> None:
    admin = User(
        email="seeded-admin@example.com",
        full_name="Seeded Admin",
        password_hash=hash_password("AdminSecret123!"),
        role="admin",
        active=True,
    )
    db_session.add(admin)
    db_session.commit()

    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "seeded-admin@example.com", "password": "AdminSecret123!"},
    )
    assert login_resp.status_code == 200
    admin_token = login_resp.json()["access_token"]

    refresh_resp = client.post(
        "/api/v1/admin/ingestion/refresh",
        json={"adapter": "fixture_json", "location": "Bengaluru-560001"},
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert refresh_resp.status_code == 200
    body = refresh_resp.json()
    assert body["status"] == "success"
    assert body["records_persisted"] >= 10
