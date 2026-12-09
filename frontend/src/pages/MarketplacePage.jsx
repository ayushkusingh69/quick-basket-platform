import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, ShoppingBag, ShoppingCart, Store } from "lucide-react";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessBanner,
} from "../components/StatusState";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { fetchCategories, fetchMarketplaceProducts } from "../services/marketplaceService";
import { formatPaise } from "../utils/format";

export default function MarketplacePage() {
  const { user } = useAuth();
  const { addItem } = useCart();
  const navigate = useNavigate();

  const [searchInput, setSearchInput] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("newest");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 9;

  const [categories, setCategories] = useState([]);
  const [data, setData] = useState({ items: [], total: 0, page: 1, page_size: pageSize });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState("");
  const [addingId, setAddingId] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    fetchCategories().then(setCategories).catch(() => setCategories([]));
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchMarketplaceProducts({
        q: debouncedQ,
        category,
        sort,
        in_stock: inStockOnly,
        page,
        page_size: pageSize,
      });
      setData(res);
    } catch (err) {
      setError(err.message || "Failed to load marketplace products.");
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, category, sort, inStockOnly, page]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleAddToCart = async (product) => {
    if (!user) {
      navigate("/login", { state: { from: { pathname: "/marketplace" } } });
      return;
    }
    if (user.role !== "customer") {
      setError("Only customer accounts can add marketplace items to a cart.");
      return;
    }
    setAddingId(product.id);
    setError(null);
    setFeedback("");
    try {
      await addItem(product.id, 1);
      setFeedback(`Added "${product.name}" to your cart.`);
    } catch (err) {
      setError(err.message || "Could not add item to cart.");
    } finally {
      setAddingId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(data.total / pageSize));

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-subtle sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
            <ShoppingBag className="h-3.5 w-3.5 text-brand-600" /> Direct Multi-Vendor Storefront
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Multi-Vendor Grocery Marketplace
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Shop fresh staples from approved independent local vendors with atomic stock.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-right">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Active Listings
          </p>
          <p className="text-xl font-bold tabular-nums text-brand-600">{data.total}</p>
        </div>
      </div>

      <SuccessBanner message={feedback} />

      {/* Category Quick-Pills */}
      {categories.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setCategory("");
              setPage(1);
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              category === ""
                ? "bg-brand-600 text-white shadow-subtle"
                : "border border-slate-200 bg-white text-slate-600 hover:border-brand-600 hover:text-brand-600"
            }`}
          >
            All Categories
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setCategory(c.slug);
                setPage(1);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                category === c.slug
                  ? "bg-brand-600 text-white shadow-subtle"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-brand-600 hover:text-brand-600"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      )}

      {/* Search & Controls */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-subtle">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative lg:col-span-2">
            <label htmlFor="mp-search" className="sr-only">
              Search marketplace
            </label>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="mp-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search products, brands, or vendors..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-3 text-sm text-slate-900 transition-colors focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
          </div>

          <select
            aria-label="Sort products"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
          >
            <option value="newest">Newest Arrivals</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="name_asc">Name: A to Z</option>
          </select>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => {
                setInStockOnly(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-600"
            />
            In stock only
          </label>
        </div>
      </section>

      {loading ? (
        <LoadingState message="Loading marketplace catalog..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadProducts} />
      ) : data.items.length === 0 ? (
        <EmptyState
          title="No marketplace products found"
          description="Try clearing your search or category filter."
        />
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((p) => {
              const outOfStock = p.stock_quantity <= 0;
              return (
                <article
                  key={p.id}
                  className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-subtle transition-all hover:border-slate-300 hover:shadow-card"
                >
                  <div>
                    <div className="flex items-start gap-4">
                      <img
                        src={p.image_url || "/images/milk.svg"}
                        alt={p.name}
                        className="h-[4.5rem] w-[4.5rem] shrink-0 rounded-xl border border-slate-200 bg-slate-50 object-contain p-2"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {p.category && (
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                              {p.category.name}
                            </span>
                          )}
                          <span className="rounded-md bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700">
                            {p.pack_size}
                          </span>
                        </div>
                        <h2 className="mt-1.5 text-base font-bold text-slate-900">
                          <Link
                            to={`/marketplace/${p.id}`}
                            className="transition-colors group-hover:text-brand-600"
                          >
                            {p.name}
                          </Link>
                        </h2>
                        <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                          <Store className="h-3.5 w-3.5 text-brand-600" />
                          {p.vendor.business_name}
                        </p>
                      </div>
                    </div>

                    {p.description && (
                      <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-500">
                        {p.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5">
                    <div className="tabular-nums">
                      <p className="text-lg font-bold text-slate-900">
                        {formatPaise(p.price_paise)}
                      </p>
                      <p
                        className={`text-[11px] font-semibold ${
                          outOfStock ? "text-red-600" : "text-brand-600"
                        }`}
                      >
                        {outOfStock ? "Out of stock" : `${p.stock_quantity} in stock`}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={outOfStock || addingId === p.id}
                      onClick={() => handleAddToCart(p)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white shadow-subtle transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
                    >
                      <ShoppingCart className="h-3.5 w-3.5" />
                      {addingId === p.id ? "Adding..." : "Add to Cart"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm shadow-subtle">
              <span className="text-xs text-slate-500">
                Page <span className="font-semibold tabular-nums text-slate-900">{page}</span> of{" "}
                <span className="font-semibold tabular-nums text-slate-900">{totalPages}</span>
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((x) => Math.max(1, x - 1))}
                  className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((x) => Math.min(totalPages, x + 1))}
                  className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-40"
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
