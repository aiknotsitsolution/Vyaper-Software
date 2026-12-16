import { apiRequest } from "@/shared/api/apiClient";

export function sendOtp(payload, signal) {
  return apiRequest("auth/otp/send", { method: "POST", body: payload, signal });
}

export function verifyOtp(payload, signal) {
  return apiRequest("auth/otp/verify", { method: "POST", body: payload, signal });
}

export function getSession(token, signal) {
  return apiRequest("auth/session", { token, signal });
}

export function logout(token, signal) {
  return apiRequest("auth/logout", { method: "POST", token, signal });
}
