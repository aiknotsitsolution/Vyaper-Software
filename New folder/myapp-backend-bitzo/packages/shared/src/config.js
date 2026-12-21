import dotenv from "dotenv";
import dns from "node:dns";
import { isIP } from "node:net";
import { fileURLToPath } from "node:url";

// `npm run dev -w <service>` runs with the service folder as cwd, so also look for the repo-root .env.
dotenv.config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)) });
dotenv.config();

const dnsServers = (process.env.DNS_SERVERS || "").split(",").map((s) => s.trim()).filter(Boolean);
if (dnsServers.length) {
  const invalid = dnsServers.find((s) => !isIP(s) || s === "0.0.0.0");
  if (invalid) throw new Error(`DNS_SERVERS contains an invalid resolver address: ${invalid}`);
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
    .split(",").map((o) => o.trim()).filter(Boolean),
  urls: {
    auth: process.env.AUTH_URL || "http://127.0.0.1:5001",
    workspace: process.env.WORKSPACE_URL || "http://127.0.0.1:5002",
    contact: process.env.CONTACT_URL || "http://127.0.0.1:5003",
    catalog: process.env.CATALOG_URL || "http://127.0.0.1:5004",
    order: process.env.ORDER_URL || "http://127.0.0.1:5005",
    payment: process.env.PAYMENT_URL || "http://127.0.0.1:5006",
    report: process.env.REPORT_URL || "http://127.0.0.1:5007",
  },
};

export function validateEnv(mongoUri = config.mongoUri) {
  const scheme = mongoUri.split(":")[0];
  if (!["mongodb", "mongodb+srv"].includes(scheme)) {
    throw new Error("MONGO_URI must use the mongodb:// or mongodb+srv:// scheme.");
  }
  if (scheme === "mongodb+srv") {
    const authority = mongoUri.slice(scheme.length + 3).split(/[/?#]/, 1)[0];
    if ((authority.match(/@/g) || []).length > 1) {
      throw new Error("MONGO_URI credentials must percent-encode reserved characters (for example, @ as %40).");
    }
    let hostname;
    try {
      hostname = new URL(mongoUri).hostname;
    } catch {
      throw new Error("MONGO_URI must be a valid MongoDB SRV URI.");
    }
    if (!hostname.includes(".")) {
      throw new Error("MONGO_URI must use the full DNS hostname from your MongoDB provider, not a bare host value.");
    }
  }
}
