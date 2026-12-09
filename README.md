# QuickBasket — AI-Powered Quick-Commerce Aggregator & Multi-Vendor Platform

Full-stack web application built for the B-Power Industries Technical Assessment (`BPower_PRD.md` / `test1 (1).pdf`), featuring two distinct modules:
1. **Quick-Commerce Price Comparison** (Blinkit, Zepto, and permitted/labelled adapters)
2. **Internal Multi-Vendor Marketplace** (Customer, Vendor, Admin workflows — Phase 2)

## Technology Stack

- **Frontend:** React 18, Vite, Tailwind CSS, React Router v6, Vitest
- **Backend:** Python FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic
- **Database:** PostgreSQL (Supabase-compatible)
- **Auth & Security:** JWT (`HS256`), Argon2 password hashing, server-side RBAC & ownership enforcement, auth rate limiting
- **Data Pipeline:** `ProviderAdapter` interface (`FixtureProviderAdapter` for JSON pagination, BeautifulSoup HTML, and Playwright local DOM; `AuthorizedAPIProviderAdapter` for credentialed feeds with `429 Retry-After` and bounded retries)

## Repository Structure

```text
Quick-Commerce-Platform/
├── backend/
│   ├── alembic/                 # PostgreSQL schema migrations
│   ├── app/
│   │   ├── api/v1/              # FastAPI REST endpoints (/api/v1)
│   │   ├── core/                # Config, DB, Argon2/JWT security, RBAC, error envelope
│   │   ├── models/              # SQLAlchemy 2.0 ORM models
│   │   ├── providers/           # Permitted provider adapters, pack matcher, local fixtures
│   │   ├── schemas/             # Pydantic request/response contracts
│   │   ├── services/            # Business logic (auth, comparison, ingestion)
│   │   └── seed.py              # Idempotent CLI database seed
│   ├── tests/                   # Pytest integration tests (PostgreSQL)
│   └── requirements.txt
├── frontend/
│   ├── public/images/           # Local SVG product illustrations
│   └── src/
│       ├── components/          # Layout, Navbar, CompareProductCard, StatusState
│       ├── context/             # AuthContext
│       ├── pages/               # Home, Compare, Detail, Login, Register, AdminIngestion
│       ├── routes/              # ProtectedRoute RBAC guard
│       ├── services/            # Typed fetch wrappers for /api/v1
│       └── test/                # Vitest + React Testing Library tests
├── docs/
│   ├── ai-development-log.md
│   └── architecture.md
├── .env.example
└── .gitignore
```

## Setup & Running Locally

### 1. Environment Variables
Copy `.env.example` to `.env` and configure your Supabase/PostgreSQL `DATABASE_URL`, `TEST_DATABASE_URL`, and `JWT_SECRET`.

### 2. Backend Setup (Python 3.11+)
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate      # Windows
pip install -r requirements.txt

# Run PostgreSQL migrations
alembic upgrade head

# Seed demo accounts and clearly labelled sample comparison data
python -m app.seed

# Start FastAPI server
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend Setup (Node 20+)
```bash
cd frontend
npm install
npm run dev
```

### 4. Running Tests
```bash
# Backend tests (requires PostgreSQL TEST_DATABASE_URL)
cd backend
pytest -v

# Frontend build & unit tests
cd frontend
npm test
npm run build
```

## Demo Credentials (Non-Production)

| Role | Email | Password | Notes |
|---|---|---|---|
| Admin | `admin@quickbasket.in` | `AdminDemoPassword123!` | Seeded only; can trigger ingestion |
| Customer | `customer@quickbasket.in` | `CustomerDemoPassword123!` | Public registration role |
| Approved Vendor | `vendor1@quickbasket.in` | `VendorDemoPassword123!` | Pre-approved vendor |
| Approved Vendor 2 | `vendor2@quickbasket.in` | `VendorDemoPassword123!` | Pre-approved vendor |
| Pending Vendor | `pending_vendor@quickbasket.in` | `VendorDemoPassword123!` | Blocked from publishing |

## Permitted Data & Sample Disclosure

- All default comparison offers (`Amul Milk 500ml`, `Tata Salt 1kg`, `Aashirvaad Atta 5kg`, `Fortune Oil 1L`, `Maggi 70g`, etc.) are clearly labelled **`Sample Data`** (`source_type = "sample"`), representing seeded assessment prices—**not** live Blinkit/Zepto prices.
- No CAPTCHA, Cloudflare, or anti-bot protections are bypassed. `AuthorizedAPIProviderAdapter` stops immediately on HTTP 401/403 and logs the access limitation, while preserving prior records and marking stale offers on upstream failures.
