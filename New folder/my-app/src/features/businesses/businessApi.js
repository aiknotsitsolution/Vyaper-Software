import { apiRequest } from "@/shared/api/apiClient";

export function getBusinesses(token, signal) {
  return apiRequest("businesses", { token, signal });
}

export function createBusiness(business, token, signal) {
  return apiRequest("businesses", { method: "POST", body: business, token, signal });
}

export function updateBusiness(id, business, token, signal) {
  return apiRequest(`businesses/${encodeURIComponent(id)}`, { method: "PATCH", body: business, token, signal });
}

export function setBusinessDefault(id, token, signal) {
  return apiRequest(`businesses/${encodeURIComponent(id)}/default`, { method: "POST", token, signal });
}
