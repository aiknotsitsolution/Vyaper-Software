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

export function listItemCategories(signal) {
  return apiRequest("items/categories", { signal });
}

export function createItemCategory(name, signal) {
  return apiRequest("items/categories", { method: "POST", body: { name }, signal });
}

export function updateItemCategory(id, name, signal) {
  return apiRequest(`items/categories/${encodeURIComponent(id)}`, { method: "PATCH", body: { name }, signal });
}

export function deleteItemCategory(id, signal) {
  return apiRequest(`items/categories/${encodeURIComponent(id)}`, { method: "DELETE", signal });
}

export function listUnits(signal) {
  return apiRequest("items/units", { signal });
}

export function createUnit(unit, signal) {
  return apiRequest("items/units", { method: "POST", body: unit, signal });
}

export function updateUnit(id, unit, signal) {
  return apiRequest(`items/units/${encodeURIComponent(id)}`, { method: "PATCH", body: unit, signal });
}

export function deleteUnit(id, signal) {
  return apiRequest(`items/units/${encodeURIComponent(id)}`, { method: "DELETE", signal });
}

export function getItemImages(ids, signal) {
  const query = new URLSearchParams({ ids: ids.join(",") });
  return apiRequest(`items/images?${query}`, { signal });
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
