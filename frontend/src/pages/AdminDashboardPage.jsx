import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, RefreshCw, ShieldCheck, X } from "lucide-react";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessBanner,
} from "../components/StatusState";
import {
  createAdminCategory,
  deleteAdminCategory,
  fetchAdminCategories,
  fetchAdminDashboard,
  fetchAdminOrders,
  fetchAdminProducts,
  fetchAdminVendors,
  moderateAdminProduct,
  updateAdminVendorStatus,
} from "../services/adminService";
import { formatPaise, formatTimestamp } from "../utils/format";

export default function AdminDashboardPage() {
  const [tab, setTab] = useState("vendors");
  const [dashboard, setDashboard] = useState(null);
  const [vendors, setVendors] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState("");

  const [newCatName, setNewCatName] = useState("");
  const [newCatDesc, setNewCatDesc] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dash, vends, cats, prods, ords] = await Promise.all([
        fetchAdminDashboard(),
        fetchAdminVendors(),
        fetchAdminCategories(),
        fetchAdminProducts(),
        fetchAdminOrders(),
      ]);
      setDashboard(dash);
      setVendors(vends);
      setCategories(cats);
      setProducts(prods);
      setOrders(ords);
    } catch (err) {
      setError(err.message || "Failed to load admin console.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleVendorAction = async (vendorId, status) => {
    setError(null);
    setSuccess("");
    let reason = null;
    if (status === "rejected") {
      reason = window.prompt("Enter rejection reason for this vendor:");
      if (!reason || !reason.trim()) return;
    }
    try {
      await updateAdminVendorStatus(vendorId, status, reason);
      setSuccess(`Vendor marked as ${status}.`);
      await loadAll();
    } catch (err) {
      setError(err.message || "Failed to update vendor status.");
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess("");
    try {
      await createAdminCategory({ name: newCatName, description: newCatDesc || null });
      setNewCatName("");
      setNewCatDesc("");
      setSuccess("Category created.");
      await loadAll();
    } catch (err) {
      setError(err.message || "Could not create category.");
    }
  };

  const handleDeleteCategory = async (catId) => {
    setError(null);
    setSuccess("");
    try {
      await deleteAdminCategory(catId);
      setSuccess("Category deleted.");
      await loadAll();
    } catch (err) {
      setError(err.message || "Could not delete category.");
    }
  };

  const handleToggleProduct = async (product) => {
    setError(null);
    try {
      await moderateAdminProduct(product.id, { active: !product.active });
      setSuccess(`Updated "${product.name}" status.`);
      await loadAll();
    } catch (err) {
      setError(err.message || "Could not moderate product.");
    }
  };

  if (loading) return <LoadingState message="Loading admin console..." />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-subtle">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
            <ShieldCheck className="h-3.5 w-3.5 text-brand-600" /> Administrator Console
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Platform Governance &amp; Metrics
          </h1>
          <p className="text-sm text-slate-500">
            Live metrics derived directly from PostgreSQL. Manage vendors, categories, products,
            and orders.
          </p>
        </div>
        <Link
          to="/admin/ingestion"
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-subtle transition-colors hover:bg-slate-800"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Price Ingestion Control
        </Link>
      </div>

      <SuccessBanner message={success} />
      {error && <ErrorState message={error} onRetry={loadAll} />}

      {dashboard && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-subtle">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Pending Vendors
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-amber-600">
              {dashboard.vendors_pending}
            </p>
            <p className="mt-1 text-xs tabular-nums text-slate-500">
              {dashboard.vendors_approved} approved
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-subtle">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Active Listings
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
              {dashboard.marketplace_products_active}
            </p>
            <p className="mt-1 text-xs tabular-nums text-slate-500">
              {dashboard.canonical_products} comparison SKUs
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-subtle">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Total Orders
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
              {dashboard.total_orders}
            </p>
            <p className="mt-1 text-xs tabular-nums text-slate-500">
              {dashboard.total_customers} customers
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-subtle">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Gross Order Value
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-brand-600">
              {formatPaise(dashboard.gross_order_value_paise)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-subtle">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Commission (10%)
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
              {formatPaise(dashboard.total_commission_paise)}
            </p>
          </div>
        </section>
      )}

      {/* Segmented Tab Control */}
      <div className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-subtle">
        {[
          ["vendors", `Vendors (${vendors.length})`],
          ["categories", `Categories (${categories.length})`],
          ["products", `Products (${products.length})`],
          ["orders", `All Orders (${orders.length})`],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors ${
              tab === key
                ? "bg-brand-600 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "vendors" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-subtle">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Business</th>
                  <th className="px-5 py-3">Owner</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vendors.map((v) => (
                  <tr key={v.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-5 py-3.5 font-semibold text-slate-900">{v.business_name}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {v.owner_name} ({v.owner_email})
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                          v.status === "approved"
                            ? "border-brand-200 bg-brand-50 text-brand-700"
                            : v.status === "rejected"
                            ? "border-red-200 bg-red-50 text-red-700"
                            : "border-amber-200 bg-amber-50 text-amber-800"
                        }`}
                      >
                        {v.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex gap-2">
                        {v.status !== "approved" && (
                          <button
                            type="button"
                            onClick={() => handleVendorAction(v.id, "approved")}
                            className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-brand-700"
                          >
                            <Check className="h-3.5 w-3.5" /> Approve
                          </button>
                        )}
                        {v.status !== "rejected" && (
                          <button
                            type="button"
                            onClick={() => handleVendorAction(v.id, "rejected")}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50"
                          >
                            <X className="h-3.5 w-3.5" /> Reject
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "categories" && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateCategory}
            className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-subtle sm:flex-row"
          >
            <input
              type="text"
              required
              placeholder="New category name"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              className="flex-1 rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
            <input
              type="text"
              placeholder="Description (optional)"
              value={newCatDesc}
              onChange={(e) => setNewCatDesc(e.target.value)}
              className="flex-1 rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
            <button
              type="submit"
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
            >
              Add Category
            </button>
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-subtle">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Slug</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((c) => (
                  <tr key={c.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-5 py-3.5 font-semibold text-slate-900">{c.name}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">{c.slug}</td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(c.id)}
                        className="text-xs font-semibold text-red-600 hover:underline"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "products" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-subtle">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">Vendor</th>
                  <th className="px-5 py-3">Price</th>
                  <th className="px-5 py-3">Stock</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => (
                  <tr key={p.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {p.name} ({p.pack_size})
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{p.vendor_name}</td>
                    <td className="px-5 py-3.5 font-bold tabular-nums text-slate-900">
                      {formatPaise(p.price_paise)}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums">{p.stock_quantity}</td>
                    <td className="px-5 py-3.5 text-xs font-semibold">
                      {p.archived ? "Archived" : p.active ? "Active" : "Paused"}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleProduct(p)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
                      >
                        {p.active ? "Deactivate" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "orders" &&
        (orders.length === 0 ? (
          <EmptyState
            title="No orders yet"
            description="Orders will appear once customers checkout."
          />
        ) : (
          <div className="space-y-3">
            {orders.map((o) => (
              <div
                key={o.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-subtle"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums">
                  <span className="font-bold text-slate-900">
                    Order #{o.id.slice(0, 8)} • {formatTimestamp(o.created_at)}
                  </span>
                  <span className="font-bold text-brand-600">
                    {formatPaise(o.total_paise)} ({o.status})
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-500">
                  {o.vendor_groups
                    .map((g) => `${g.vendor_name}: ${formatPaise(g.subtotal_paise)}`)
                    .join(" | ")}
                </p>
              </div>
            ))}
          </div>
        ))}
    </div>
  );
}
