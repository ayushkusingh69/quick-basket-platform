import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Lock,
  Scale,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Zap,
} from "lucide-react";
import { fetchCompareProducts } from "../services/comparisonService";
import { fetchMarketplaceProducts } from "../services/marketplaceService";
import { formatPaise } from "../utils/format";

const QUICK_SEARCHES = ["Amul Milk", "Tata Salt", "Aashirvaad Atta", "Fortune Oil", "Maggi"];

export default function HomePage() {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();

  const [comparePreview, setComparePreview] = useState({ items: [], total: 0 });
  const [marketplacePreview, setMarketplacePreview] = useState({ items: [], total: 0 });
  const [loadingPreview, setLoadingPreview] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      fetchCompareProducts({ page: 1, page_size: 3, sort: "lowest_price_asc" }),
      fetchMarketplaceProducts({ page: 1, page_size: 3, sort: "newest" }),
    ]).then(([cmpRes, mpRes]) => {
      if (!active) return;
      if (cmpRes.status === "fulfilled" && cmpRes.value) {
        setComparePreview(cmpRes.value);
      }
      if (mpRes.status === "fulfilled" && mpRes.value) {
        setMarketplacePreview(mpRes.value);
      }
      setLoadingPreview(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/compare?q=${encodeURIComponent(q)}` : "/compare");
  };

  const spotlightProduct =
    comparePreview.items.find((p) => p.name.toLowerCase().includes("amul milk 500")) ||
    comparePreview.items[0] ||
    null;

  return (
    <div className="space-y-12 pb-4">
      {/* Hero Section with Live Database Preview */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-10">
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left Hero Copy + Search */}
          <div className="lg:col-span-7">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
              <Sparkles className="h-3.5 w-3.5 text-brand-600" />
              <span>Quick-Commerce Price Aggregator &amp; Multi-Vendor Platform</span>
            </div>

            <h1 className="mt-5 text-3xl font-bold tracking-tight text-slate-900 sm:text-[2.75rem] sm:leading-[1.12]">
              Find the{" "}
              <span className="text-brand-600">lowest instant price</span>
              , or buy direct from local vendors.
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-500 sm:text-base">
              Compare identical grocery pack sizes across Blinkit &amp; Zepto using
              permitted, clearly-labelled feeds—or shop our PostgreSQL-backed
              multi-vendor marketplace with atomic inventory and role-based portals.
            </p>

            {/* Primary Search Bar */}
            <form onSubmit={handleSearch} className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search Amul Milk, Tata Salt, Aashirvaad Atta..."
                  aria-label="Search grocery products"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-3 pl-10 pr-4 text-sm text-slate-900 shadow-subtle transition-colors placeholder:text-slate-400 focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-subtle transition-colors hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-600/30"
              >
                Compare Prices
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {/* Quick Search Chips */}
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500">Try:</span>
              {QUICK_SEARCHES.map((term) => (
                <Link
                  key={term}
                  to={`/compare?q=${encodeURIComponent(term)}`}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-brand-600 hover:bg-brand-50 hover:text-brand-700"
                >
                  {term}
                </Link>
              ))}
            </div>

            {/* Secondary CTAs + Live DB Counts */}
            <div className="mt-7 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-5 text-xs text-slate-500">
              <Link
                to="/marketplace"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 shadow-subtle transition-colors hover:border-brand-600 hover:text-brand-600"
              >
                <ShoppingBag className="h-3.5 w-3.5 text-brand-600" />
                Explore Marketplace
              </Link>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Database className="h-3.5 w-3.5 text-brand-600" />
                {loadingPreview ? (
                  "Connecting to PostgreSQL..."
                ) : (
                  <>
                    <strong className="font-semibold text-slate-900">
                      {comparePreview.total}
                    </strong>{" "}
                    comparison items •{" "}
                    <strong className="font-semibold text-slate-900">
                      {marketplacePreview.total}
                    </strong>{" "}
                    marketplace listings
                  </>
                )}
              </span>
            </div>
          </div>

          {/* Right Column: Live Comparison Spotlight Card */}
          <div className="lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-5 shadow-elevated">
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-brand-200 bg-brand-50 text-brand-600">
                    <Scale className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      Live Comparison Snapshot
                    </p>
                    <p className="text-[11px] text-slate-500">Same-pack PostgreSQL match</p>
                  </div>
                </div>
                <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                  Sample Data
                </span>
              </div>

              {loadingPreview ? (
                <div className="space-y-3 py-6">
                  <div className="h-12 animate-pulse rounded-lg bg-slate-200/70" />
                  <div className="h-14 animate-pulse rounded-lg bg-slate-200/70" />
                  <div className="h-14 animate-pulse rounded-lg bg-slate-200/70" />
                </div>
              ) : spotlightProduct ? (
                <div className="mt-4 space-y-3">
                  <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
                    <img
                      src={spotlightProduct.image_url || "/images/milk.svg"}
                      alt={spotlightProduct.name}
                      className="h-12 w-12 rounded-lg border border-slate-100 bg-slate-50 object-contain p-1.5"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="inline-block rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700">
                        {spotlightProduct.pack_size}
                      </span>
                      <h2 className="truncate text-sm font-bold text-slate-900">
                        {spotlightProduct.name}
                      </h2>
                      {spotlightProduct.lowest_price_paise !== null && (
                        <p className="text-xs font-semibold tabular-nums text-brand-600">
                          Best available: {formatPaise(spotlightProduct.lowest_price_paise)} on{" "}
                          {spotlightProduct.lowest_platforms.join(" & ")}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    {spotlightProduct.offers.map((offer) => (
                      <div
                        key={offer.id}
                        className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 transition-colors ${
                          offer.is_lowest_available
                            ? "border-brand-600 bg-brand-50"
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900">
                              {offer.platform}
                            </span>
                            {offer.is_lowest_available && (
                              <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                                Lowest
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500">
                            {offer.eta_minutes ? `${offer.eta_minutes} mins ETA` : "ETA unknown"} •{" "}
                            {offer.location}
                          </p>
                        </div>
                        <div className="text-right tabular-nums">
                          <p className="text-base font-bold text-slate-900">
                            {formatPaise(offer.price_paise)}
                          </p>
                          {offer.discount_percent ? (
                            <p className="text-[10px] font-semibold text-brand-600">
                              {offer.discount_percent}% off
                            </p>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>

                  <Link
                    to={`/compare/${spotlightProduct.id}`}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
                  >
                    Inspect Full Comparison &amp; Timestamps
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ) : (
                <div className="py-8 text-center text-xs text-slate-500">
                  Open Price Comparison to search platform offers.
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Two Core Platform Modules */}
      <section aria-labelledby="modules-heading" className="space-y-5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="modules-heading" className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Two Integrated Commerce Engines
            </h2>
            <p className="text-sm text-slate-500">
              Cleanly separated comparison aggregation and multi-vendor marketplace execution.
            </p>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-subtle transition-all hover:border-slate-300 hover:shadow-card">
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-brand-200 bg-brand-50 text-brand-600">
                <Scale className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900 sm:text-lg">
                Module 1: Quick-Commerce Price Comparison
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                Matches identical pack sizes across platforms (`500ml` never collides with
                `1L`), excludes out-of-stock offers from best deals, handles ties, and
                ingests via permitted JSON/HTML/Playwright/API adapters with bounded retries.
              </p>
              <ul className="mt-4 space-y-2 text-xs text-slate-600">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-brand-600" />
                  Debounced search, platform, availability &amp; ₹ price-range filters
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-brand-600" />
                  Preserves prior prices &amp; flags stale offers if upstream fails
                </li>
              </ul>
            </div>
            <Link
              to="/compare"
              className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700 hover:underline"
            >
              Open Price Comparison <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-subtle transition-all hover:border-slate-300 hover:shadow-card">
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-brand-200 bg-brand-50 text-brand-600">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900 sm:text-lg">
                Module 2: Multi-Vendor Marketplace
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">
                Customers shop across multiple approved vendors in one cart. Checkout
                locks inventory rows transactionally (`FOR UPDATE`), prevents duplicates via
                idempotency keys, splits fulfillment per vendor, and calculates 10% simulated
                commissions.
              </p>
              <ul className="mt-4 space-y-2 text-xs text-slate-600">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-brand-600" />
                  Server-enforced JWT + Argon2 + RBAC ownership checks
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-brand-600" />
                  Vendor approval workflow &amp; strict order fulfillment state machine
                </li>
              </ul>
            </div>
            <Link
              to="/marketplace"
              className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700 hover:underline"
            >
              Browse Marketplace Catalog <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Live Marketplace Highlights (from PostgreSQL) */}
      {marketplacePreview.items.length > 0 && (
        <section aria-labelledby="featured-marketplace-heading" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2
                id="featured-marketplace-heading"
                className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl"
              >
                Fresh From Approved Vendors
              </h2>
              <p className="text-sm text-slate-500">
                Live marketplace listings loaded directly from PostgreSQL.
              </p>
            </div>
            <Link
              to="/marketplace"
              className="text-sm font-semibold text-brand-600 hover:text-brand-700 hover:underline"
            >
              View all →
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {marketplacePreview.items.map((item) => (
              <Link
                key={item.id}
                to={`/marketplace/${item.id}`}
                className="group flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-subtle transition-all hover:border-brand-600/50 hover:shadow-card"
              >
                <img
                  src={item.image_url || "/images/milk.svg"}
                  alt={item.name}
                  className="h-14 w-14 shrink-0 rounded-lg border border-slate-100 bg-slate-50 object-contain p-1.5"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900 transition-colors group-hover:text-brand-600">
                    {item.name}
                  </p>
                  <p className="truncate text-xs text-slate-500">{item.vendor.business_name}</p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="text-sm font-bold tabular-nums text-slate-900">
                      {formatPaise(item.price_paise)}
                    </span>
                    <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700">
                      {item.pack_size}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Role Portals & Evaluator Quick-Start */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-subtle sm:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
              Independent Role Workflows &amp; Technical Architecture
            </h2>
            <p className="text-sm text-slate-500">
              Test Customer, Vendor, and Admin portals independently using 1-click demo login.
            </p>
          </div>
          <Link
            to="/login"
            className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white shadow-subtle transition-colors hover:bg-brand-700"
          >
            <Zap className="h-3.5 w-3.5" /> Open Demo Login
          </Link>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <ShoppingBag className="h-4 w-4 text-brand-600" />
            <h3 className="mt-2.5 text-sm font-semibold text-slate-900">Customer Portal</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Browse approved vendor products, manage server-persisted cart, place idempotent
              orders, and track vendor-split fulfillment.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <Store className="h-4 w-4 text-brand-600" />
            <h3 className="mt-2.5 text-sm font-semibold text-slate-900">Vendor Portal</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Pending sellers are blocked from publishing until Admin approval. Approved
              vendors manage own products, stock, and order statuses.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <ShieldCheck className="h-4 w-4 text-brand-600" />
            <h3 className="mt-2.5 text-sm font-semibold text-slate-900">Admin Console</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Seeded securely. Approve/reject vendors with audit logs, manage categories,
              moderate listings, view all orders, and trigger ingestion.
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-4 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-brand-600" />
            FastAPI + SQLAlchemy 2.0 + Alembic + PostgreSQL
          </span>
          <span>React 18 + Vite + Tailwind CSS</span>
          <span>Integer paise pricing • UTC timestamps • Permitted data sources only</span>
        </div>
      </section>
    </div>
  );
}
