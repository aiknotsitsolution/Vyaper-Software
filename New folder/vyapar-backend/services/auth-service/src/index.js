import { startService } from "@vyapar/shared";
import { authRoutes } from "./routes/index.js";
import "./models/index.js";

startService({
  name: "auth-service",
  port: 5001,
  dbName: process.env.DB_NAME || "vyapar_auth",
  routes: (app) => app.use("/auth", authRoutes()),
}).catch((error) => { console.error(error); process.exit(1); });
