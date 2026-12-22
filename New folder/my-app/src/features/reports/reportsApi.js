import { apiRequest } from "@/shared/api/apiClient";

function queryString(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  });
  return query.toString();
}

export function getDashboardSummary(params, signal) {
  const query = queryString(params);
  return apiRequest(`reports/dashboard${query ? `?${query}` : ""}`, { signal });
}

export function getSalesTrend(params, signal) {
  const query = queryString(params);
  return apiRequest(`reports/sales-trend${query ? `?${query}` : ""}`, { signal });
}

export function getPurchaseTrend(params, signal) {
  const query = queryString(params);
  return apiRequest(`reports/purchase-trend${query ? `?${query}` : ""}`, { signal });
}

export function getGstSummary(params, signal) {
  const query = queryString(params);
  return apiRequest(`reports/gst-summary${query ? `?${query}` : ""}`, { signal });
}

export function getReportDetails(params, signal) {
  const query = queryString(params);
  return apiRequest(`reports/details${query ? `?${query}` : ""}`, { signal });
}
