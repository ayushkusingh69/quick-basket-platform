# Product Requirements Document
## AI-Powered Quick-Commerce Aggregator & Multi-Vendor Platform
B-Power Industries | Technical assessment implementation blueprint
Submission deadline: 13 December 2026

## 1. Objective and scope
Build one responsive web application with two distinct modules: external grocery price comparison and an internal multi-vendor marketplace. Demonstrate actual development, persistence, API integration, authorization, AI-assisted engineering and technical understanding. Source: supplied test1 (1).pdf, pages 1–7. The assessment permits initial mock data and prefers React/Next.js, Python FastAPI/Django, PostgreSQL/Supabase and Playwright. The implementation choices below are proposed, not additional employer mandates.

| Assessment | Marks |
|---|---:|
| Price comparison | 35 |
| Multi-vendor marketplace | 30 |
| Backend and database | 15 |
| AI tools and GitHub | 10 |
| Technical explanation | 10 |

MVP: working web app, at least two vendors and five marketplace products, five comparison products, database-backed workflows and reproducible setup. Bonus: vendor-wise order splitting, commission and simulated settlement. Future scope: native mobile apps, real payment gateway, licensed live feeds and optional AI recommendations. Do not claim production readiness or live data without evidence. The source mentions AI-enhanced UX and eventual mobile apps but does not specify mandatory runtime AI or mobile deliverables; prioritize AI-assisted development and responsive web.

## 2. Architecture and technology
React + Vite + Tailwind CSS + React Router; FastAPI + Pydantic + SQLAlchemy + Alembic; Supabase-hosted PostgreSQL; JWT authentication with hashed passwords; pytest and frontend tests; GitHub. Suggested deployment: Vercel frontend, compatible Python hosting for backend, Supabase database. Verify hosting limits before deployment.

Flow: Browser → FastAPI REST API → PostgreSQL. Separate Python ingestion job → permitted provider adapters → normalization and matching → product price records → comparison API. Never expose database credentials or service keys to browser. External comparison listings are not purchasable through the internal marketplace unless an authorized vendor separately lists them.

## 3. Roles and navigation
Guest: home, compare, marketplace, product details, login/register. Customer: cart, checkout, own orders, profile. Vendor: registration, approval status, dashboard, own products, inventory, own order items and fulfillment. Admin: dashboard, vendor approvals, products, categories, all orders. Public registration may create customer or pending vendor only; admin is seeded securely. Pending/rejected vendors cannot publish or fulfill. Enforce roles and ownership on server, not just routes.

UI: clean grocery storefront, neutral background, green accent, accessible contrast, mobile navigation, clear cards, responsive tables, keyboard-friendly forms. All pages need loading, empty, error and success states. No fake metrics; use API data. Clearly distinguish comparison and marketplace navigation.

## 4. Task 1 — Price comparison (35 marks)
FR-C01 Search by product name, brand and normalized text; debounce input, paginate results. FR-C02 Show image, canonical name, pack size, platform, price, discount where known, availability and last-updated timestamp. FR-C03 Highlight lowest available comparable price; ties show both; exclude unavailable/unknown prices. FR-C04 Filter by platform, availability and price range; sort ascending/descending by lowest available price. FR-C05 Display delivery ETA and location when supplied; unknown values remain unknown. Compare same pack size and location; do not claim lowest delivered total if fees are unknown. FR-C06 Clearly mark sample versus authorized live data and stale records; source link where available.

Assessment sample data (not live prices):
| Product | Blinkit INR | Zepto INR |
|---|---:|---:|
| Amul Milk 500ml | 34 | 32 |
| Tata Salt 1kg | 28 | 26 |
| Aashirvaad Atta 5kg | 265 | 259 |
| Fortune Oil 1L | 145 | 149 |
| Maggi 70g | 14 | 15 |

Seed these via database script. Use licensed or placeholder images; label demo availability, discounts and timestamps. Optional third platform only with permitted or clearly labelled sample data.

### Data pipeline
Define provider interface fetch_products(location, cursor), normalize(record), persist(records). Implement fixture adapter and authorized API adapter configurable by credentials. Demonstrate Python requests/httpx, JSON parsing, pagination, BeautifulSoup on permitted HTML or local fixture, and Playwright on permitted pages or local demo. Do not bypass CAPTCHA, authentication, Cloudflare or access restrictions; stop on access denial and document the limitation. Honor terms, rate limits and retry-after; bounded retries for transient failures, timeouts, structured logs. Schedule configurable refresh (e.g. every 30 minutes in demo); use a single worker/lock to avoid overlapping jobs. Preserve last successful values on failures, flag stale data. Match by brand, normalized name, variant and pack quantity/unit; ambiguous matches require manual review. Store source, location, observed time and ingestion status. No invented live prices.

Acceptance: searching Amul Milk returns both sample offers, Zepto 32 highlighted if available; unavailable lower price is excluded; filter/sort works; refresh updates database timestamps only on successful ingestion; errors preserve prior records; 500ml never matches 1L.

## 5. Task 2 — Marketplace (30 marks)
### Customer
FR-M01 Browse approved active products, category/search filters, details, vendor and stock. FR-M02 Add to cart, change quantity, remove item; validate stock and positive quantities. FR-M03 Checkout with address, order summary and simulated payment/COD; no real card details. Server recalculates totals from current prices and checks inventory transactionally. FR-M04 Show own order history and detail/status. Display clear confirmation and prevent duplicate checkout via idempotency key.
### Vendor
FR-V01 Register with business name and contact; pending approval. FR-V02 Approved vendor creates, edits and archives own products; validates category, price, image and stock. FR-V03 Manage inventory and view only own order items. FR-V04 Update fulfillment status using allowed transitions: placed → processing → shipped → delivered; cancellation only under defined policy before shipment. No access to other vendors' records.
### Administrator
FR-A01 List vendors, approve/reject with reason. FR-A02 Manage categories and products, archive rather than delete referenced products. FR-A03 View all orders and vendor fulfillment. FR-A04 Dashboard counts derived from database. Record approval and moderation actions.
### Bonus
Split order items by vendor into fulfillment groups; compute commission using a configurable demo rate (e.g. 10%) on item subtotal; store rate and amount at checkout. Simulate settlement after delivery, never transfer real money. Clearly mark bonus features and simulated payments.

Acceptance: two approved vendors and five products seeded; new vendor remains pending until approved; customer purchases products from both vendors; stock decreases atomically; each vendor sees only own items; admin sees full order; customer sees updated status. Reject insufficient stock and unauthorized requests.

## 6. Task 3 — Database design (15 marks)
Use UUID primary keys, UTC timestamps, foreign keys, indexes and migrations. Money stored as integer paise; quantities nonnegative integers. Proposed schema:
| Entity | Key fields and relationships |
|---|---|
| users | id, email unique, password_hash, role, active |
| vendors | id, user_id unique FK, business_name, status, rejection_reason |
| categories | id, name unique, slug unique |
| products | id, vendor_id nullable FK, category_id FK, name, brand, pack_size, image_url, price_paise, active; type canonical or marketplace |
| inventory | product_id unique FK, quantity, updated_at |
| orders | id, customer_id FK, address snapshot, total_paise, status, idempotency_key |
| order_items | id, order_id FK, product_id FK, vendor_id FK, quantity, unit_price_paise, name snapshot, fulfillment_status |
| payments | id, order_id FK, method, amount_paise, status, reference |
| commissions | id, order_item_id unique FK, rate_bps, amount_paise, settlement_status |
| platforms | id, name unique, source_url, enabled |
| product_prices | id, canonical_product_id FK, platform_id FK, location, external_id, price_paise, mrp_paise nullable, availability, eta_minutes nullable, observed_at, source_type |

Add cart/cart_items if server-persisted cart is implemented; optional ingestion_runs and audit_logs. Unique current offer per canonical product/platform/location; index search, vendor, customer and order status. Store price snapshots on order items. Transactional checkout locks inventory rows or uses conditional updates, rolls back on failure. Do not trust client totals. Restrict deletion of referenced records.

## 7. REST API contract
Base /api/v1; JSON; bearer token for protected endpoints. Standard errors: {error:{code,message,details}}. Return 201 for creation, 400/422 invalid input, 401 unauthenticated, 403 forbidden, 404 missing, 409 conflict. Paginated list: {items,total,page,page_size}.
| Method and route | Access / behavior |
|---|---|
| POST /auth/register | public; customer or pending vendor |
| POST /auth/login | public; token |
| GET /auth/me | authenticated profile |
| GET /compare/products | public; q, location, platform, sort, price filters |
| GET /compare/products/{id} | public; normalized offers |
| GET /platforms | public |
| POST /admin/ingestion/refresh | admin; trigger permitted refresh |
| GET /products, /products/{id} | public; active approved listings |
| GET /categories | public |
| GET /cart | customer |
| POST /cart/items | customer; product_id, quantity |
| PATCH /cart/items/{id} | customer; quantity |
| DELETE /cart/items/{id} | customer |
| POST /orders | customer; address, method, idempotency key |
| GET /orders, /orders/{id} | customer; own only |
| GET /vendor/me | vendor; approval status |
| GET/POST /vendor/products | approved vendor; own products |
| PATCH/DELETE /vendor/products/{id} | approved vendor; own only |
| PATCH /vendor/products/{id}/inventory | approved vendor; quantity |
| GET /vendor/orders | approved vendor; own items |
| PATCH /vendor/order-items/{id}/status | approved vendor; allowed transition |
| GET /admin/vendors | admin |
| PATCH /admin/vendors/{id}/status | admin; approve/reject |
| GET /admin/products, /admin/orders | admin |
| PATCH /admin/products/{id} | admin; moderation |
| POST/PATCH/DELETE /admin/categories[/{id}] | admin; category management |
| GET /health | public; minimal health status |

Generate OpenAPI docs automatically. Example comparison response: {name:'Amul Milk 500ml',offers:[{platform:'Zepto',price_paise:3200,availability:'in_stock',source_type:'sample',observed_at:'...'}],lowest_price_paise:3200}. Checkout body: {address:{...},payment_method:'demo',idempotency_key:'...'}; server reads cart and calculates total. Never accept arbitrary role, vendor ownership or price totals from clients.

## 8. Security and quality
Hash passwords with Argon2 or bcrypt; short-lived signed JWT, validate expiry and role, no secrets in source. Use HTTPS, restricted CORS, parameterized queries, Pydantic validation, auth rate limiting, safe image URL handling and redacted logs. Avoid exposing customer addresses to unrelated vendors. Use environment variables DATABASE_URL, JWT_SECRET, CORS_ORIGINS, VITE_API_BASE_URL and optional authorized provider keys; commit .env.example only. Add .gitignore. Demo accounts use non-production credentials; never publish actual customer data. Responsive layout, keyboard navigation, labels, reasonable pagination and clear errors.

## 9. Implementation phases and gates
Phase 1 (9 Dec): scaffold frontend/backend, migrations, seed, auth and role guards; implement comparison API, UI and fixture ingestion. Gate: comparison sample tests pass, data persisted, role checks work.
Phase 2 (10 Dec): customer catalog/cart/checkout, vendor registration and CRUD, admin approval and category management. Gate: two vendors/five products and complete order flow.
Phase 3 (11 Dec): inventory transactions, order statuses, ingestion refresh, optional split/commission, integration tests. Gate: ownership, duplicate checkout, stock and failure cases pass.
Phase 4 (12 Dec): responsive UI, documentation, deployment, demo video if useful, bug fixes. Gate: fresh setup reproducible and deployed smoke tests pass.
Phase 5 (13 Dec): verify form requirements and submit before deadline; exact cutoff time not specified. Do not wait until evening. If time runs short, drop bonus and runtime AI before core features.

## 10. Testing checklist
| Test | Expected result |
|---|---|
| Search/filter/sort | correct matching and price order |
| Unavailable lowest offer | excluded from best deal |
| Provider timeout/429 | bounded retry, stale flag, no fabricated update |
| Invalid login/token | 401; no protected data |
| Customer calls admin API | 403 |
| Pending vendor publishes | 403 |
| Vendor edits another product | 403 or 404 |
| Invalid price/quantity | validation error |
| Two concurrent stock purchases | no negative inventory |
| Repeated checkout key | same order, no double deduction |
| Vendor updates status | only own items, valid transitions |
| Admin approval | vendor becomes eligible to publish |
| Mobile layout | usable at 360px and desktop |
| Fresh clone | documented setup, migrations and seed succeed |

## 11. AI tools, GitHub and technical explanation (20 marks)
Repository structure: frontend/src/{pages,components,services,context,routes}; backend/app/{api,models,schemas,services,core,providers}; backend/alembic; backend/tests; docs; README.md; .env.example. Use meaningful commits per phase; no fabricated history. Keep docs/ai-development-log.md with actual prompts, changes, debugging decisions and test results. README: overview, architecture, setup, environment variables, migrations, seed, test commands, demo credentials, deployment, data-source limitations and screenshots. Prepare to explain schema, role checks, API flow, price matching, ingestion errors, checkout concurrency and AI-generated code modifications. Task 5 has 10 marks but no separate detailed rubric in the source.

## 12. Master instruction for AI coding agent
Read this PRD and original assessment before editing. Inspect the repository and propose a phase plan. Use the selected stack; implement phase 1 first, then run migrations and tests. Do not generate only static UI. All core business data must come from APIs and PostgreSQL; seed demo data explicitly. Enforce authorization and ownership on backend. Use only permitted provider data or clearly labelled fixtures; do not circumvent access controls. Implement one vertical slice at a time, run tests, report actual failures, list changed files and provide a concise explanation. Never claim a feature is working without verification. Do not add secrets to commits. Stop after each phase with acceptance results and remaining work. Prioritize required features over bonuses. Ask before changing stack or introducing paid services.

## 13. Final submission checklist
Working frontend and backend; accessible demo URL if deployed; GitHub repository and README; schema/migrations and seed script; test results; clear sample/live data disclosure; role demo credentials; explanation of permitted integration approach; optional short demo video. Verify Google Form fields before submitting: the email gives a form link but does not specify all required submission artifacts. Do not share production secrets. Confirm salary, work mode and recruitment authenticity separately.

Source: B-Power technical assessment, test1 (1).pdf, pp. 1–7; recruitment email screenshot, deadline 13/12/2026. Implementation details, schedule, API routes, schema fields and acceptance criteria are proposed engineering decisions.
