"""Phase 1 tests for comparison search, filtering, sorting, lowest-offer highlighting, and pack matching."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.seed import seed_database


def test_amul_milk_search_highlights_zepto_lowest_and_separates_pack_sizes(
    client: TestClient, db_session: Session
) -> None:
    seed_database(db_session)

    resp = client.get("/api/v1/compare/products", params={"q": "Amul Milk"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 2  # 500ml and 1L must remain distinct canonical products

    by_pack = {item["pack_size"]: item for item in data["items"]}
    assert "500ml" in by_pack
    assert "1L" in by_pack

    milk_500 = by_pack["500ml"]
    assert milk_500["lowest_price_paise"] == 3200
    assert milk_500["lowest_platforms"] == ["Zepto"]
    offers_500 = {o["platform"]: o for o in milk_500["offers"]}
    assert offers_500["Blinkit"]["price_paise"] == 3400
    assert offers_500["Blinkit"]["is_lowest_available"] is False
    assert offers_500["Zepto"]["price_paise"] == 3200
    assert offers_500["Zepto"]["is_lowest_available"] is True
    assert offers_500["Zepto"]["source_type"] == "sample"

    # Tie case: Amul Milk 1L is 66 INR on both platforms
    milk_1l = by_pack["1L"]
    assert milk_1l["lowest_price_paise"] == 6600
    assert milk_1l["lowest_platforms"] == ["Blinkit", "Zepto"]
    assert all(o["is_lowest_available"] is True for o in milk_1l["offers"])


def test_unavailable_lower_offer_is_excluded_from_best_deal(
    client: TestClient, db_session: Session
) -> None:
    seed_database(db_session)

    resp = client.get("/api/v1/compare/products", params={"q": "Mother Dairy Curd"})
    assert resp.status_code == 200
    items = resp.json()["items"]
    assert len(items) == 1
    curd = items[0]
    # Blinkit is 30 INR but out_of_stock; Zepto 35 INR in_stock must win
    assert curd["lowest_price_paise"] == 3500
    assert curd["lowest_platforms"] == ["Zepto"]
    by_platform = {o["platform"]: o for o in curd["offers"]}
    assert by_platform["Blinkit"]["availability"] == "out_of_stock"
    assert by_platform["Blinkit"]["is_lowest_available"] is False
    assert by_platform["Zepto"]["is_lowest_available"] is True


def test_comparison_filters_sort_and_pagination(
    client: TestClient, db_session: Session
) -> None:
    seed_database(db_session)

    # Sort descending by lowest price
    resp_desc = client.get(
        "/api/v1/compare/products",
        params={"sort": "lowest_price_desc", "page": 1, "page_size": 3},
    )
    assert resp_desc.status_code == 200
    payload = resp_desc.json()
    assert payload["total"] == 7
    assert len(payload["items"]) == 3
    prices = [i["lowest_price_paise"] for i in payload["items"]]
    assert prices == sorted(prices, reverse=True)

    # Filter by price range 2500..3500 paise (Tata Salt 2600, Amul Milk 500ml 3200, Mother Dairy Curd 3500)
    resp_range = client.get(
        "/api/v1/compare/products",
        params={"min_price_paise": 2500, "max_price_paise": 3500, "sort": "lowest_price_asc"},
    )
    assert resp_range.status_code == 200
    range_prices = [i["lowest_price_paise"] for i in resp_range.json()["items"]]
    assert all(2500 <= p <= 3500 for p in range_prices)
    assert range_prices == sorted(range_prices)

    # Filter by platform
    resp_platform = client.get("/api/v1/compare/products", params={"platform": "zepto"})
    assert resp_platform.status_code == 200
    for item in resp_platform.json()["items"]:
        assert all(o["platform_slug"] == "zepto" for o in item["offers"])
