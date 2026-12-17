import express from "express";
import { requireAuth, requireBusiness, requireInternal, requireWrite } from "@vyapar/shared";
import { purchaseController } from "../controllers/index.js";

export function purchaseRoutes() {
  const router = express.Router();
  const internal = express.Router();
  const api = express.Router();

  router.use("/internal", internal);
  router.use(api);

  api.use(requireAuth, requireBusiness);
  api.get("/:slug", purchaseController.list);
  api.get("/:slug/:id", purchaseController.get);
  api.post("/:slug", requireWrite, purchaseController.create);
  api.put("/:slug/:id", requireWrite, purchaseController.update);
  api.delete("/:slug/:id", requireWrite, purchaseController.remove);
  api.post("/:slug/:id/cancel", requireWrite, purchaseController.cancel);
  api.post("/:slug/:id/retry-effects", requireWrite, purchaseController.retryEffects);
  api.post("/:slug/:id/convert", requireWrite, purchaseController.convert);

  internal.use(requireInternal);
  internal.get("/documents/:id", purchaseController.getInternalDocument);
  internal.post("/documents/:id/payments", purchaseController.recordPayment);
  internal.get("/summary", purchaseController.summary);
  internal.get("/trend", purchaseController.trend);
  internal.get("/party/:partyId", purchaseController.getPartyDocuments);

  return router;
}
