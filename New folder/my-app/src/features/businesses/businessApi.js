import { apiRequest } from "@/shared/api/apiClient";

export function getBusinesses(token, signal) {
  return apiRequest("businesses", { token, signal });
}

export function createBusiness(business, token, signal) {
  return apiRequest("businesses", { method: "POST", body: business, token, signal });
}
