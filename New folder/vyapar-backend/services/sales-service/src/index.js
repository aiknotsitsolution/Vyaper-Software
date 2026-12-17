import { startService } from "@vyapar/shared";
import { salesRoutes } from "./routes/index.js";

startService({
  name: "sales-service",
  port: 5005,
  dbName: process.env.DB_NAME || "vyapar_sales",
  routes: (app) => app.use("/sales", salesRoutes()),
}).catch((error) => { console.error(error); process.exit(1); });
