import express from "express";
import { crudRouter } from "@myapp/shared";
import { requireAuth } from "../middlewares/isAuthenticated.js";
import { requireInternal } from "../middlewares/requireInternal.js";
import { requireWorkspace, requireWrite } from "../middlewares/requireWorkspace.js";
import {
  adjustStock, bulkUpdateItems, categoryCrudConfig, createUnit, deleteUnit, getInternalItem, getItemImages,
  importItems, internalAdjustStock, internalStockSummary, itemCrudConfig, itemLedger, listUnits, lowStock, updateUnit,
} from "../controller/catalogController.js";

export function catalogRoutes() {
  const router = express.Router();
  const internal = express.Router();
  router.use("/internal", internal);

  internal.use(requireInternal);
  internal.get("/summary", internalStockSummary);
  internal.post("/:id/stock", internalAdjustStock);
  internal.get("/:id", getInternalItem);

  router.use(requireAuth, requireWorkspace);
  router.use("/categories", crudRouter(categoryCrudConfig));
  router.get("/units", listUnits);
  router.post("/units", requireWrite, createUnit);
  router.patch("/units/:id", requireWrite, updateUnit);
  router.delete("/units/:id", requireWrite, deleteUnit);
  router.get("/images", getItemImages);
  router.get("/low-stock", lowStock);
  router.post("/import", requireWrite, importItems);
  router.patch("/bulk", requireWrite, bulkUpdateItems);
  router.get("/:id/ledger", itemLedger);
  router.post("/:id/adjust", requireWrite, adjustStock);
  router.post("/:id/stock", requireWrite, adjustStock);
  router.use(crudRouter(itemCrudConfig));
  return router;
}
