import { apiRequest } from "@/shared/api/apiClient";

function queryString(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  });
  return query.toString();
}

export function listPurchaseDocuments(type, params, signal) {
  const query = queryString(params);
  return apiRequest(`purchases/${encodeURIComponent(type)}${query ? `?${query}` : ""}`, { signal });
}

export function createPurchaseDocument(type, document, signal) {
  return apiRequest(`purchases/${encodeURIComponent(type)}`, { method: "POST", body: document, signal });
}

export function updatePurchaseDocument(type, id, document, signal) {
  return apiRequest(`purchases/${encodeURIComponent(type)}/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: document,
    signal,
  });
}

export function deletePurchaseDocument(type, id, signal) {
  return apiRequest(`purchases/${encodeURIComponent(type)}/${encodeURIComponent(id)}`, { method: "DELETE", signal });
}

export function convertPurchaseDocument(type, id, toType, signal) {
  return apiRequest(`purchases/${encodeURIComponent(type)}/${encodeURIComponent(id)}/convert`, {
    method: "POST",
    body: { toType },
    signal,
  });
}
