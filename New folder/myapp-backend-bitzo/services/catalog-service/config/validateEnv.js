// Service-specific required env vars (shared checks like MONGO_URI scheme run in startService).
const REQUIRED_VARS = [];

export function validateServiceEnv() {
  const missing = REQUIRED_VARS.filter((n) => !process.env[n]);
  if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
}
