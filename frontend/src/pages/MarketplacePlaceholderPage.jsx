import { Link } from "react-router-dom";
import { ShoppingBag, ArrowRight } from "lucide-react";

export default function MarketplacePlaceholderPage() {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
        <ShoppingBag className="h-6 w-6" />
      </div>
      <h1 className="mt-4 text-2xl font-bold text-slate-900">
        Internal Multi-Vendor Marketplace (Phase 2)
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Phase 1 delivers authentication, RBAC, database schema, permitted comparison pipeline,
        and price comparison UI. Customer catalog/cart/checkout, Vendor product CRUD, and Admin
        vendor approvals will be implemented next in Phase 2.
      </p>
      <Link
        to="/compare"
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
      >
        Explore Price Comparison <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
