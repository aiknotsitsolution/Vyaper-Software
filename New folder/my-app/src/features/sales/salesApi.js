import { apiRequest } from "@/shared/api/apiClient";

function queryString(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  });
  return query.toString();
}

export function listSalesDocuments(type, params, signal) {
  const query = queryString(params);
  return apiRequest(`sales/${encodeURIComponent(type)}${query ? `?${query}` : ""}`, { signal });
}

export function createSalesDocument(type, document, signal) {
  return apiRequest(`sales/${encodeURIComponent(type)}`, { method: "POST", body: document, signal });
}

export function updateSalesDocument(type, id, document, signal) {
  return apiRequest(`sales/${encodeURIComponent(type)}/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: document,
    signal,
  });
}

export function deleteSalesDocument(type, id, signal) {
  return apiRequest(`sales/${encodeURIComponent(type)}/${encodeURIComponent(id)}`, { method: "DELETE", signal });
}

export function cancelSalesDocument(type, id, signal) {
  return apiRequest(`sales/${encodeURIComponent(type)}/${encodeURIComponent(id)}/cancel`, { method: "POST", signal });
}

export function convertSalesDocument(type, id, toType, signal) {
  return apiRequest(`sales/${encodeURIComponent(type)}/${encodeURIComponent(id)}/convert`, {
    method: "POST",
    body: { toType },
    signal,
  });
}
