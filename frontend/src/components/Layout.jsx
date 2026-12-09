import { Link } from "react-router-dom";
import { ExternalLink, Scale, ShieldCheck, ShoppingBag } from "lucide-react";
import Navbar from "./Navbar";

export default function Layout({ children }) {
  const apiBase = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";
  const swaggerUrl = `${apiBase.replace(/\/api\/v1\/?$/, "")}/docs`;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
      <footer className="mt-16 border-t border-slate-800 bg-slate-900 text-slate-300">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-3 lg:col-span-2">
              <Link
                to="/"
                className="inline-flex items-center gap-2.5 text-base font-bold tracking-tight text-white"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-xs font-bold text-white">
                  QB
                </span>
                <span>
                  Quick<span className="text-brand-500">Basket</span>
                </span>
              </Link>
              <p className="max-w-md text-xs leading-relaxed text-slate-400">
                Full-stack Quick-Commerce Price Comparison Aggregator &amp; Multi-Vendor
                Marketplace built with React, Vite, Tailwind CSS, Python FastAPI, SQLAlchemy,
                and PostgreSQL.
              </p>
              <div className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-800/60 px-3 py-1.5 text-[11px] font-medium text-slate-300">
                <ShieldCheck className="h-3.5 w-3.5 text-brand-500" />
                <span>Permitted Sources Only • Simulated Demo Checkout</span>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
                Platform
              </h3>
              <ul className="mt-3 space-y-2.5 text-xs text-slate-400">
                <li>
                  <Link
                    to="/compare"
                    className="inline-flex items-center gap-1.5 transition-colors hover:text-brand-500"
                  >
                    <Scale className="h-3.5 w-3.5" /> Price Comparison
                  </Link>
                </li>
                <li>
                  <Link
                    to="/marketplace"
                    className="inline-flex items-center gap-1.5 transition-colors hover:text-brand-500"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" /> Multi-Vendor Marketplace
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="transition-colors hover:text-brand-500">
                    Sign In (Demo Accounts)
                  </Link>
                </li>
                <li>
                  <Link to="/register" className="transition-colors hover:text-brand-500">
                    Create Customer / Vendor Account
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
                Portals &amp; API
              </h3>
              <ul className="mt-3 space-y-2.5 text-xs text-slate-400">
                <li>
                  <Link to="/orders" className="transition-colors hover:text-brand-500">
                    Customer Orders
                  </Link>
                </li>
                <li>
                  <Link to="/vendor" className="transition-colors hover:text-brand-500">
                    Vendor Portal
                  </Link>
                </li>
                <li>
                  <Link to="/admin" className="transition-colors hover:text-brand-500">
                    Admin Console
                  </Link>
                </li>
                <li>
                  <a
                    href={swaggerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-brand-500 hover:underline"
                  >
                    OpenAPI Swagger Docs <ExternalLink className="h-3 w-3" />
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-2 border-t border-slate-800 pt-6 text-[11px] text-slate-400 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} QuickBasket — Technical Assessment Platform</p>
            <p>
              Offers badged <span className="font-semibold text-slate-200">Sample Data</span> use
              assessment fixtures, not live Blinkit/Zepto prices.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
