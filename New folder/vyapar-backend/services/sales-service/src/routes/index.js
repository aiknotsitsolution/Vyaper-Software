import express from "express";
import { requireAuth, requireBusiness, requireInternal, requireWrite } from "@vyapar/shared";
import { salesController } from "../controllers/index.js";

export function salesRoutes() {
  const router = express.Router();
  const internal = express.Router();
  const api = express.Router();

  router.use("/internal", internal);
  router.use(api);

  api.use(requireAuth, requireBusiness);
  api.get("/:slug", salesController.list);
  api.get("/:slug/:id", salesController.get);
  api.post("/:slug", requireWrite, salesController.create);
  api.put("/:slug/:id", requireWrite, salesController.update);
  api.delete("/:slug/:id", requireWrite, salesController.remove);
  api.post("/:slug/:id/cancel", requireWrite, salesController.cancel);
  api.post("/:slug/:id/retry-effects", requireWrite, salesController.retryEffects);
  api.post("/:slug/:id/convert", requireWrite, salesController.convert);

  internal.use(requireInternal);
  internal.get("/documents/:id", salesController.getInternalDocument);
  internal.post("/documents/:id/payments", salesController.recordPayment);
  internal.get("/summary", salesController.summary);
  internal.get("/trend", salesController.trend);
  internal.get("/party/:partyId", salesController.getPartyDocuments);

  return router;
}
