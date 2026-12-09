import { apiRequest } from "./api";

export function fetchAdminDashboard() {
  return apiRequest("/admin/dashboard");
}

export function fetchAdminVendors(status = "") {
  const q = status ? `?status=${encodeURIComponent(status)}` : "";
  return apiRequest(`/admin/vendors${q}`);
}

export function updateAdminVendorStatus(vendorId, status, rejectionReason = null) {
  return apiRequest(`/admin/vendors/${vendorId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status, rejection_reason: rejectionReason }),
  });
}

export function fetchAdminCategories() {
  return apiRequest("/admin/categories");
}

export function createAdminCategory(payload) {
  return apiRequest("/admin/categories", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateAdminCategory(categoryId, payload) {
  return apiRequest(`/admin/categories/${categoryId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteAdminCategory(categoryId) {
  return apiRequest(`/admin/categories/${categoryId}`, {
    method: "DELETE",
  });
}

export function fetchAdminProducts() {
  return apiRequest("/admin/products");
}

export function moderateAdminProduct(productId, payload) {
  return apiRequest(`/admin/products/${productId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function fetchAdminOrders() {
  return apiRequest("/admin/orders");
}
