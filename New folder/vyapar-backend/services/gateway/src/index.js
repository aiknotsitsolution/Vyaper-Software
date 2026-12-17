import crypto from "node:crypto";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import morgan from "morgan";
import { createProxyMiddleware } from "http-proxy-middleware";
import { bearerToken, config, errorHandler, internalRequest, notFoundHandler, unauthorized, validateEnv } from "@vyapar/shared";

validateEnv();

const PORT = Number(process.env.PORT) || 5000;
const PREFIX = "/api/v1";

const ROUTES = {
  auth: config.urls.auth,
  businesses: config.urls.business,
  parties: config.urls.party,
  items: config.urls.inventory,
  sales: config.urls.sales,
  purchases: config.urls.purchase,
  finance: config.urls.finance,
  reports: config.urls.report,
};
const PUBLIC = new Set([`POST ${PREFIX}/auth/otp/send`, `POST ${PREFIX}/auth/otp/verify`]);

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet());
app.use(cors({
  origin: config.corsOrigins,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Authorization", "Content-Type", "x-business-id"],
  maxAge: 600,
}));
app.use(morgan(config.isProd ? "combined" : "dev"));
app.use(rateLimit({
  windowMs: 60_000, max: Number(process.env.RATE_LIMIT_PER_MINUTE) || 600, standardHeaders: true, legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ message: "Too many requests. Please slow down." }),
}));

app.get("/health", async (_req, res) => {
  const checks = await Promise.all(Object.entries(ROUTES).map(async ([name, url]) => {
    try {
      const response = await fetch(`${url}/health`, { signal: AbortSignal.timeout(2000) });
      return [name, response.ok ? "up" : "down"];
    } catch { return [name, "down"]; }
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

// Token check (signature + revocation) before anything is proxied.
const seen = new Map(); // sha256(token) -> expiry; short TTL so logouts take effect quickly
const sha = (value) => crypto.createHash("sha256").update(value).digest("hex");
app.use(async (req, res, next) => {
  try {
    if (!req.path.startsWith(`${PREFIX}/`) || req.method === "OPTIONS" || PUBLIC.has(`${req.method} ${req.path}`)) return next();
    const token = bearerToken(req);
    if (!token) throw unauthorized();
    const key = sha(token);
    // Drop the cached "valid" flag once the logout response is sent (not before: this very request would re-cache it).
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
for (const [name, target] of Object.entries(ROUTES)) {
  app.use(createProxyMiddleware({
    target,
    changeOrigin: true,
    xfwd: true,
    pathFilter: `${PREFIX}/${name}`,
    pathRewrite: (path) => path.slice(PREFIX.length),
    proxyTimeout: 30_000,
    on: {
      error: (error, _req, res) => {
        console.error(`[gateway] ${name} upstream error:`, error.message);
        if (res.writeHead && !res.headersSent) {
          res.writeHead(502, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ message: "The service is temporarily unavailable. Please try again." }));
        }
      },
    },
  }));
}

app.use(notFoundHandler);
app.use(errorHandler);

const server = app.listen(PORT, () => console.log(`[gateway] listening on :${PORT} (api prefix ${PREFIX})`));
for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => server.close(() => process.exit(0)));
