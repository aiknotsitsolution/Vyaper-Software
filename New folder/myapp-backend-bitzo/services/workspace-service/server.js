import { startService } from "@myapp/shared";
import { serviceConfig } from "./config/index.js";
import { validateServiceEnv } from "./config/validateEnv.js";
import { workspaceRoutes } from "./routes/index.js";

validateServiceEnv();

startService({
  name: serviceConfig.name,
  port: serviceConfig.port,
  dbName: serviceConfig.dbName,
  routes: (app) => app.use(serviceConfig.mount, workspaceRoutes()),
}).catch((error) => { console.error(error); process.exit(1); });
