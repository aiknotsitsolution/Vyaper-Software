import { startService } from "@vyapar/shared";
import { reportRoutes } from "./routes/index.js";

startService({
  name: "report-service",
  port: 5008,
  dbName: process.env.DB_NAME || "vyapar_reports",
  routes: (app) => app.use("/reports", reportRoutes()),
}).catch((error) => { console.error(error); process.exit(1); });
