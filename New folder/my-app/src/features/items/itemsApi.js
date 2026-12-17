import { apiRequest } from "@/shared/api/apiClient";

function queryString(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  });
  return query.toString();
}

export function listItems(params, signal) {
  const query = queryString(params);
  return apiRequest(`items${query ? `?${query}` : ""}`, { signal });
}

export function createItem(item, signal) {
  return apiRequest("items", { method: "POST", body: item, signal });
}

export function updateItem(id, item, signal) {
  return apiRequest(`items/${encodeURIComponent(id)}`, { method: "PATCH", body: item, signal });
}

export function deleteItem(id, signal) {
  return apiRequest(`items/${encodeURIComponent(id)}`, { method: "DELETE", signal });
}

export function getItemLedger(id, { page = 1, limit = 50 } = {}, signal) {
  const query = queryString({ page, limit });
  return apiRequest(`items/${encodeURIComponent(id)}/ledger?${query}`, { signal });
}

export function getLowStockItems(signal) {
  return apiRequest("items/low-stock", { signal });
}

export function importItems(items, signal) {
  return apiRequest("items/import", { method: "POST", body: { items }, signal });
}

export function bulkUpdateItems(updates, signal) {
  return apiRequest("items/bulk", { method: "PATCH", body: { updates }, signal });
}

export function adjustItemStock(id, adjustment, signal) {
  return apiRequest(`items/${encodeURIComponent(id)}/adjust`, { method: "POST", body: adjustment, signal });
}
