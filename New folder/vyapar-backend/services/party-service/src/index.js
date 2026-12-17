import { startService } from "@vyapar/shared";
import { partyRoutes } from "./routes/index.js";

startService({
  name: "party-service",
  port: 5003,
  dbName: process.env.DB_NAME || "vyapar_party",
  routes: (app) => app.use("/parties", partyRoutes()),
}).catch((error) => { console.error(error); process.exit(1); });
