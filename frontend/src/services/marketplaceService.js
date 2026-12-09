import { apiRequest } from "./api";

export function fetchCategories() {
  return apiRequest("/categories");
}

export function fetchMarketplaceProducts(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "" && value !== false) {
      search.set(key, String(value));
    }
  });
  const query = search.toString();
  return apiRequest(`/products${query ? `?${query}` : ""}`);
}

export function fetchMarketplaceProductDetail(productId) {
  return apiRequest(`/products/${productId}`);
}

export function fetchCart() {
  return apiRequest("/cart");
}

export function addCartItem(productId, quantity = 1) {
  return apiRequest("/cart/items", {
    method: "POST",
    body: JSON.stringify({ product_id: productId, quantity }),
  });
}

export function updateCartItem(itemId, quantity) {
  return apiRequest(`/cart/items/${itemId}`, {
    method: "PATCH",
    body: JSON.stringify({ quantity }),
  });
}

export function deleteCartItem(itemId) {
  return apiRequest(`/cart/items/${itemId}`, {
    method: "DELETE",
  });
}

export function createOrder(payload) {
  return apiRequest("/orders", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchOrders(page = 1, pageSize = 10) {
  return apiRequest(`/orders?page=${page}&page_size=${pageSize}`);
}

export function fetchOrderDetail(orderId) {
  return apiRequest(`/orders/${orderId}`);
}
