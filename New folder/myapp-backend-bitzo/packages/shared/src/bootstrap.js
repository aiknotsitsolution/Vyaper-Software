import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import mongoose from "mongoose";
import { config, validateEnv } from "./config.js";
import { connectDb } from "./db.js";
import { errorHandler, notFoundHandler } from "./errors.js";

export function createApp({ name, routes, jsonLimit = "2mb" }) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(express.json({ limit: jsonLimit }));
  if (process.env.NODE_ENV !== "test") app.use(morgan(config.isProd ? "combined" : "dev"));
  app.get("/health", (_req, res) => res.json({ service: name, status: "ok", db: mongoose.connection.readyState === 1 }));
  routes(app);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

export async function startService({ name, port, dbName, routes, onReady, jsonLimit }) {
  validateEnv();
  const app = createApp({ name, routes, jsonLimit });
  await connectDb(dbName);
  if (onReady) await onReady();
  const listenPort = Number(process.env.PORT) || port;
  const server = app.listen(listenPort, () => console.log(`[${name}] listening on :${listenPort}`));
  const shutdown = async (signal) => {
    console.log(`[${name}] ${signal} received, shutting down`);
    server.close(async () => { await mongoose.disconnect(); process.exit(0); });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
  return { app, server };
}
