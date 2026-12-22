import express from "express";
import { crudRouter } from "@myapp/shared";
import { requireAuth } from "../middlewares/isAuthenticated.js";
import { requireInternal } from "../middlewares/requireInternal.js";
import { requireWorkspace } from "../middlewares/requireWorkspace.js";
import { applyPayment, getInternalOrder, orderCrudConfig, summary } from "../controller/orderController.js";
import { applyDocumentPayment, documentList, documentPartyLedger, documentRoutes, documentSummary } from "../controller/documentController.js";

export function orderRoutes() {
  const router = express.Router();
  const internal = express.Router();
  router.use("/internal", internal);

  internal.use(requireInternal);
  internal.get("/documents/summary", documentSummary);
  internal.get("/documents/list", documentList);
  internal.get("/documents/party-ledger", documentPartyLedger);
  internal.post("/documents/:id/payment", applyDocumentPayment);
  internal.get("/summary", summary);
  internal.get("/:id", getInternalOrder);
  internal.post("/:id/payment", applyPayment);

  router.use("/sales", requireAuth, requireWorkspace, documentRoutes("sale"));
  router.use("/purchases", requireAuth, requireWorkspace, documentRoutes("purchase"));
  router.use(crudRouter(orderCrudConfig));
  return router;
}
