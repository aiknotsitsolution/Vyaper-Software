import { startService } from "@vyapar/shared";
import { financeRoutes } from "./routes/index.js";

startService({
  name: "finance-service",
  port: 5007,
  dbName: process.env.DB_NAME || "vyapar_finance",
  routes: (app) => app.use("/finance", financeRoutes()),
}).catch((error) => { console.error(error); process.exit(1); });
