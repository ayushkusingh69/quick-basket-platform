import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Lock, ShieldCheck, ShoppingBag, Store } from "lucide-react";
import { ErrorState } from "../components/StatusState";
import { useAuth } from "../context/AuthContext";

const DEMO_ACCOUNTS = [
  {
    label: "Customer",
    desc: "Cart, checkout & orders",
    icon: ShoppingBag,
    email: "customer@quickbasket.in",
    password: "CustomerDemoPassword123!",
  },
  {
    label: "Approved Vendor",
    desc: "Manage products & fulfillment",
    icon: Store,
    email: "vendor1@quickbasket.in",
    password: "VendorDemoPassword123!",
  },
  {
    label: "Admin",
    desc: "Approvals, categories & ingestion",
    icon: ShieldCheck,
    email: "admin@quickbasket.in",
    password: "AdminDemoPassword123!",
  },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const from = location.state?.from?.pathname || "/compare";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const user = await login({ email, password });
      if (from !== "/compare") {
        navigate(from, { replace: true });
      } else if (user.role === "admin") {
        navigate("/admin", { replace: true });
      } else if (user.role === "vendor") {
        navigate("/vendor", { replace: true });
      } else {
        navigate("/compare", { replace: true });
      }
    } catch (err) {
      setError(err.message || "Invalid login credentials.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-5 py-4">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card sm:p-8">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-brand-200 bg-brand-50 text-brand-600">
            <Lock className="h-4 w-4" />
          </span>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Sign in to QuickBasket
            </h1>
            <p className="text-xs text-slate-500">JWT + RBAC authenticated portal</p>
          </div>
        </div>

        {error && (
          <div className="mt-4">
            <ErrorState title="Sign in failed" message={error} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-subtle transition-colors hover:bg-brand-700 disabled:opacity-60"
          >
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          New to QuickBasket?{" "}
          <Link to="/register" className="font-semibold text-brand-600 hover:text-brand-700 hover:underline">
            Create an account
          </Link>
        </p>
      </div>

      {/* Seeded non-production demo quick-fill for evaluators */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-subtle">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          1-Click Seeded Demo Accounts (Non-Production)
        </p>
        <div className="mt-3 grid gap-2">
          {DEMO_ACCOUNTS.map((acc) => {
            const Icon = acc.icon;
            return (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword(acc.password);
                }}
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-left transition-colors hover:border-brand-600 hover:bg-brand-50/60"
              >
                <div className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 text-brand-600" />
                  <div>
                    <p className="text-xs font-semibold text-slate-900">Fill {acc.label}</p>
                    <p className="text-[11px] text-slate-500">{acc.desc}</p>
                  </div>
                </div>
                <span className="text-[11px] font-medium text-slate-500">{acc.email}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
