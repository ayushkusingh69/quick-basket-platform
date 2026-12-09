import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  LogOut,
  Menu,
  Package,
  Scale,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Store,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const { cart } = useCart();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate("/login");
  };

  const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
      isActive
        ? "bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-200"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;

  const initials = (user?.full_name || "U")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          to="/"
          className="flex items-center gap-2.5 text-base font-bold tracking-tight text-slate-900"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-xs font-bold tracking-tight text-white shadow-subtle">
            QB
          </span>
          <span>
            Quick<span className="text-brand-600">Basket</span>
          </span>
        </Link>

        {/* Desktop navigation — clearly separates Comparison vs Marketplace */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
          <NavLink to="/compare" className={navLinkClass}>
            <Scale className="h-4 w-4" />
            Price Comparison
          </NavLink>
          <NavLink to="/marketplace" className={navLinkClass}>
            <ShoppingBag className="h-4 w-4" />
            Marketplace
          </NavLink>
          {user?.role === "customer" && (
            <>
              <NavLink to="/cart" className={navLinkClass}>
                <ShoppingCart className="h-4 w-4" />
                <span>Cart</span>
                {cart.total_items > 0 && (
                  <span className="ml-0.5 inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-brand-600 px-1.5 text-[11px] font-semibold tabular-nums text-white">
                    {cart.total_items}
                  </span>
                )}
              </NavLink>
              <NavLink to="/orders" className={navLinkClass}>
                <Package className="h-4 w-4" />
                Orders
              </NavLink>
            </>
          )}
          {user?.role === "vendor" && (
            <NavLink to="/vendor" className={navLinkClass}>
              <Store className="h-4 w-4" />
              Vendor Portal
            </NavLink>
          )}
          {user?.role === "admin" && (
            <NavLink to="/admin" className={navLinkClass}>
              <ShieldCheck className="h-4 w-4" />
              Admin Console
            </NavLink>
          )}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <>
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 py-1 pl-1.5 pr-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-600 text-[11px] font-semibold text-white">
                  {initials}
                </span>
                <div className="text-left leading-tight">
                  <p className="text-xs font-semibold text-slate-900">{user.full_name}</p>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-600">
                    {user.role}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                Log in
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-brand-600 px-3.5 py-1.5 text-sm font-semibold text-white shadow-subtle transition-colors hover:bg-brand-700"
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 transition-colors hover:bg-slate-100 md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 shadow-card md:hidden">
          <div className="flex flex-col gap-1">
            <NavLink to="/compare" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              <Scale className="h-4 w-4" /> Price Comparison
            </NavLink>
            <NavLink
              to="/marketplace"
              onClick={() => setMobileOpen(false)}
              className={navLinkClass}
            >
              <ShoppingBag className="h-4 w-4" /> Marketplace
            </NavLink>
            {user?.role === "customer" && (
              <>
                <NavLink to="/cart" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                  <ShoppingCart className="h-4 w-4" /> Cart ({cart.total_items})
                </NavLink>
                <NavLink to="/orders" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                  <Package className="h-4 w-4" /> Orders
                </NavLink>
              </>
            )}
            {user?.role === "vendor" && (
              <NavLink to="/vendor" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                <Store className="h-4 w-4" /> Vendor Portal
              </NavLink>
            )}
            {user?.role === "admin" && (
              <NavLink to="/admin" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                <ShieldCheck className="h-4 w-4" /> Admin Console
              </NavLink>
            )}
          </div>
          <div className="mt-3 border-t border-slate-100 pt-3">
            {user ? (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-slate-700">
                  <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-600 font-semibold text-white">
                    {initials}
                  </span>
                  <div>
                    <p className="font-semibold text-slate-900">{user.full_name}</p>
                    <p className="font-semibold uppercase text-brand-600">{user.role}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700"
                >
                  <LogOut className="h-3.5 w-3.5" /> Logout
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-center text-sm font-medium text-slate-700"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-lg bg-brand-600 px-3 py-2 text-center text-sm font-semibold text-white"
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
