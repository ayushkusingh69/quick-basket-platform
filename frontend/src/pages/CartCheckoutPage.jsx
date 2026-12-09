import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Banknote, CreditCard, Minus, Plus, ShieldCheck, ShoppingBag, Trash2 } from "lucide-react";
import { EmptyState, ErrorState, LoadingState } from "../components/StatusState";
import { useCart } from "../context/CartContext";
import { createOrder } from "../services/marketplaceService";
import { formatPaise } from "../utils/format";

function makeIdempotencyKey() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `checkout-${crypto.randomUUID()}`;
  }
  return `checkout-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function CartCheckoutPage() {
  const { cart, loading, updateItem, removeItem, refreshCart } = useCart();
  const navigate = useNavigate();

  const [recipientName, setRecipientName] = useState("");
  const [phone, setPhone] = useState("");
  const [line1, setLine1] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [pincode, setPincode] = useState("560001");
  const [paymentMethod, setPaymentMethod] = useState("demo");
  const [idempotencyKey, setIdempotencyKey] = useState(makeIdempotencyKey);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const handleQtyChange = async (item, delta) => {
    setError(null);
    const next = item.quantity + delta;
    if (next <= 0) {
      await removeItem(item.id);
      return;
    }
    try {
      await updateItem(item.id, next);
    } catch (err) {
      setError(err.message || "Could not update quantity.");
    }
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const order = await createOrder({
        address: {
          recipient_name: recipientName,
          phone,
          line1,
          city,
          pincode,
        },
        payment_method: paymentMethod,
        idempotency_key: idempotencyKey,
      });
      await refreshCart();
      setIdempotencyKey(makeIdempotencyKey());
      navigate(`/orders?confirmed=${order.id}`);
    } catch (err) {
      setError(err.message || "Checkout failed.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState message="Loading your cart..." />;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-subtle">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Your Cart &amp; Checkout
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Review items across vendors and complete your order with atomic stock reservation.
        </p>
      </div>

      {error && <ErrorState message={error} />}

      {cart.items.length === 0 ? (
        <EmptyState
          title="Your cart is empty"
          description="Browse approved vendor listings in the Marketplace to add groceries."
          action={
            <Link
              to="/marketplace"
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
            >
              <ShoppingBag className="h-4 w-4" /> Browse Marketplace
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <section className="space-y-3 lg:col-span-2">
            {cart.items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-subtle sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3.5">
                  <img
                    src={item.image_url || "/images/milk.svg"}
                    alt={item.product_name}
                    className="h-16 w-16 rounded-lg border border-slate-200 bg-slate-50 object-contain p-1.5"
                  />
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">{item.product_name}</h2>
                    <p className="text-xs text-slate-500">
                      {item.pack_size} • Vendor: {item.vendor_name}
                    </p>
                    <p className="mt-1 text-xs font-semibold tabular-nums text-brand-600">
                      {formatPaise(item.unit_price_paise)} each (Stock: {item.available_stock})
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      onClick={() => handleQtyChange(item, -1)}
                      className="px-2.5 py-1.5 text-slate-700 transition-colors hover:bg-slate-200/70"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="px-3 text-sm font-semibold tabular-nums">{item.quantity}</span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      onClick={() => handleQtyChange(item, 1)}
                      className="px-2.5 py-1.5 text-slate-700 transition-colors hover:bg-slate-200/70"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <span className="min-w-[4.5rem] text-right text-sm font-bold tabular-nums text-slate-900">
                    {formatPaise(item.subtotal_paise)}
                  </span>

                  <button
                    type="button"
                    aria-label="Remove item"
                    onClick={() => removeItem(item.id)}
                    className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </section>

          <section className="h-fit rounded-xl border border-slate-200 bg-white p-6 shadow-card lg:sticky lg:top-24">
            <h2 className="text-base font-bold text-slate-900">Delivery &amp; Checkout</h2>
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>
                <strong>Simulated Checkout:</strong> No real card details or money transfers are
                processed. Server recalculates totals and locks stock atomically.
              </span>
            </div>

            <form onSubmit={handleCheckout} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Recipient Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Phone</label>
                <input
                  type="tel"
                  required
                  minLength={7}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Street Address</label>
                <input
                  type="text"
                  required
                  minLength={4}
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">City</label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Pincode</label>
                  <input
                    type="text"
                    required
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700">Payment Method</span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("demo")}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      paymentMethod === "demo"
                        ? "border-brand-600 bg-brand-50 text-brand-700"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <CreditCard className="h-3.5 w-3.5" /> Demo Pay
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("cod")}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      paymentMethod === "cod"
                        ? "border-brand-600 bg-brand-50 text-brand-700"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Banknote className="h-3.5 w-3.5" /> COD
                  </button>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <div className="flex items-center justify-between text-sm tabular-nums">
                  <span className="text-slate-500">Total ({cart.total_items} items)</span>
                  <span className="text-xl font-bold text-slate-900">
                    {formatPaise(cart.total_paise)}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-subtle transition-colors hover:bg-brand-700 disabled:opacity-60"
              >
                {submitting ? "Placing Order..." : `Place Order (${formatPaise(cart.total_paise)})`}
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
