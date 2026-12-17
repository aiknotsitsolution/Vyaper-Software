import { readAccessToken } from "@/features/auth/authStorage";
import { getActiveBusinessId } from "@/features/businesses/businessStorage";

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function apiRequest(path, { method = "GET", body, token, signal } = {}) {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL || "/api/v1").replace(/\/+$/, "");
  const requestPath = path.replace(/^\/+/, "");
  const headers = new Headers();
  const isPublicAuthRequest = /^auth\/otp\/(?:send|verify)(?:\?|$)/.test(requestPath);
  const accessToken = token ?? (isPublicAuthRequest ? null : readAccessToken());
  const businessId = getActiveBusinessId();

  headers.set("Accept", "application/json");
  if (body !== undefined) headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  if (businessId) headers.set("x-business-id", businessId);

  let response;
  try {
    response = await fetch(`${baseUrl}/${requestPath}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new ApiError("Unable to reach the Vyapar API. Check that the backend is running.");
  }

  const responseText = await response.text();
  let data = null;
  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      data = responseText;
    }
  }

  if (!response.ok) {
    const proxyUnavailable = typeof data === "string"
      && /(?:http proxy error|ECONNREFUSED|ECONNRESET)/i.test(data);
    const message = proxyUnavailable
      ? "The API Gateway is unavailable. Start the backend services and retry."
      : typeof data === "object" && data !== null
        ? data.message || data.detail || data.title
        : data;
    throw new ApiError(message || `The API request failed (${response.status}).`, response.status);
  }

  return data;
}
