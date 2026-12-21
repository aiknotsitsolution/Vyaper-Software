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
    return next(unauthorized("Your session is no longer valid. Please sign in again."));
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

// Resolves the workspace from the `x-workspace-id` header and checks that the caller is a member.
export async function requireWorkspace(req, _res, next) {
  try {
    const workspaceId = String(req.headers["x-workspace-id"] || req.query.workspaceId || "");
    if (!mongoose.isValidObjectId(workspaceId)) {
      throw new HttpError(400, "Select a workspace first (x-workspace-id header is required).");
    }
    const key = `${req.user.id}:${workspaceId}`;
    let membership = membershipCache.get(key);
    if (!membership) {
      try {
        membership = await internalRequest(
          config.urls.workspace,
          `/workspaces/internal/membership?userId=${req.user.id}&workspaceId=${workspaceId}`,
        );
      } catch (error) {
        if (error instanceof HttpError && error.status === 404) throw forbidden("You do not have access to this workspace.");
        throw error;
      }
      membershipCache.set(key, membership);
    }
    req.workspaceId = workspaceId;
    req.role = membership.role;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireWrite(req, _res, next) {
  if (req.role === "viewer") return next(forbidden("Your role is read-only for this workspace."));
  return next();
}

export function requireRole(...roles) {
  return (req, _res, next) => (roles.includes(req.role) ? next() : next(forbidden()));
}
