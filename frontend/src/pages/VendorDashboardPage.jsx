import { useCallback, useEffect, useState } from "react";
import { Package, Plus, Store, Trash2 } from "lucide-react";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessBanner,
} from "../components/StatusState";
import { fetchCategories } from "../services/marketplaceService";
import {
  createVendorProduct,
  deleteVendorProduct,
  fetchVendorOrders,
  fetchVendorProducts,
  fetchVendorProfile,
  updateVendorInventory,
  updateVendorOrderItemStatus,
} from "../services/vendorService";
import { formatPaise, formatTimestamp } from "../utils/format";

const NEXT_TRANSITIONS = {
  placed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export default function VendorDashboardPage() {
  const [profile, setProfile] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [tab, setTab] = useState("products");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState("");

  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [packSize, setPackSize] = useState("500g");
  const [categoryId, setCategoryId] = useState("");
  const [priceInr, setPriceInr] = useState("");
  const [stockQty, setStockQty] = useState("10");
  const [imageUrl, setImageUrl] = useState("/images/milk.svg");
  const [creating, setCreating] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [me, cats] = await Promise.all([fetchVendorProfile(), fetchCategories()]);
      setProfile(me);
      setCategories(cats);
      if (cats.length > 0 && !categoryId) {
        setCategoryId(cats[0].id);
      }
      if (me.status === "approved") {
        const [prods, ordItems] = await Promise.all([
          fetchVendorProducts(),
          fetchVendorOrders(),
        ]);
        setProducts(prods);
        setOrders(ordItems);
      }
    } catch (err) {
      setError(err.message || "Failed to load vendor dashboard.");
    } finally {
      setLoading(false);
    }
  }, [categoryId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setSuccess("");
    try {
      await createVendorProduct({
        category_id: categoryId,
        name,
        brand: brand || null,
        pack_size: packSize,
        image_url: imageUrl,
        price_paise: Math.round(Number(priceInr) * 100),
        stock_quantity: Number(stockQty),
        active: true,
      });
      setName("");
      setBrand("");
      setPriceInr("");
      setSuccess("Product created and listed on Marketplace.");
      await loadAll();
    } catch (err) {
      setError(err.message || "Could not create product.");
    } finally {
      setCreating(false);
    }
  };

  const handleStockUpdate = async (product, delta) => {
    const nextQty = Math.max(0, product.stock_quantity + delta);
    setError(null);
    try {
      await updateVendorInventory(product.id, nextQty);
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, stock_quantity: nextQty } : p))
      );
    } catch (err) {
      setError(err.message || "Could not update stock.");
    }
  };

  const handleArchiveProduct = async (productId) => {
    setError(null);
    setSuccess("");
    try {
      await deleteVendorProduct(productId);
      setSuccess("Product archived from marketplace.");
      await loadAll();
    } catch (err) {
      setError(err.message || "Could not archive product.");
    }
  };

  const handleStatusChange = async (itemId, nextStatus) => {
    setError(null);
    setSuccess("");
    try {
      const updated = await updateVendorOrderItemStatus(itemId, nextStatus);
      setOrders((prev) => prev.map((o) => (o.id === itemId ? updated : o)));
      setSuccess(`Updated order item status to "${nextStatus}".`);
    } catch (err) {
      setError(err.message || "Could not update fulfillment status.");
    }
  };

  if (loading) return <LoadingState message="Loading vendor workspace..." />;
  if (error && !profile) return <ErrorState message={error} onRetry={loadAll} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-subtle">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-brand-700">
            <Store className="h-3.5 w-3.5 text-brand-600" /> Vendor Portal
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {profile?.business_name}
          </h1>
          <p className="text-xs text-slate-500">{profile?.contact_email}</p>
        </div>
        <span
          className={`rounded-full border px-3.5 py-1 text-xs font-semibold uppercase tracking-wide ${
            profile?.status === "approved"
              ? "border-brand-200 bg-brand-50 text-brand-700"
              : profile?.status === "rejected"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-amber-200 bg-amber-50 text-amber-800"
          }`}
        >
          Status: {profile?.status}
        </span>
      </div>

      {profile?.status !== "approved" ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
          <h2 className="font-bold">
            {profile?.status === "rejected"
              ? "Vendor Application Rejected"
              : "Pending Administrator Approval"}
          </h2>
          <p className="mt-1">
            {profile?.status === "rejected"
              ? `Reason: ${profile.rejection_reason || "Not specified."}`
              : "Your seller account is awaiting admin approval. Once approved, you can publish products, manage inventory, and fulfill customer orders."}
          </p>
        </div>
      ) : (
        <>
          <SuccessBanner message={success} />
          {error && <ErrorState message={error} />}

          {/* Segmented Tab Control */}
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-subtle">
            <button
              type="button"
              onClick={() => setTab("products")}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition-colors ${
                tab === "products"
                  ? "bg-brand-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              My Products ({products.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("orders")}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition-colors ${
                tab === "orders"
                  ? "bg-brand-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Incoming Order Items ({orders.length})
            </button>
          </div>

          {tab === "products" ? (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateProduct}
                className="rounded-xl border border-slate-200 bg-white p-6 shadow-subtle"
              >
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <Plus className="h-4 w-4 text-brand-600" /> Add Marketplace Product
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <input
                    type="text"
                    required
                    placeholder="Product Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  />
                  <input
                    type="text"
                    placeholder="Brand (optional)"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Pack Size (e.g. 500ml, 1kg)"
                    value={packSize}
                    onChange={(e) => setPackSize(e.target.value)}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  />
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    required
                    min="1"
                    step="0.01"
                    placeholder="Price (₹)"
                    value={priceInr}
                    onChange={(e) => setPriceInr(e.target.value)}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  />
                  <input
                    type="number"
                    required
                    min="0"
                    placeholder="Initial Stock"
                    value={stockQty}
                    onChange={(e) => setStockQty(e.target.value)}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  />
                  <select
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  >
                    <option value="/images/milk.svg">Milk Icon</option>
                    <option value="/images/salt.svg">Salt Icon</option>
                    <option value="/images/atta.svg">Atta Icon</option>
                    <option value="/images/oil.svg">Oil Icon</option>
                    <option value="/images/noodles.svg">Noodles Icon</option>
                    <option value="/images/curd.svg">Curd Icon</option>
                  </select>
                  <button
                    type="submit"
                    disabled={creating}
                    className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-subtle transition-colors hover:bg-brand-700 disabled:opacity-60"
                  >
                    {creating ? "Publishing..." : "Publish Product"}
                  </button>
                </div>
              </form>

              {products.length === 0 ? (
                <EmptyState
                  title="No products published yet"
                  description="Use the form above to publish your first marketplace listing."
                />
              ) : (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-subtle">
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                      <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-5 py-3">Product</th>
                          <th className="px-5 py-3">Category</th>
                          <th className="px-5 py-3">Price</th>
                          <th className="px-5 py-3">Inventory</th>
                          <th className="px-5 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {products.map((p) => (
                          <tr key={p.id} className="transition-colors hover:bg-slate-50/80">
                            <td className="px-5 py-3.5 font-semibold text-slate-900">
                              {p.name}{" "}
                              <span className="text-xs font-normal text-slate-500">
                                ({p.pack_size})
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-slate-600">{p.category_name}</td>
                            <td className="px-5 py-3.5 font-bold tabular-nums text-slate-900">
                              {formatPaise(p.price_paise)}
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-1">
                                <button
                                  type="button"
                                  onClick={() => handleStockUpdate(p, -1)}
                                  className="rounded px-2 py-0.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
                                >
                                  -
                                </button>
                                <span className="min-w-[2rem] text-center font-semibold tabular-nums">
                                  {p.stock_quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleStockUpdate(p, 1)}
                                  className="rounded px-2 py-0.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
                                >
                                  +
                                </button>
                              </div>
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => handleArchiveProduct(p.id)}
                                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Archive
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : orders.length === 0 ? (
            <EmptyState
              title="No customer orders yet"
              description="Orders containing your products will appear here."
            />
          ) : (
            <div className="space-y-3">
              {orders.map((item) => {
                const nextSteps = NEXT_TRANSITIONS[item.fulfillment_status] || [];
                return (
                  <div
                    key={item.id}
                    className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-subtle sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                        <Package className="h-4 w-4 text-brand-600" />
                        {item.name_snapshot} × {item.quantity}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Order #{item.order_id.slice(0, 8)} • City: {item.customer_city || "—"} •{" "}
                        {formatTimestamp(item.created_at)}
                      </p>
                      <p className="mt-1.5 text-xs tabular-nums text-slate-600">
                        Subtotal:{" "}
                        <strong className="text-slate-900">
                          {formatPaise(item.subtotal_paise)}
                        </strong>
                        {item.commission_amount_paise !== null && (
                          <span className="ml-2 text-slate-500">
                            • Platform Commission ({(item.commission_rate_bps || 0) / 100}%):{" "}
                            {formatPaise(item.commission_amount_paise)} ({item.settlement_status})
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-semibold uppercase text-slate-800">
                        {item.fulfillment_status}
                      </span>
                      {nextSteps.map((next) => (
                        <button
                          key={next}
                          type="button"
                          onClick={() => handleStatusChange(item.id, next)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                            next === "cancelled"
                              ? "border border-red-200 text-red-700 hover:bg-red-50"
                              : "bg-brand-600 text-white hover:bg-brand-700"
                          }`}
                        >
                          Mark {next}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
