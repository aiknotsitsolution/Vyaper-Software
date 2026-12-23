import { apiRequest } from "@/shared/api/apiClient";

export function getGoogleProfileSetup(businessId, signal) {
  return apiRequest(`businesses/${encodeURIComponent(businessId)}/google-profile`, { signal });
}

export function saveGoogleProfileSetup(businessId, setup, signal) {
  return apiRequest(`businesses/${encodeURIComponent(businessId)}/google-profile`, {
    method: "PATCH",
    body: setup,
    signal,
  });
}

export function startGoogleProfileOAuth(businessId, signal) {
  return apiRequest(`businesses/${encodeURIComponent(businessId)}/google-profile/oauth/start`, {
    method: "POST",
    signal,
  });
}

export function completeGoogleProfileOAuth(businessId, code, state, signal) {
  return apiRequest(`businesses/${encodeURIComponent(businessId)}/google-profile/oauth/callback`, {
    method: "POST",
    body: { code, state },
    signal,
  });
}
