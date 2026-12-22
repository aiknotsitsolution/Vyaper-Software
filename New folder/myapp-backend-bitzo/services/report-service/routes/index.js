import express from "express";
import { requireAuth } from "../middlewares/isAuthenticated.js";
import { requireWorkspace } from "../middlewares/requireWorkspace.js";
import { dashboard, gstSummary, purchaseTrend, reportDetails, salesTrend } from "../controller/reportController.js";

export function reportRoutes() {
  const router = express.Router();
  router.use(requireAuth, requireWorkspace);
  router.get("/dashboard", dashboard);
  router.get("/sales-trend", salesTrend);
  router.get("/purchase-trend", purchaseTrend);
  router.get("/gst-summary", gstSummary);
  router.get("/details", reportDetails);
  return router;
}
