# System Architecture & Implementation Plan

## 1. High-Level Architecture

```
Browser (React + Vite + Tailwind)
   │  REST JSON over HTTPS (Bearer JWT)
   ▼
FastAPI REST API (/api/v1)
   ├── Auth & RBAC Middleware (JWT + Argon2 + Ownership Guards)
   ├── Price Comparison Module (Search, Filters, Pack-Size Matching, Best-Deal Highlighting)
   ├── Multi-Vendor Marketplace Module (Phase 2: Catalog, Cart, Transactional Checkout, Vendor/Admin)
   └── Ingestion Service (Single-worker lock, Provider Adapters, Stale Tracking)
   │  SQLAlchemy 2.0 + Alembic
   ▼
PostgreSQL (Supabase)
```

## 2. Database Entity Overview (PostgreSQL)

All tables use UUID primary keys, UTC timestamps (`TIMESTAMPTZ`), nonnegative integer money in **paise** (`1 INR = 100 paise`), and nonnegative integer quantities.

- `users`: Auth identity (`email`, `password_hash`, `role` in `customer|vendor|admin`, `active`).
- `vendors`: 1:1 with vendor user (`user_id` unique FK), `business_name`, `status` (`pending|approved|rejected`), `rejection_reason`, audit fields.
- `categories`: Product taxonomy (`name`, `slug`, `active`).
- `products`: Supports both `canonical` comparison products (`vendor_id = NULL`) and `marketplace` products (`vendor_id` FK), with `normalized_name`, `pack_size`, `pack_quantity_value`, `pack_unit`, `price_paise`, `active`, `archived`.
- `inventory`: 1:1 with `products`, `quantity >= 0` (locked transactionally during Phase 2/3 checkout).
- `platforms`: External comparison sources (`Blinkit`, `Zepto`, etc.) with `enabled` flag.
- `product_prices`: Per-platform, per-location offers for canonical products (`price_paise`, `mrp_paise`, `availability`, `eta_minutes`, `observed_at`, `source_type`, `is_stale`). Unique on `(canonical_product_id, platform_id, location)`.
- `ingestion_runs`: Execution log of provider ingestion jobs (`status`, `records_fetched`, `records_persisted`, `error_message`).
- `carts` & `cart_items`: Server-persisted customer shopping cart (Phase 2).
- `orders`, `order_items`, `payments`, `commissions`: Checkout, per-vendor item fulfillment statuses, simulated payments, and configurable commission tracking (Phase 2/3).
- `audit_logs`: Administrative moderation and approval trail.

## 3. Permitted Data Pipeline Design

1. **No Anti-Bot Circumvention**: We never bypass Cloudflare, CAPTCHAs, or authentication gates.
2. **Provider Interface (`ProviderAdapter`)**:
   - `fetch_products(location, cursor)` -> paginated raw records + next cursor
   - `normalize(raw_record)` -> canonical product attributes + offer in paise + pack-size normalization
   - `persist(db, normalized_records)` -> upserts canonical products and `product_prices`
3. **Adapters**:
   - `FixtureProviderAdapter`: Reads local JSON fixtures (`sample_offers.json`) and demonstrates BeautifulSoup / Playwright parsing on local permitted HTML (`sample_catalog.html`).
   - `AuthorizedAPIProviderAdapter`: Uses `httpx` with configurable credentials, strict timeouts, `429 Retry-After` and bounded retries.
4. **Resilience**: Single-worker threading lock prevents overlapping refreshes; failed runs preserve previous prices and mark stale records; pack-size matching strictly prevents `500ml` from merging with `1L`.

## 4. Phase-Wise Implementation Plan

- **Phase 1 (Current)**: Repo scaffold, Alembic schema migration, seed script, JWT Auth & RBAC (`customer`, `vendor` pending/approved, `admin`), Price Comparison API & UI, Fixture/Authorized Provider Pipeline, and Phase 1 automated tests.
- **Phase 2**: Marketplace browsing/search, server-side Cart, transactional Checkout with idempotency key, Vendor product/inventory CRUD, Admin vendor approval & category/product moderation.
- **Phase 3**: Transactional inventory locking tests, Vendor fulfillment state machine (`placed -> processing -> shipped -> delivered`), Bonus order splitting, commission calculation & simulated settlement, scheduled ingestion refresh & concurrency tests.
- **Phase 4**: Mobile polish (360px+), comprehensive README & technical explanation guide, deployment setup (Vercel + Python host + Supabase), final regression verification.
