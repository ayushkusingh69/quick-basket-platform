import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Clock, ExternalLink, MapPin } from "lucide-react";
import { ErrorState, LoadingState } from "../components/StatusState";
import { fetchCompareProductDetail } from "../services/comparisonService";
import {
  formatAvailability,
  formatPaise,
  formatSourceType,
  formatTimestamp,
} from "../utils/format";

export default function CompareDetailPage() {
  const { productId } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchCompareProductDetail(productId);
      setProduct(res);
    } catch (err) {
      setError(err.message || "Could not load comparison details.");
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  if (loading) return <LoadingState message="Loading product comparison breakdown..." />;
  if (error) return <ErrorState message={error} onRetry={loadDetail} />;
  if (!product) return null;

  return (
    <div className="space-y-6">
      <Link
        to="/compare"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-brand-600"
      >
        <ArrowLeft className="h-4 w-4" /> Back to comparison results
      </Link>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-subtle">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <img
            src={product.image_url || "/images/milk.svg"}
            alt={product.name}
            className="h-24 w-24 rounded-xl border border-slate-200 bg-slate-50 object-contain p-2.5"
          />
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {product.brand && (
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                  {product.brand}
                </span>
              )}
              <span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">
                Pack: {product.pack_size}
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              {product.name}
            </h1>
            <p className="mt-1 text-xs text-slate-500">{product.matching_note}</p>
          </div>
          {product.lowest_price_paise !== null && (
            <div className="rounded-xl border border-brand-600 bg-brand-50 px-4 py-3 text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-700">
                Lowest In-Stock
              </p>
              <p className="text-2xl font-bold tabular-nums text-slate-900">
                {formatPaise(product.lowest_price_paise)}
              </p>
              <p className="text-xs font-medium text-brand-700">
                {product.lowest_platforms.join(" & ")}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Responsive comparison table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-subtle">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Platform</th>
                <th className="px-5 py-3">Price</th>
                <th className="px-5 py-3">Availability</th>
                <th className="px-5 py-3">Location / ETA</th>
                <th className="px-5 py-3">Data Source</th>
                <th className="px-5 py-3">Observed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {product.offers.map((offer) => (
                <tr
                  key={offer.id}
                  className={offer.is_lowest_available ? "bg-brand-50/60" : "bg-white hover:bg-slate-50/70"}
                >
                  <td className="px-5 py-3.5 font-semibold text-slate-900">
                    <div className="flex items-center gap-2">
                      <span>{offer.platform}</span>
                      {offer.is_lowest_available && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                          <CheckCircle2 className="h-3 w-3" /> Best
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-3.5 tabular-nums">
                    <span className="font-bold text-slate-900">
                      {formatPaise(offer.price_paise)}
                    </span>
                    {offer.discount_percent ? (
                      <span className="ml-2 text-xs font-semibold text-brand-600">
                        {offer.discount_percent}% off
                      </span>
                    ) : null}
                  </td>
                  <td className="px-5 py-3.5 text-slate-700">
                    {formatAvailability(offer.availability)}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-500">
                    <div className="flex items-center gap-1 text-slate-700">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" /> {offer.location}
                    </div>
                    <div className="mt-0.5 tabular-nums">
                      ETA: {offer.eta_minutes ? `${offer.eta_minutes} mins` : "Unknown"}
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-xs">
                    <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-slate-700">
                      {formatSourceType(offer.source_type)}
                    </span>
                    {offer.source_url && (
                      <a
                        href={offer.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="ml-2 inline-flex items-center gap-1 font-medium text-brand-600 hover:underline"
                      >
                        Link <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-xs tabular-nums text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      {formatTimestamp(offer.observed_at)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
