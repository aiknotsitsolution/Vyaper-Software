import { apiRequest } from "@/shared/api/apiClient";

const sessionRequests = new Map();

export function sendOtp(payload, signal) {
  return apiRequest("auth/otp/send", { method: "POST", body: payload, signal });
}

export function verifyOtp(payload, signal) {
  return apiRequest("auth/otp/verify", { method: "POST", body: payload, signal });
}

export function getSession(token, signal) {
  const existing = sessionRequests.get(token);
  if (existing) return existing;

  const controller = new AbortController();
  const request = apiRequest("auth/session", { token, signal: controller.signal })
    .finally(() => {
      if (sessionRequests.get(token) === request) sessionRequests.delete(token);
    });
  sessionRequests.set(token, request);
  if (!signal) return request;
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      const error = new Error("The session request was aborted.");
      error.name = "AbortError";
      reject(error);
    };
    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener("abort", onAbort, { once: true });
    request.then(resolve, reject).finally(() => signal.removeEventListener("abort", onAbort));
  });
}

export function logout(token, signal) {
  return apiRequest("auth/logout", { method: "POST", token, signal });
}
