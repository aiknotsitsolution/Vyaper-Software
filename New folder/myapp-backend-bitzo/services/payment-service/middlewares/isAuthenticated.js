// Verifies the Bearer JWT and sets req.user = { id, sessionId, token }.
export { requireAuth as isAuthenticated, requireAuth } from "@myapp/shared";
