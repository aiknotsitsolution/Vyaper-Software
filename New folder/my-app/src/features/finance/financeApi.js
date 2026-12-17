import { apiRequest } from "@/shared/api/apiClient";

function queryString(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  });
  return query.toString();
}

export function listFinanceRecords(resource, params, signal) {
  const query = queryString(params);
  return apiRequest(`finance/${resource}${query ? `?${query}` : ""}`, { signal });
}

export function createFinanceRecord(resource, record, signal) {
  return apiRequest(`finance/${resource}`, { method: "POST", body: record, signal });
}

export function updateFinanceRecord(resource, id, record, signal) {
  return apiRequest(`finance/${resource}/${encodeURIComponent(id)}`, { method: "PATCH", body: record, signal });
}

export function deleteFinanceRecord(resource, id, signal) {
  return apiRequest(`finance/${resource}/${encodeURIComponent(id)}`, { method: "DELETE", signal });
}

export function adjustBankAccount(id, adjustment, signal) {
  return apiRequest(`finance/bank-accounts/${encodeURIComponent(id)}/adjust`, {
    method: "POST",
    body: adjustment,
    signal,
  });
}

export function transferFunds(transfer, signal) {
  return apiRequest("finance/bank-accounts/transfer", { method: "POST", body: transfer, signal });
}

export function adjustCash(adjustment, signal) {
  return apiRequest("finance/cash/adjust", { method: "POST", body: adjustment, signal });
}
