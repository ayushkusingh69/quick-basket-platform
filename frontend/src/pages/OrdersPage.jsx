import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, PackageCheck, Store } from "lucide-react";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessBanner,
} from "../components/StatusState";
import { fetchOrders } from "../services/marketplaceService";
import { formatPaise, formatTimestamp } from "../utils/format";

const STEPS = ["placed", "processing", "shipped", "delivered"];

function StatusTimeline({ status }) {
  if (status === "cancelled") {
    return (
      <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-red-700">
        Cancelled
      </span>
    );
  }
  const activeIdx = Math.max(0, STEPS.indexOf(status));
  return (
    <div className="flex items-center gap-1">
      {STEPS.map((step, idx) => {
        const done = idx <= activeIdx;
        return (
          <div key={step} className="flex items-center gap-1">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                done ? "bg-brand-600 text-white" : "bg-slate-200 text-slate-500"
              }`}
            >
              {done && <CheckCircle2 className="h-2.5 w-2.5" />}
              {step}
            </span>
            {idx < STEPS.length - 1 && (
              <span
                className={`h-0.5 w-2.5 rounded ${idx < activeIdx ? "bg-brand-600" : "bg-slate-200"}`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function OrdersPage() {
  const [searchParams] = useSearchParams();
  const confirmedId = searchParams.get("confirmed");

  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchOrders(1, 20);
      setData(res);
    } catch (err) {
      setError(err.message || "Failed to load your order history.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  if (loading) return <LoadingState message="Loading your orders..." />;
  if (error) return <ErrorState message={error} onRetry={loadOrders} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-6 shadow-subtle">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Orders</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track vendor-wise fulfillment progress and simulated payment receipts.
          </p>
        </div>
        <Link
          to="/marketplace"
          className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white shadow-subtle transition-colors hover:bg-brand-700"
        >
          Continue Shopping →
        </Link>
      </div>

      {confirmedId && (
        <SuccessBanner
          message={`Order #${confirmedId.slice(0, 8)} placed successfully! Inventory was reserved atomically.`}
        />
      )}

      {data.items.length === 0 ? (
        <EmptyState
          title="No orders placed yet"
          description="Once you complete checkout, your vendor-grouped order tracking will appear here."
        />
      ) : (
        <div className="space-y-4">
          {data.items.map((order) => (
            <article
              key={order.id}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-subtle"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <p className="inline-flex items-center gap-2 text-base font-bold text-slate-900">
                    <PackageCheck className="h-4 w-4 text-brand-600" />
                    Order #{order.id.slice(0, 8)}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Placed {formatTimestamp(order.created_at)} • Payment:{" "}
                    <span className="font-semibold uppercase text-slate-700">
                      {order.payment?.method}
                    </span>{" "}
                    ({order.payment?.status}) • Ref: {order.payment?.reference}
                  </p>
                </div>
                <div className="text-right tabular-nums">
                  <span className="rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-xs font-semibold uppercase text-brand-700">
                    {order.status}
                  </span>
                  <p className="mt-1.5 text-xl font-bold text-slate-900">
                    {formatPaise(order.total_paise)}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {order.vendor_groups.map((group) => (
                  <div
                    key={group.vendor_id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-700">
                      <span className="inline-flex items-center gap-1.5">
                        <Store className="h-3.5 w-3.5 text-brand-600" />
                        Fulfillment by {group.vendor_name}
                      </span>
                      <span className="tabular-nums text-slate-900">
                        Subtotal: {formatPaise(group.subtotal_paise)}
                      </span>
                    </div>

                    <ul className="mt-3 divide-y divide-slate-200/80 text-sm">
                      {group.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div>
                            <span className="font-semibold text-slate-900">
                              {item.name_snapshot}
                            </span>
                            <span className="ml-2 text-xs tabular-nums text-slate-500">
                              × {item.quantity} ({formatPaise(item.unit_price_paise)} each)
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-3">
                            <StatusTimeline status={item.fulfillment_status} />
                            <span className="min-w-[4rem] text-right font-bold tabular-nums text-slate-900">
                              {formatPaise(item.subtotal_paise)}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
