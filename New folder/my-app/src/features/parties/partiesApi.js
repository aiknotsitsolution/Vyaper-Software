import { apiRequest } from "@/shared/api/apiClient";

export function listParties({ q, page = 1, limit = "all" } = {}, signal) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (q) params.set("q", q);
  return apiRequest(`parties?${params}`, { signal });
}

export function createParty(party, signal) {
  return apiRequest("parties", { method: "POST", body: party, signal });
}

export function updateParty(id, party, signal) {
  return apiRequest(`parties/${encodeURIComponent(id)}`, { method: "PATCH", body: party, signal });
}

export function deleteParty(id, signal) {
  return apiRequest(`parties/${encodeURIComponent(id)}`, { method: "DELETE", signal });
}

export function getPartyLedger(id, { page = 1, limit = 50 } = {}, signal) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  return apiRequest(`parties/${encodeURIComponent(id)}/ledger?${params}`, { signal });
}

export function importParties(parties, signal) {
  return apiRequest("parties/import", { method: "POST", body: { parties }, signal });
}
