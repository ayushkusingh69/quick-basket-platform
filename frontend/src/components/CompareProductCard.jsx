import { Link } from "react-router-dom";
import { AlertTriangle, Clock, ExternalLink, MapPin, Sparkles, Timer } from "lucide-react";
import {
  formatAvailability,
  formatPaise,
  formatSourceType,
  formatTimestamp,
} from "../utils/format";

function platformPillClass(slug) {
  if (slug === "blinkit") return "bg-amber-50 text-amber-800 border-amber-200";
  if (slug === "zepto") return "bg-violet-50 text-violet-800 border-violet-200";
  return "bg-slate-100 text-slate-800 border-slate-200";
}

export default function CompareProductCard({ product }) {
  return (
    <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-subtle transition-all hover:border-slate-300 hover:shadow-card">
      <div>
        <div className="flex items-start gap-4">
          <img
            src={product.image_url || "/images/milk.svg"}
            alt={product.name}
            className="h-18 w-18 h-[4.5rem] w-[4.5rem] shrink-0 rounded-xl border border-slate-200 bg-slate-50 object-contain p-2"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {product.brand && (
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                  {product.brand}
                </span>
              )}
              <span className="rounded-md bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700">
                {product.pack_size}
              </span>
            </div>
            <h2 className="mt-1.5 text-base font-bold text-slate-900 sm:text-lg">
              <Link
                to={`/compare/${product.id}`}
                className="transition-colors hover:text-brand-600"
              >
                {product.name}
              </Link>
            </h2>

            {product.lowest_price_paise !== null ? (
              <div className="mt-1.5 inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-semibold tabular-nums text-brand-700">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-brand-600" />
                <span>Best available: {formatPaise(product.lowest_price_paise)}</span>
                <span className="font-medium text-brand-700/90">
                  ({product.lowest_platforms.join(" & ")})
                </span>
              </div>
            ) : (
              <p className="mt-1.5 text-xs font-medium text-amber-700">
                No in-stock comparable offers
              </p>
            )}
          </div>
        </div>

        {product.has_stale_offers && (
          <div className="mt-3 flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>Stale snapshot: last refresh failed; showing preserved prices.</span>
          </div>
        )}

        <div className="mt-4 space-y-2.5">
          {product.offers.map((offer) => {
            const isBest = offer.is_lowest_available;
            const isOutOfStock = offer.availability === "out_of_stock";

            return (
              <div
                key={offer.id}
                className={`rounded-xl border p-3.5 transition-colors ${
                  isBest
                    ? "border-brand-600 bg-brand-50/70"
                    : "border-slate-200 bg-slate-50/50"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${platformPillClass(
                        offer.platform_slug
                      )}`}
                    >
                      {offer.platform}
                    </span>
                    {isBest && (
                      <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                        Lowest Available
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        isOutOfStock
                          ? "bg-red-100 text-red-700"
                          : offer.availability === "in_stock"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {formatAvailability(offer.availability)}
                    </span>
                    <span className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                      {formatSourceType(offer.source_type)}
                    </span>
                  </div>

                  <div className="text-right tabular-nums">
                    <div className="flex items-baseline justify-end gap-1.5">
                      <span
                        className={`text-base font-bold ${
                          isOutOfStock ? "text-slate-400 line-through" : "text-slate-900"
                        }`}
                      >
                        {formatPaise(offer.price_paise)}
                      </span>
                      {offer.mrp_paise && offer.mrp_paise > (offer.price_paise || 0) && (
                        <span className="text-xs text-slate-400 line-through">
                          {formatPaise(offer.mrp_paise)}
                        </span>
                      )}
                    </div>
                    {offer.discount_percent ? (
                      <span className="inline-block rounded bg-brand-100 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700">
                        {offer.discount_percent}% OFF
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2 text-[11px] text-slate-500">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-slate-400" />
                      {offer.location}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Timer className="h-3 w-3 text-slate-400" />
                      {offer.eta_minutes ? `${offer.eta_minutes} mins` : "Unknown ETA"}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="h-3 w-3 text-slate-400" />
                      {formatTimestamp(offer.observed_at)}
                    </span>
                  </div>
                  {offer.source_url && (
                    <a
                      href={offer.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-brand-600"
                    >
                      Source <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
        <span className="text-xs text-slate-500">
          Same-pack match ({product.pack_size})
        </span>
        <Link
          to={`/compare/${product.id}`}
          className="text-xs font-semibold text-brand-600 hover:text-brand-700 hover:underline"
        >
          View offer breakdown →
        </Link>
      </div>
    </article>
  );
}
