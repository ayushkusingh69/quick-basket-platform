"""Permitted local fixture adapters demonstrating JSON pagination, BeautifulSoup HTML parsing, and Playwright DOM extraction."""

import json
import logging
from pathlib import Path
from typing import Any, Optional

from bs4 import BeautifulSoup

from app.providers.base import FetchPage, ProviderAdapter, ProviderFetchError

logger = logging.getLogger(__name__)
FIXTURES_DIR = Path(__file__).resolve().parent / "fixtures"


class FixtureProviderAdapter(ProviderAdapter):
    """Reads clearly labelled sample/local-fixture data without touching anti-bot-protected sites."""

    def __init__(
        self,
        mode: str = "json",
        json_path: Optional[Path] = None,
        html_path: Optional[Path] = None,
        page_size: int = 6,
    ) -> None:
        self.mode = mode
        self.adapter_name = f"fixture_{mode}"
        self.json_path = json_path or (FIXTURES_DIR / "sample_offers.json")
        self.html_path = html_path or (FIXTURES_DIR / "sample_catalog.html")
        self.page_size = page_size

    def fetch_products(self, location: str, cursor: Optional[str] = None) -> FetchPage:
        if self.mode == "json":
            return self._fetch_json_page(location, cursor)
        if self.mode == "html":
            return self._fetch_bs4_html(location, cursor)
        if self.mode == "playwright":
            return self._fetch_playwright_html(location, cursor)
        raise ProviderFetchError(f"Unsupported fixture mode: {self.mode}")

    def _fetch_json_page(self, location: str, cursor: Optional[str]) -> FetchPage:
        if not self.json_path.exists():
            raise ProviderFetchError(f"Fixture JSON file not found: {self.json_path.name}")
        payload = json.loads(self.json_path.read_text(encoding="utf-8"))
        offers: list[dict[str, Any]] = payload.get("offers", [])
        offset = int(cursor) if cursor is not None else 0
        slice_items = offers[offset : offset + self.page_size]
        records = [{**item, "location": location} for item in slice_items]
        next_offset = offset + self.page_size
        next_cursor = str(next_offset) if next_offset < len(offers) else None
        logger.info(
            "Fetched fixture JSON page",
            extra={"offset": offset, "count": len(records), "next_cursor": next_cursor},
        )
        return FetchPage(records=records, next_cursor=next_cursor)

    def _fetch_bs4_html(self, location: str, cursor: Optional[str]) -> FetchPage:
        if cursor is not None:
            return FetchPage(records=[], next_cursor=None)
        if not self.html_path.exists():
            raise ProviderFetchError(f"Fixture HTML file not found: {self.html_path.name}")

        html = self.html_path.read_text(encoding="utf-8")
        soup = BeautifulSoup(html, "html.parser")
        records: list[dict[str, Any]] = []
        for card in soup.select("article.offer-card"):
            img = card.select_one("img")
            eta_text = card.select_one(".eta-minutes")
            mrp_text = card.select_one(".mrp-inr")
            records.append(
                {
                    "external_id": card.get("data-external-id"),
                    "platform": card.get("data-platform", "Unknown"),
                    "product_name": card.select_one(".product-name").get_text(strip=True),
                    "brand": card.select_one(".brand").get_text(strip=True),
                    "pack_size": card.select_one(".pack-size").get_text(strip=True),
                    "price_inr": float(card.select_one(".price-inr").get_text(strip=True)),
                    "mrp_inr": float(mrp_text.get_text(strip=True)) if mrp_text else None,
                    "availability": card.select_one(".availability").get_text(strip=True),
                    "eta_minutes": int(eta_text.get_text(strip=True)) if eta_text else None,
                    "image_url": img.get("src") if img else None,
                    "location": location,
                    "source_type": "local_fixture",
                    "source_url": "local://sample_catalog.html",
                }
            )
        return FetchPage(records=records, next_cursor=None)

    def _fetch_playwright_html(self, location: str, cursor: Optional[str]) -> FetchPage:
        """Demonstrate Playwright browser automation strictly on a permitted local HTML fixture."""
        if cursor is not None:
            return FetchPage(records=[], next_cursor=None)
        if not self.html_path.exists():
            raise ProviderFetchError(f"Fixture HTML file not found: {self.html_path.name}")

        try:
            from playwright.sync_api import sync_playwright
        except ImportError as exc:
            raise ProviderFetchError("Playwright package is not installed.") from exc

        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(headless=True)
                page = browser.new_page()
                page.goto(self.html_path.as_uri(), wait_until="domcontentloaded", timeout=10000)
                raw_cards = page.eval_on_selector_all(
                    "article.offer-card",
                    """cards => cards.map(c => ({
                        external_id: c.dataset.externalId || null,
                        platform: c.dataset.platform || 'Unknown',
                        product_name: c.querySelector('.product-name')?.textContent?.trim() || '',
                        brand: c.querySelector('.brand')?.textContent?.trim() || null,
                        pack_size: c.querySelector('.pack-size')?.textContent?.trim() || '',
                        price_inr: Number(c.querySelector('.price-inr')?.textContent?.trim() || 0),
                        mrp_inr: c.querySelector('.mrp-inr') ? Number(c.querySelector('.mrp-inr').textContent.trim()) : null,
                        availability: c.querySelector('.availability')?.textContent?.trim() || 'unknown',
                        eta_minutes: c.querySelector('.eta-minutes') ? Number(c.querySelector('.eta-minutes').textContent.trim()) : null,
                        image_url: c.querySelector('img')?.getAttribute('src') || null
                    }))""",
                )
                browser.close()
        except Exception as exc:
            raise ProviderFetchError(
                f"Playwright fixture execution failed: {type(exc).__name__}"
            ) from exc

        records = [
            {
                **card,
                "location": location,
                "source_type": "local_fixture",
                "source_url": "local://sample_catalog.html",
            }
            for card in raw_cards
        ]
        return FetchPage(records=records, next_cursor=None)
