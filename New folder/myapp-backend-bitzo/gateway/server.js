import crypto from "node:crypto";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import morgan from "morgan";
import { createProxyMiddleware } from "http-proxy-middleware";
import { bearerToken, config, errorHandler, internalRequest, notFoundHandler, unauthorized, validateEnv } from "@myapp/shared";

validateEnv();

const PORT = Number(process.env.PORT) || 5000;
const PREFIX = "/api/v1";

// /api/v1/<name>/...  ->  <service>/<name>/...
const ROUTES = [
  { service: "auth", target: config.urls.auth, prefixes: ["auth"] },
  { service: "workspace", target: config.urls.workspace, prefixes: ["workspaces", "businesses"] },
  { service: "contact", target: config.urls.contact, prefixes: ["contacts", "parties"] },
  { service: "catalog", target: config.urls.catalog, prefixes: ["items"] },
  { service: "order", target: config.urls.order, prefixes: ["orders", "sales", "purchases"] },
  { service: "payment", target: config.urls.payment, prefixes: ["payments", "finance"] },
  { service: "report", target: config.urls.report, prefixes: ["reports"] },
];
const PUBLIC = new Set([
  `POST ${PREFIX}/auth/register`,
  `POST ${PREFIX}/auth/login`,
  `POST ${PREFIX}/auth/otp/send`,
  `POST ${PREFIX}/auth/otp/verify`,
]);

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet());
app.use(cors({
  origin: config.corsOrigins,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Authorization", "Content-Type", "x-workspace-id", "x-business-id"],
  maxAge: 600,
}));
app.use(morgan(config.isProd ? "combined" : "dev"));
app.use(rateLimit({
  windowMs: 60_000, max: Number(process.env.RATE_LIMIT_PER_MINUTE) || 600, standardHeaders: true, legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ message: "Too many requests. Please slow down." }),
}));

app.get("/health", async (_req, res) => {
  const checks = await Promise.all(ROUTES.map(async ({ service, target }) => {
    try {
      const response = await fetch(`${target}/health`, { signal: AbortSignal.timeout(2000) });
      return [service, response.ok ? "up" : "down"];
    } catch { return [service, "down"]; }
  }));
  const services = Object.fromEntries(checks);
  res.status(Object.values(services).every((s) => s === "up") ? 200 : 503).json({ gateway: "up", services });
});

// Internal service-to-service endpoints must never be reachable from the internet.
app.use((req, res, next) => {
  let path = req.path;
  try { path = decodeURIComponent(req.path); } catch { return res.status(400).json({ message: "Bad request path." }); }
  delete req.headers["x-internal-key"];
  if (/(^|\/)internal(\/|$)/i.test(path)) return res.status(404).json({ message: "Not found." });
  return next();
});

// Token check (signature + revoked sessions) before anything is proxied.
const seen = new Map(); // sha256(token) -> expiry; short TTL so logouts take effect quickly
const sha = (value) => crypto.createHash("sha256").update(value).digest("hex");
app.use(async (req, res, next) => {
  try {
    if (!req.path.startsWith(`${PREFIX}/`) || req.method === "OPTIONS" || PUBLIC.has(`${req.method} ${req.path}`)) return next();
    const token = bearerToken(req);
    if (!token) throw unauthorized();
    const key = sha(token);
    if (req.method === "POST" && req.path === `${PREFIX}/auth/logout`) res.on("finish", () => seen.delete(key));
    if ((seen.get(key) || 0) > Date.now()) return next();
    const result = await internalRequest(config.urls.auth, "/auth/internal/introspect", { method: "POST", body: { token } });
    if (!result?.active) throw unauthorized("Your session has expired. Please sign in again.");
    if (seen.size > 10_000) seen.clear();
    seen.set(key, Date.now() + 15_000);
    return next();
  } catch (error) {
    return next(error);
  }
});

// NOTE: no body parser here - request bodies are streamed straight through to the services.
for (const { service, target, prefixes } of ROUTES) {
  app.use(createProxyMiddleware({
    target,
    changeOrigin: true,
    xfwd: true,
    pathFilter: prefixes.map((prefix) => `${PREFIX}/${prefix}`),
    pathRewrite: (path) => {
      const servicePath = path.slice(PREFIX.length);
      const prefix = servicePath.slice(1).split(/[/?]/, 1)[0];
      const internalPrefix = {
        businesses: "workspaces",
        parties: "contacts",
        sales: "orders/sales",
        purchases: "orders/purchases",
        finance: "payments",
      }[prefix] || prefix;
      return `/${internalPrefix}${servicePath.slice(prefix.length + 1)}`;
    },
    on: {
      proxyReq: (proxyReq, req) => {
        if (req.headers["x-business-id"] && !req.headers["x-workspace-id"]) {
          proxyReq.setHeader("x-workspace-id", req.headers["x-business-id"]);
        }
      },
      error: (error, _req, res) => {
        console.error(`[gateway] ${service} upstream error:`, error.message);
        if (res.writeHead && !res.headersSent) {
          res.writeHead(502, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ message: "The service is temporarily unavailable. Please try again." }));
        }
      },
    },
    proxyTimeout: 30_000,
  }));
}

app.use(notFoundHandler);
app.use(errorHandler);

const server = app.listen(PORT, () => console.log(`[gateway] listening on :${PORT} (api prefix ${PREFIX})`));
for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => server.close(() => process.exit(0)));
