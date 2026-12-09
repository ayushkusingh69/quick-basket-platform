"""Credential-gated HTTP provider adapter for authorized external feeds.

Explicitly stops on 401/403/anti-bot blocks without attempting circumvention,
honors Retry-After on 429 rate limits, and applies bounded retries on transient failures.
"""

import logging
import time
from typing import Any, Callable, Optional

import httpx

from app.core.config import get_settings
from app.providers.base import FetchPage, ProviderAdapter, ProviderFetchError

logger = logging.getLogger(__name__)


class AuthorizedAPIProviderAdapter(ProviderAdapter):
    """HTTPX adapter for permitted API endpoints configured via environment credentials."""

    adapter_name = "authorized_api"

    def __init__(
        self,
        base_url: Optional[str] = None,
        api_key: Optional[str] = None,
        timeout_seconds: float = 5.0,
        max_retries: int = 2,
        client: Optional[httpx.Client] = None,
        sleep_fn: Callable[[float], None] = time.sleep,
    ) -> None:
        settings = get_settings()
        self.base_url = (base_url if base_url is not None else settings.authorized_provider_api_url).rstrip("/")
        self.api_key = api_key if api_key is not None else settings.authorized_provider_api_key
        self.timeout_seconds = timeout_seconds
        self.max_retries = max_retries
        self._client = client
        self._sleep = sleep_fn

    def fetch_products(self, location: str, cursor: Optional[str] = None) -> FetchPage:
        if not self.base_url or not self.api_key:
            raise ProviderFetchError(
                "Authorized provider credentials are not configured. "
                "Set AUTHORIZED_PROVIDER_API_URL and AUTHORIZED_PROVIDER_API_KEY."
            )

        params: dict[str, Any] = {"location": location}
        if cursor:
            params["cursor"] = cursor

        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Accept": "application/json",
            "User-Agent": "QuickCommerceAggregator/1.0 (PermittedIntegration)",
        }

        own_client = self._client is None
        client = self._client or httpx.Client(timeout=self.timeout_seconds)
        try:
            for attempt in range(self.max_retries + 1):
                try:
                    response = client.get(
                        f"{self.base_url}/products",
                        params=params,
                        headers=headers,
                        timeout=self.timeout_seconds,
                    )
                except (httpx.TimeoutException, httpx.TransportError) as exc:
                    logger.warning(
                        "Authorized provider network/timeout error on attempt %s/%s: %s",
                        attempt + 1,
                        self.max_retries + 1,
                        type(exc).__name__,
                    )
                    if attempt >= self.max_retries:
                        raise ProviderFetchError(
                            f"Authorized provider timed out or failed: {type(exc).__name__}"
                        ) from exc
                    self._sleep(min(2.0 ** attempt, 4.0))
                    continue

                if response.status_code in (401, 403):
                    # Never bypass auth/WAF/anti-bot controls; stop and report clearly.
                    raise ProviderFetchError(
                        f"Access denied by provider (HTTP {response.status_code}); "
                        "anti-bot or credential restrictions are not bypassed.",
                        status_code=response.status_code,
                    )

                if response.status_code == 429:
                    retry_after_raw = response.headers.get("Retry-After", "1")
                    try:
                        delay = min(max(float(retry_after_raw), 0.1), 5.0)
                    except ValueError:
                        delay = 1.0
                    logger.warning(
                        "Authorized provider rate limited (429); retrying after %ss (attempt %s/%s)",
                        delay,
                        attempt + 1,
                        self.max_retries + 1,
                    )
                    if attempt >= self.max_retries:
                        raise ProviderFetchError(
                            "Authorized provider rate limit exceeded (HTTP 429).",
                            status_code=429,
                        )
                    self._sleep(delay)
                    continue

                if response.status_code >= 500:
                    if attempt >= self.max_retries:
                        raise ProviderFetchError(
                            f"Authorized provider server error (HTTP {response.status_code}).",
                            status_code=response.status_code,
                        )
                    self._sleep(min(2.0 ** attempt, 4.0))
                    continue

                if response.status_code >= 400:
                    raise ProviderFetchError(
                        f"Authorized provider returned HTTP {response.status_code}.",
                        status_code=response.status_code,
                    )

                data = response.json()
                raw_items = data.get("items", [])
                records = [
                    {
                        **item,
                        "location": item.get("location", location),
                        "source_type": "authorized_api",
                    }
                    for item in raw_items
                ]
                return FetchPage(records=records, next_cursor=data.get("next_cursor"))

            raise ProviderFetchError("Authorized provider exhausted retry attempts.")
        finally:
            if own_client:
                client.close()
