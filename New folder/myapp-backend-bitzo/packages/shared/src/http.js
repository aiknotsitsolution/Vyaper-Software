import { config } from "./config.js";
import { HttpError } from "./errors.js";

// Calls another microservice's /internal endpoints.
export async function internalRequest(baseUrl, path, { method = "GET", body, timeoutMs = 5000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { "content-type": "application/json", "x-internal-key": config.internalKey },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await response.text();
    let data = null;
    if (text) {
      try { data = JSON.parse(text); } catch { data = text; }
    }
    if (!response.ok) {
      const message = (data && data.message) || `Upstream service call failed (${response.status}).`;
      throw new HttpError(response.status >= 500 ? 502 : response.status, message);
    }
    return data;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(503, `A required service is unavailable (${baseUrl}).`);
  } finally {
    clearTimeout(timer);
  }
}
