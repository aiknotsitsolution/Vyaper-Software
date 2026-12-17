import { startService } from "@vyapar/shared";
import { purchaseRoutes } from "./routes/index.js";

startService({
  name: "purchase-service",
  port: 5006,
  dbName: process.env.DB_NAME || "vyapar_purchase",
  routes: (app) => app.use("/purchases", purchaseRoutes()),
}).catch((error) => { console.error(error); process.exit(1); });
