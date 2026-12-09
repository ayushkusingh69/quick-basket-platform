"""Ingestion orchestrator with single-worker locking, stale flagging, and failure preservation."""

import logging
from datetime import datetime, timezone
from threading import Lock
from typing import Optional

from sqlalchemy.orm import Session

from app.core.exceptions import APIError
from app.models.comparison import IngestionRun, ProductPrice
from app.providers.authorized_api_adapter import AuthorizedAPIProviderAdapter
from app.providers.base import NormalizedOffer, ProviderAdapter, ProviderFetchError
from app.providers.fixture_adapter import FixtureProviderAdapter
from app.schemas.comparison import IngestionRunOut

logger = logging.getLogger(__name__)
_INGESTION_LOCK = Lock()


def build_adapter(adapter_key: str) -> ProviderAdapter:
    """Instantiate a permitted provider adapter by key."""
    if adapter_key == "fixture_json":
        return FixtureProviderAdapter(mode="json")
    if adapter_key == "fixture_html":
        return FixtureProviderAdapter(mode="html")
    if adapter_key == "fixture_playwright":
        return FixtureProviderAdapter(mode="playwright")
    if adapter_key == "authorized_api":
        return AuthorizedAPIProviderAdapter()
    raise APIError(400, "INVALID_ADAPTER", f"Unknown ingestion adapter: {adapter_key}")


def run_ingestion(
    db: Session,
    adapter: ProviderAdapter,
    location: str = "Bengaluru-560001",
    max_pages: int = 20,
) -> IngestionRunOut:
    """Execute a locked provider refresh; preserve prior prices and flag stale on failure."""
    if not _INGESTION_LOCK.acquire(blocking=False):
        raise APIError(
            409,
            "INGESTION_ALREADY_RUNNING",
            "An ingestion job is already in progress. Try again shortly.",
        )

    run = IngestionRun(
        adapter_name=adapter.adapter_name,
        location=location,
        status="running",
        records_fetched=0,
        records_persisted=0,
        started_at=datetime.now(timezone.utc),
    )
    db.add(run)
    db.commit()
    db.refresh(run)

    try:
        cursor: Optional[str] = None
        all_normalized: list[NormalizedOffer] = []
        pages_seen = 0

        while pages_seen < max_pages:
            page = adapter.fetch_products(location=location, cursor=cursor)
            pages_seen += 1
            for raw_record in page.records:
                all_normalized.append(adapter.normalize(raw_record))
            if not page.next_cursor:
                break
            cursor = page.next_cursor

        persisted_count = adapter.persist(db, all_normalized)
        run.status = "success"
        run.records_fetched = len(all_normalized)
        run.records_persisted = persisted_count
        run.finished_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(run)
        logger.info(
            "Ingestion run succeeded",
            extra={
                "adapter": adapter.adapter_name,
                "location": location,
                "fetched": run.records_fetched,
                "persisted": run.records_persisted,
            },
        )
        return IngestionRunOut.model_validate(run)

    except (ProviderFetchError, Exception) as exc:
        db.rollback()
        # Preserve previous product_prices rows and flag them stale for this location.
        db.query(ProductPrice).filter(ProductPrice.location == location).update(
            {ProductPrice.is_stale: True}, synchronize_session=False
        )
        failed_run = db.get(IngestionRun, run.id)
        if failed_run:
            failed_run.status = "failed"
            failed_run.error_message = str(exc)[:500]
            failed_run.finished_at = datetime.now(timezone.utc)
        db.commit()
        if failed_run:
            db.refresh(failed_run)
            logger.warning(
                "Ingestion run failed; preserved prior prices and flagged stale: %s",
                failed_run.error_message,
            )
            return IngestionRunOut.model_validate(failed_run)
        raise
    finally:
        _INGESTION_LOCK.release()


def list_ingestion_runs(db: Session, limit: int = 20) -> list[IngestionRunOut]:
    runs = (
        db.query(IngestionRun)
        .order_by(IngestionRun.started_at.desc())
        .limit(limit)
        .all()
    )
    return [IngestionRunOut.model_validate(r) for r in runs]
