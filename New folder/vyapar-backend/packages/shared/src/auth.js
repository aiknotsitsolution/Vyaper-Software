import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { config } from "./config.js";
import { HttpError, forbidden, unauthorized } from "./errors.js";
import { internalRequest } from "./http.js";

export function signAccessToken({ userId, sessionId }) {
  return jwt.sign({ sid: sessionId }, config.jwtSecret, {
    subject: String(userId),
    expiresIn: config.jwtExpiresIn,
    algorithm: "HS256",
  });
}

export function verifyAccessToken(token) {
  return jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] });
}

export function bearerToken(req) {
  const [scheme, token] = String(req.headers.authorization || "").split(" ");
  return scheme?.toLowerCase() === "bearer" && token ? token : null;
}

export function requireAuth(req, _res, next) {
  const token = bearerToken(req);
  if (!token) return next(unauthorized());
  try {
    const payload = verifyAccessToken(token);
    req.user = { id: payload.sub, sessionId: payload.sid, token };
    return next();
  } catch {
    return next(unauthorized("Your session has expired. Please sign in again."));
  }
}

export function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Service-to-service calls carry a shared secret. The gateway never forwards /internal paths.
export function requireInternal(req, _res, next) {
  if (!safeEqual(req.headers["x-internal-key"] || "", config.internalKey)) return next(forbidden());
  return next();
}

class TtlCache {
  constructor(ttlMs, max = 5000) { this.ttl = ttlMs; this.max = max; this.map = new Map(); }
  get(key) {
    const hit = this.map.get(key);
    if (!hit) return undefined;
    if (hit.exp < Date.now()) { this.map.delete(key); return undefined; }
    return hit.value;
  }
  set(key, value) {
    if (this.map.size >= this.max) this.map.delete(this.map.keys().next().value);
    this.map.set(key, { value, exp: Date.now() + this.ttl });
  }
}

const membershipCache = new TtlCache(60_000);

// Resolves the business from the `x-business-id` header and checks that the caller is a member.
export async function requireBusiness(req, _res, next) {
  try {
    const businessId = String(req.headers["x-business-id"] || req.query.businessId || "");
    if (!mongoose.isValidObjectId(businessId)) {
      throw new HttpError(400, "Select a business first (x-business-id header is required).");
    }
    const key = `${req.user.id}:${businessId}`;
    let membership = membershipCache.get(key);
    if (!membership) {
      try {
        membership = await internalRequest(
          config.urls.business,
          `/businesses/internal/membership?userId=${req.user.id}&businessId=${businessId}`,
        );
      } catch (error) {
        if (error instanceof HttpError && error.status === 404) throw forbidden("You do not have access to this business.");
        throw error;
      }
      membershipCache.set(key, membership);
    }
    req.businessId = businessId;
    req.role = membership.role;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireWrite(req, _res, next) {
  if (req.role === "viewer") return next(forbidden("Your role is read-only for this business."));
  return next();
}

export function requireRole(...roles) {
  return (req, _res, next) => (roles.includes(req.role) ? next() : next(forbidden()));
}
