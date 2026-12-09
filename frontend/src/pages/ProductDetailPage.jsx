import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ShoppingCart, Store } from "lucide-react";
import { ErrorState, LoadingState, SuccessBanner } from "../components/StatusState";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { fetchMarketplaceProductDetail } from "../services/marketplaceService";
import { formatPaise } from "../utils/format";

export default function ProductDetailPage() {
  const { productId } = useParams();
  const { user } = useAuth();
  const { addItem } = useCart();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState("");

  const loadProduct = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMarketplaceProductDetail(productId);
      setProduct(data);
    } catch (err) {
      setError(err.message || "Could not load product details.");
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate("/login", { state: { from: { pathname: `/marketplace/${productId}` } } });
      return;
    }
    if (user.role !== "customer") {
      setError("Only customer accounts can add items to the cart.");
      return;
    }
    setAdding(true);
    setError(null);
    setSuccess("");
    try {
      await addItem(product.id, quantity);
      setSuccess(`Added ${quantity} × "${product.name}" to your cart.`);
    } catch (err) {
      setError(err.message || "Could not add item to cart.");
    } finally {
      setAdding(false);
    }
  };

  if (loading) return <LoadingState message="Loading product details..." />;
  if (error && !product) return <ErrorState message={error} onRetry={loadProduct} />;
  if (!product) return null;

  const outOfStock = product.stock_quantity <= 0;

  return (
    <div className="space-y-6">
      <Link
        to="/marketplace"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-brand-600"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Marketplace
      </Link>

      <SuccessBanner message={success} />
      {error && <ErrorState message={error} />}

      <div className="grid gap-8 rounded-xl border border-slate-200 bg-white p-6 shadow-subtle md:grid-cols-2 sm:p-8">
        <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-10">
          <img
            src={product.image_url || "/images/milk.svg"}
            alt={product.name}
            className="h-48 w-48 object-contain"
          />
        </div>

        <div className="flex flex-col justify-between space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {product.category && (
                <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                  {product.category.name}
                </span>
              )}
              <span className="rounded-md bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
                {product.pack_size}
              </span>
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              {product.name}
            </h1>
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm text-slate-500">
              <Store className="h-4 w-4 text-brand-600" />
              Sold by{" "}
              <span className="font-semibold text-slate-900">{product.vendor.business_name}</span>
            </p>
            {product.description && (
              <p className="mt-4 text-sm leading-relaxed text-slate-600">{product.description}</p>
            )}
          </div>

          <div className="space-y-4 border-t border-slate-100 pt-5">
            <div className="flex items-baseline justify-between tabular-nums">
              <span className="text-3xl font-bold text-slate-900">
                {formatPaise(product.price_paise)}
              </span>
              <span
                className={`text-sm font-semibold ${
                  outOfStock ? "text-red-600" : "text-brand-600"
                }`}
              >
                {outOfStock ? "Out of Stock" : `${product.stock_quantity} available`}
              </span>
            </div>

            <form onSubmit={handleAdd} className="flex flex-wrap items-center gap-3">
              <label htmlFor="detail-qty" className="text-sm font-medium text-slate-700">
                Qty:
              </label>
              <input
                id="detail-qty"
                type="number"
                min={1}
                max={Math.max(1, product.stock_quantity)}
                disabled={outOfStock}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                className="w-20 rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
              />
              <button
                type="submit"
                disabled={outOfStock || adding}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-subtle transition-colors hover:bg-brand-700 disabled:bg-slate-300"
              >
                <ShoppingCart className="h-4 w-4" />
                {adding ? "Adding..." : "Add to Cart"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
