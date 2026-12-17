import dotenv from "dotenv";
import dns from "node:dns";
import { isIP } from "node:net";
import { fileURLToPath } from "node:url";

// `npm run dev -w <service>` runs with the service folder as cwd, so also look for the repo-root .env.
dotenv.config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)) });
dotenv.config();

const dnsServers = (process.env.DNS_SERVERS || "8.8.8.8,1.1.1.1").split(",").map((server) => server.trim()).filter(Boolean);
if (dnsServers.length) {
  const invalidServer = dnsServers.find((server) => !isIP(server) || server === "0.0.0.0");
  if (invalidServer) {
    throw new Error(`DNS_SERVERS contains an invalid resolver address: ${invalidServer}`);
  }
  dns.setServers(dnsServers);
}

const isProd = process.env.NODE_ENV === "production";

function secret(name, devDefault) {
  const value = process.env[name];
  if (value) {
    if (isProd && /change-me/i.test(value)) throw new Error(`${name} still has the placeholder value - generate a real secret (openssl rand -hex 32)`);
    return value;
  }
  if (isProd) throw new Error(`${name} must be set when NODE_ENV=production`);
  return devDefault;
}

export const config = {
  env: process.env.NODE_ENV || "development",
  isProd,
  mongoUri: process.env.MONGO_URI || "mongodb://127.0.0.1:27017",
  jwtSecret: secret("JWT_SECRET", "dev-only-jwt-secret-change-me"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  internalKey: secret("INTERNAL_API_KEY", "dev-only-internal-key-change-me"),
  corsOrigins: (process.env.CORS_ORIGINS || "http://localhost:5173,http://127.0.0.1:5173")
    .split(",").map((origin) => origin.trim()).filter(Boolean),
  urls: {
    auth: process.env.AUTH_URL || "http://127.0.0.1:5001",
    business: process.env.BUSINESS_URL || "http://127.0.0.1:5002",
    party: process.env.PARTY_URL || "http://127.0.0.1:5003",
    inventory: process.env.INVENTORY_URL || "http://127.0.0.1:5004",
    sales: process.env.SALES_URL || "http://127.0.0.1:5005",
    purchase: process.env.PURCHASE_URL || "http://127.0.0.1:5006",
    finance: process.env.FINANCE_URL || "http://127.0.0.1:5007",
    report: process.env.REPORT_URL || "http://127.0.0.1:5008",
  },
};

export function validateEnv() {
  const mongoScheme = config.mongoUri.split(":")[0];
  if (!["mongodb", "mongodb+srv"].includes(mongoScheme)) {
    throw new Error("MONGO_URI must use the mongodb:// or mongodb+srv:// scheme.");
  }

  if (process.env.SMTP_HOST) {
    const port = Number(process.env.SMTP_PORT || 587);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error("SMTP_PORT must be a valid TCP port.");
    }
    if ((process.env.SMTP_USER && !process.env.SMTP_PASS) || (!process.env.SMTP_USER && process.env.SMTP_PASS)) {
      throw new Error("Set both SMTP_USER and SMTP_PASS, or leave both empty.");
    }
    if (port === 465 && process.env.SMTP_SECURE !== "true") {
      throw new Error("SMTP_SECURE must be true when SMTP_PORT is 465.");
    }
  }
}
