import { Link } from "react-router-dom";
import { ShieldAlert } from "lucide-react";

export default function UnauthorizedPage() {
  return (
    <div className="mx-auto max-w-md rounded-xl border border-red-200 bg-white p-8 text-center shadow-subtle">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-red-50">
        <ShieldAlert className="h-5 w-5 text-red-600" />
      </div>
      <h1 className="mt-4 text-xl font-bold text-slate-900">Access Restricted</h1>
      <p className="mt-1.5 text-sm text-slate-500">
        Your current role does not have permission to view this page.
      </p>
      <Link
        to="/compare"
        className="mt-5 inline-block rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
      >
        Return to Price Comparison
      </Link>
    </div>
  );
}
