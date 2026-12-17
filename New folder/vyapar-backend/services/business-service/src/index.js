import { startService } from "@vyapar/shared";
import { businessRoutes } from "./routes/index.js";

startService({
  name: "business-service",
  port: 5002,
  dbName: process.env.DB_NAME || "vyapar_business",
  routes: (app) => app.use("/businesses", businessRoutes()),
}).catch((error) => { console.error(error); process.exit(1); });
