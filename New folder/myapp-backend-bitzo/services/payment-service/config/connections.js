import mongoose from "mongoose";

// Secondary (cross-service) connection. Use only when this service must READ data owned by another
// service; prefer calling that service's /internal API. Example: getConnection("AUTH_DB_URI", "auth-service").
const cache = {};
export function getConnection(envVarName, label) {
  const uri = process.env[envVarName];
  if (!uri) throw new Error(`${envVarName} is not set (needed for the ${label} database).`);
  if (!cache[envVarName]) cache[envVarName] = mongoose.createConnection(uri);
  return cache[envVarName];
}
