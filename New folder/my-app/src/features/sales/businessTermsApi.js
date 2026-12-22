import { apiRequest } from "@/shared/api/apiClient";

export function listBusinessTerms(businessId, signal) {
  return apiRequest(`businesses/${encodeURIComponent(businessId)}/terms`, { signal });
}

export function createBusinessTerm(businessId, term, signal) {
  return apiRequest(`businesses/${encodeURIComponent(businessId)}/terms`, {
    method: "POST",
    body: term,
    signal,
  });
}

export function updateBusinessTerm(businessId, termId, term, signal) {
  return apiRequest(`businesses/${encodeURIComponent(businessId)}/terms/${encodeURIComponent(termId)}`, {
    method: "PUT",
    body: term,
    signal,
  });
}

export function deleteBusinessTerm(businessId, termId, signal) {
  return apiRequest(`businesses/${encodeURIComponent(businessId)}/terms/${encodeURIComponent(termId)}`, {
    method: "DELETE",
    signal,
  });
}
