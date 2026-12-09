"""Phase 1 tests for ingestion adapters, pagination, HTML parsing, retries, and stale preservation."""

from datetime import datetime, timedelta, timezone

import httpx
from sqlalchemy.orm import Session

from app.models.comparison import ProductPrice
from app.providers.authorized_api_adapter import AuthorizedAPIProviderAdapter
from app.providers.fixture_adapter import FixtureProviderAdapter
from app.providers.matcher import parse_pack_size
from app.services.ingestion_service import run_ingestion


def test_pack_size_parser_distinguishes_500ml_and_1l() -> None:
    p_500 = parse_pack_size("500 ml")
    p_1l = parse_pack_size("1L")
    assert p_500.base_unit == "ml"
    assert p_1l.base_unit == "ml"
    assert p_500.quantity_value == 500.0
    assert p_1l.quantity_value == 1000.0
    assert p_500.quantity_value != p_1l.quantity_value


def test_fixture_json_pagination_and_bs4_html_adapter(db_session: Session) -> None:
    # Force multi-page fixture pagination with page_size=4
    json_adapter = FixtureProviderAdapter(mode="json", page_size=4)
    run = run_ingestion(db=db_session, adapter=json_adapter, location="Bengaluru-560001")
    assert run.status == "success"
    assert run.records_fetched == 14
    assert run.records_persisted == 14

    # BeautifulSoup local HTML fixture updates existing canonical products cleanly
    html_adapter = FixtureProviderAdapter(mode="html")
    html_run = run_ingestion(db=db_session, adapter=html_adapter, location="Bengaluru-560001")
    assert html_run.status == "success"
    assert html_run.records_fetched == 4


def test_authorized_api_429_retry_and_failure_preserves_prior_prices(db_session: Session) -> None:
    # Seed initial valid prices
    seed_run = run_ingestion(
        db=db_session,
        adapter=FixtureProviderAdapter(mode="json"),
        location="Bengaluru-560001",
    )
    assert seed_run.status == "success"
    before_count = db_session.query(ProductPrice).count()
    old_observed = datetime.now(timezone.utc) - timedelta(hours=2)
    db_session.query(ProductPrice).update({ProductPrice.observed_at: old_observed})
    db_session.commit()

    attempts = {"count": 0}

    def handler(_request: httpx.Request) -> httpx.Response:
        attempts["count"] += 1
        return httpx.Response(429, headers={"Retry-After": "0.1"}, json={"error": "rate_limited"})

    mock_client = httpx.Client(transport=httpx.MockTransport(handler))
    failing_adapter = AuthorizedAPIProviderAdapter(
        base_url="https://api.permitted-partner.example",
        api_key="test-key",
        max_retries=2,
        client=mock_client,
        sleep_fn=lambda _s: None,
    )

    fail_run = run_ingestion(db=db_session, adapter=failing_adapter, location="Bengaluru-560001")
    assert attempts["count"] == 3  # 1 initial + 2 bounded retries
    assert fail_run.status == "failed"
    assert "429" in (fail_run.error_message or "")

    # Prior prices must be preserved, marked stale, and observed_at unchanged
    after_rows = db_session.query(ProductPrice).all()
    assert len(after_rows) == before_count
    assert all(row.is_stale is True for row in after_rows)
    assert all(row.observed_at == old_observed for row in after_rows)


def test_authorized_api_403_stops_without_bypass(db_session: Session) -> None:
    attempts = {"count": 0}

    def handler(_request: httpx.Request) -> httpx.Response:
        attempts["count"] += 1
        return httpx.Response(403, json={"error": "forbidden"})

    mock_client = httpx.Client(transport=httpx.MockTransport(handler))
    adapter = AuthorizedAPIProviderAdapter(
        base_url="https://api.permitted-partner.example",
        api_key="test-key",
        max_retries=2,
        client=mock_client,
        sleep_fn=lambda _s: None,
    )
    fail_run = run_ingestion(db=db_session, adapter=adapter, location="Bengaluru-560001")
    assert attempts["count"] == 1  # Never retries or bypasses 403/anti-bot block
    assert fail_run.status == "failed"
    assert "403" in (fail_run.error_message or "")
