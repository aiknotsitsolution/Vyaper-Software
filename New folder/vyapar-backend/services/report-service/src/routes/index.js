import express from "express";
import { badRequest, requireAuth, requireBusiness } from "@vyapar/shared";
import { reportController } from "../controllers/index.js";

const guard = [requireAuth, requireBusiness];

export function reportRoutes() {
  const router = express.Router();
  const controller = reportController();
  router.use(guard);
  router.get("/dashboard", controller.dashboard);
  router.get("/sales-trend", controller.salesTrend);
  router.get("/purchase-trend", controller.purchaseTrend);
  router.get("/gst-summary", controller.gstSummary);
  router.use((req, _res, next) => next(badRequest(`Unknown report: ${req.path}`)));
  return router;
}
