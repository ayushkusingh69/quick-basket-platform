import { apiRequest } from "./api";

export function fetchVendorProfile() {
  return apiRequest("/vendor/me");
}

export function fetchVendorProducts() {
  return apiRequest("/vendor/products");
}

export function createVendorProduct(payload) {
  return apiRequest("/vendor/products", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateVendorProduct(productId, payload) {
  return apiRequest(`/vendor/products/${productId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteVendorProduct(productId) {
  return apiRequest(`/vendor/products/${productId}`, {
    method: "DELETE",
  });
}

export function updateVendorInventory(productId, quantity) {
  return apiRequest(`/vendor/products/${productId}/inventory`, {
    method: "PATCH",
    body: JSON.stringify({ quantity }),
  });
}

export function fetchVendorOrders() {
  return apiRequest("/vendor/orders");
}

export function updateVendorOrderItemStatus(itemId, fulfillmentStatus) {
  return apiRequest(`/vendor/order-items/${itemId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ fulfillment_status: fulfillmentStatus }),
  });
}
