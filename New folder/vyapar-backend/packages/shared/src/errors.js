import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.details = details;
  }
}

export const badRequest = (message, details) => new HttpError(400, message, details);
export const unauthorized = (message = "Authentication required.") => new HttpError(401, message);
export const forbidden = (message = "You do not have permission to do this.") => new HttpError(403, message);
export const notFound = (message = "Not found.") => new HttpError(404, message);
export const conflict = (message) => new HttpError(409, message);

export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function notFoundHandler(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

// The frontend reads `message` (then `detail`/`title`) from error bodies.
export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
    const first = details[0];
    const message = first ? (first.path ? `${first.path}: ${first.message}` : first.message) : "Validation failed.";
    return res.status(400).json({ message, details });
  }
  if (err?.name === "ValidationError" && err.errors) {
    const details = Object.values(err.errors).map((e) => ({ path: e.path, message: e.message }));
    return res.status(400).json({ message: details[0]?.message || "Validation failed.", details });
  }
  if (err?.name === "CastError") return res.status(400).json({ message: `Invalid value for ${err.path}.` });
  if (err?.code === 11000) return res.status(409).json({ message: "A record with the same unique value already exists." });
  if (err?.type === "entity.parse.failed") return res.status(400).json({ message: "Request body is not valid JSON." });
  if (err?.type === "entity.too.large") return res.status(413).json({ message: "Request body is too large." });
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.message, ...(err.details ? { details: err.details } : {}) });
  }
  console.error(`[${req.method} ${req.originalUrl}]`, err);
  return res.status(500).json({ message: "Internal server error." });
}
