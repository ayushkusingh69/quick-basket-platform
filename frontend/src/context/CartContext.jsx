import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import * as marketplaceService from "../services/marketplaceService";

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [cart, setCart] = useState({ items: [], total_items: 0, total_paise: 0 });
  const [loading, setLoading] = useState(false);

  const refreshCart = useCallback(async () => {
    if (!user || user.role !== "customer") {
      setCart({ items: [], total_items: 0, total_paise: 0 });
      return;
    }
    setLoading(true);
    try {
      const data = await marketplaceService.fetchCart();
      setCart(data);
    } catch {
      // Keep prior state on transient error
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const addItem = async (productId, quantity = 1) => {
    const updated = await marketplaceService.addCartItem(productId, quantity);
    setCart(updated);
    return updated;
  };

  const updateItem = async (itemId, quantity) => {
    const updated = await marketplaceService.updateCartItem(itemId, quantity);
    setCart(updated);
    return updated;
  };

  const removeItem = async (itemId) => {
    const updated = await marketplaceService.deleteCartItem(itemId);
    setCart(updated);
    return updated;
  };

  const clearLocalCart = () => {
    setCart({ items: [], total_items: 0, total_paise: 0 });
  };

  return (
    <CartContext.Provider
      value={{ cart, loading, refreshCart, addItem, updateItem, removeItem, clearLocalCart }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used inside CartProvider");
  }
  return ctx;
}
