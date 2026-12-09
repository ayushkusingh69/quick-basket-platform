import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Info, MapPin, Scale, Search, SlidersHorizontal } from "lucide-react";
import CompareProductCard from "../components/CompareProductCard";
import { EmptyState, ErrorState, LoadingState } from "../components/StatusState";
import { fetchCompareProducts, fetchPlatforms } from "../services/comparisonService";

export default function ComparePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(searchParams.get("q") || "");
  const [debouncedQ, setDebouncedQ] = useState(searchParams.get("q") || "");
  const [platform, setPlatform] = useState("");
  const [availability, setAvailability] = useState("");
  const [minPriceInr, setMinPriceInr] = useState("");
  const [maxPriceInr, setMaxPriceInr] = useState("");
  const [sort, setSort] = useState("lowest_price_asc");
  const [location, setLocation] = useState("Bengaluru-560001");
  const [page, setPage] = useState(1);
  const pageSize = 6;

  const [platforms, setPlatforms] = useState([]);
  const [data, setData] = useState({ items: [], total: 0, page: 1, page_size: pageSize });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setPage(1);
      if (searchInput.trim()) {
        setSearchParams({ q: searchInput.trim() }, { replace: true });
      } else {
        setSearchParams({}, { replace: true });
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, setSearchParams]);

  useEffect(() => {
    fetchPlatforms()
      .then(setPlatforms)
      .catch(() => setPlatforms([]));
  }, []);

  const loadComparison = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const minPaise = minPriceInr !== "" ? Math.round(Number(minPriceInr) * 100) : undefined;
      const maxPaise = maxPriceInr !== "" ? Math.round(Number(maxPriceInr) * 100) : undefined;

      const res = await fetchCompareProducts({
        q: debouncedQ,
        location,
        platform,
        availability,
        min_price_paise: Number.isFinite(minPaise) ? minPaise : undefined,
        max_price_paise: Number.isFinite(maxPaise) ? maxPaise : undefined,
        sort,
        page,
        page_size: pageSize,
      });
      setData(res);
    } catch (err) {
      setError(err.message || "Failed to load price comparison data.");
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, location, platform, availability, minPriceInr, maxPriceInr, sort, page]);

  useEffect(() => {
    loadComparison();
  }, [loadComparison]);

  const totalPages = Math.max(1, Math.ceil(data.total / pageSize));

  const resetFilters = () => {
    setSearchInput("");
    setDebouncedQ("");
    setPlatform("");
    setAvailability("");
    setMinPriceInr("");
    setMaxPriceInr("");
    setSort("lowest_price_asc");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-subtle sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
            <Scale className="h-3.5 w-3.5 text-brand-600" /> Live Cross-Platform Comparison
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Quick-Commerce Price Comparison
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
            <MapPin className="h-4 w-4 text-brand-600" />
            Comparing same-pack grocery prices for{" "}
            <span className="font-semibold text-slate-900">{location}</span>
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-right">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Matched SKUs
          </p>
          <p className="text-xl font-bold tabular-nums text-brand-600">{data.total}</p>
        </div>
      </div>

      {/* Clear Sample Data Disclosure */}
      <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-xs text-slate-600 shadow-subtle sm:text-sm">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
        <div>
          <span className="font-semibold text-slate-900">Sample &amp; Permitted Feed Notice:</span>{" "}
          Items badged <span className="font-semibold text-slate-900">Sample Data</span> use seeded
          assessment fixture prices (not live Blinkit/Zepto prices). Delivery fees are not assumed
          unless explicitly supplied.
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <section
        aria-label="Search and filter comparison products"
        className="rounded-xl border border-slate-200 bg-white p-4 shadow-subtle sm:p-5"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative sm:col-span-2">
            <label htmlFor="compare-search" className="sr-only">
              Search product name or brand
            </label>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="compare-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name or brand (e.g. Amul Milk)..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-3 text-sm text-slate-900 transition-colors focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
          </div>

          <select
            id="filter-platform"
            aria-label="Filter by platform"
            value={platform}
            onChange={(e) => {
              setPlatform(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
          >
            <option value="">All Platforms</option>
            {platforms.map((p) => (
              <option key={p.id} value={p.slug}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            id="filter-availability"
            aria-label="Filter by availability"
            value={availability}
            onChange={(e) => {
              setAvailability(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
          >
            <option value="">All Availability</option>
            <option value="in_stock">In Stock Only</option>
            <option value="out_of_stock">Out of Stock</option>
          </select>

          <select
            id="filter-sort"
            aria-label="Sort products"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
          >
            <option value="lowest_price_asc">Lowest Price: Low to High</option>
            <option value="lowest_price_desc">Lowest Price: High to Low</option>
            <option value="name_asc">Name: A to Z</option>
          </select>

          <select
            id="filter-location"
            aria-label="Location"
            value={location}
            onChange={(e) => {
              setLocation(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
          >
            <option value="Bengaluru-560001">Bengaluru (560001)</option>
            <option value="Mumbai-400001">Mumbai (400001)</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-medium text-slate-600">Price range (₹):</span>
            <input
              type="number"
              min="0"
              placeholder="Min ₹"
              aria-label="Minimum price in rupees"
              value={minPriceInr}
              onChange={(e) => {
                setMinPriceInr(e.target.value);
                setPage(1);
              }}
              className="w-24 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
            <span>to</span>
            <input
              type="number"
              min="0"
              placeholder="Max ₹"
              aria-label="Maximum price in rupees"
              value={maxPriceInr}
              onChange={(e) => {
                setMaxPriceInr(e.target.value);
                setPage(1);
              }}
              className="w-24 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-brand-600"
          >
            Reset filters
          </button>
        </div>
      </section>

      {loading ? (
        <LoadingState message="Fetching platform price offers..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadComparison} />
      ) : data.items.length === 0 ? (
        <EmptyState
          title="No matching comparison offers"
          description="No products matched your current search or price filters."
          action={
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
            >
              Clear filters
            </button>
          }
        />
      ) : (
        <>
          <div className="grid gap-5 md:grid-cols-2">
            {data.items.map((product) => (
              <CompareProductCard key={product.id} product={product} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm shadow-subtle">
              <span className="text-xs text-slate-500 sm:text-sm">
                Page <span className="font-semibold tabular-nums text-slate-900">{page}</span> of{" "}
                <span className="font-semibold tabular-nums text-slate-900">{totalPages}</span>
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
