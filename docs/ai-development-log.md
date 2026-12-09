# AI Development Log

This log documents actual development prompts, architectural decisions, debugging findings, and verification results across phases.

## Phase 1 — Scaffold, Auth/RBAC, Database Schema, Comparison Module & Ingestion Pipeline (2026-12-09)

### Requirements Analysis & Decisions
- Reviewed `BPower_PRD.md` and `test1 (1).pdf` (pages 1–7).
- Selected stack: React + Vite + Tailwind CSS + React Router (frontend), Python FastAPI + Pydantic + SQLAlchemy 2.0 + Alembic (backend), PostgreSQL / Supabase (database), JWT + Argon2 + RBAC (auth).
- Designed full normalized schema upfront in `0001_initial_schema.py` (UUID PKs, integer paise, UTC timestamps, nonnegative constraints) so Phase 2 marketplace workflows build directly on stable foreign keys without destructive migrations.
- Enforced permitted-only data extraction: `FixtureProviderAdapter` handles local JSON pagination, BeautifulSoup HTML parsing, and Playwright DOM extraction on local permitted fixtures; `AuthorizedAPIProviderAdapter` handles credentialed APIs with bounded retries, `429 Retry-After`, timeouts, single-worker lock, and stale-record flagging on failure.
- Strictly separated `normalized_name` + canonical pack size (`500ml` vs `1L`) during matching so distinct pack sizes never collide.

### Environment & Verification Results
- **Frontend**: `npm --prefix frontend install` succeeded; `npm --prefix frontend test` passed (`3/3` Vitest + React Testing Library tests across `ComparePage.test.jsx` and `MarketplacePage.test.jsx`); `npm --prefix frontend run build` succeeded with zero build warnings.
- **Backend Environment**: Python `3.14.6` virtual environment created at `backend/.venv` with all dependencies installed cleanly. FastAPI OpenAPI schema verified (`31` endpoints across Auth, Price Comparison, Ingestion, Marketplace, Cart/Orders, Vendor, and Admin).
- **Database & Pytest Verification (2026-12-09)**: Initialized a dedicated local PostgreSQL 18 cluster (`localhost:5433`, databases `quick_commerce` and `quick_commerce_test`), configured `.env` (gitignored), ran `alembic upgrade head` (`0001_initial_schema`), seeded demo users/vendors/categories/marketplace products/comparison fixtures (`python -m app.seed`), and passed **`18/18` PostgreSQL integration tests** via `pytest -v` (including concurrent checkout row locking, idempotency, RBAC ownership, comparison matching, and retry/stale preservation).

## Phase 2 & 3 — Multi-Vendor Marketplace, Transactional Checkout, Vendor & Admin Portals (2026-12-09)

### Implemented Modules
- **Customer Marketplace & Cart/Checkout**: Public catalog filtering/sorting ([marketplace.py](backend/app/api/v1/marketplace.py)), server-persisted cart, transactional checkout using `SELECT ... FOR UPDATE` row locking and idempotency keys, vendor-wise order splitting, configurable commission calculation (`1000` bps = 10%), and simulated payment records.
- **Vendor Portal**: Pending/approved/rejected status view, approved-only product & inventory CRUD with strict ownership checks, incoming vendor-scoped order items, allowed fulfillment state transitions (`placed -> processing -> shipped -> delivered` + cancellation policy), and simulated commission settlement on delivery.
- **Admin Portal**: Real DB dashboard metrics, vendor approval/rejection with audit logs, category CRUD (deletion blocked when referenced), product moderation, all-orders view, and price ingestion control.
- **Bug Fix From Live Testing**: Replaced `.local` demo emails with `@quickbasket.in` (Pydantic `EmailStr` rejects reserved `.local` TLD), added `SQLAlchemyError` 503 handler preserving CORS headers, and fixed `CartContext.jsx` to call `deleteCartItem`.
