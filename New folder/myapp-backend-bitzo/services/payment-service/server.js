import { startService } from "@myapp/shared";
import { serviceConfig } from "./config/index.js";
import { validateServiceEnv } from "./config/validateEnv.js";
import { paymentRoutes } from "./routes/index.js";

validateServiceEnv();

startService({
  name: serviceConfig.name,
  port: serviceConfig.port,
  dbName: serviceConfig.dbName,
  routes: (app) => app.use(serviceConfig.mount, paymentRoutes()),
}).catch((error) => { console.error(error); process.exit(1); });
