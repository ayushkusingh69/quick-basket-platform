import { apiRequest } from "./api";

export function fetchCompareProducts(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  });
  const query = search.toString();
  return apiRequest(`/compare/products${query ? `?${query}` : ""}`);
}

export function fetchCompareProductDetail(productId, location = "") {
  const query = location ? `?location=${encodeURIComponent(location)}` : "";
  return apiRequest(`/compare/products/${productId}${query}`);
}

export function fetchPlatforms() {
  return apiRequest("/platforms");
}

export function triggerIngestionRefresh(payload) {
  return apiRequest("/admin/ingestion/refresh", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchIngestionRuns(limit = 15) {
  return apiRequest(`/admin/ingestion/runs?limit=${limit}`);
}
