import { startService } from "@vyapar/shared";
import { inventoryRoutes } from "./routes/index.js";

startService({
  name: "inventory-service",
  port: 5004,
  dbName: process.env.DB_NAME || "vyapar_inventory",
  routes: (app) => app.use("/items", inventoryRoutes()),
}).catch((error) => { console.error(error); process.exit(1); });
