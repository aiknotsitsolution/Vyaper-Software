import express from "express";
import { crudRouter } from "@myapp/shared";
import { requireAuth } from "../middlewares/isAuthenticated.js";
import { requireInternal } from "../middlewares/requireInternal.js";
import { requireWorkspace, requireWrite } from "../middlewares/requireWorkspace.js";
import { paymentCrudConfig, summary } from "../controller/paymentController.js";
import { createRazorpayOrder, verifyRazorpayPayment } from "../controller/razorpayController.js";
import {
  adjustBankAccount, adjustCash, createFinanceRecord, deleteFinanceRecord, listFinanceRecords,
  financeSummary, transferFunds, updateFinanceRecord,
} from "../controller/financeController.js";

export function paymentRoutes() {
  const router = express.Router();
  const internal = express.Router();
  router.use("/internal", internal);

  internal.use(requireInternal);
  internal.get("/summary", summary);
  internal.get("/finance/summary", financeSummary);

  router.use(requireAuth, requireWorkspace);
  router.post("/razorpay/order", requireWrite, createRazorpayOrder);
  router.post("/razorpay/verify", requireWrite, verifyRazorpayPayment);
  router.post("/bank-accounts/transfer", requireWrite, transferFunds);
  router.post("/bank-accounts/:id/adjust", requireWrite, adjustBankAccount);
  router.post("/cash/adjust", requireWrite, adjustCash);
  router.get("/:resource", listFinanceRecords);
  router.post("/:resource", requireWrite, createFinanceRecord);
  router.patch("/:resource/:id", requireWrite, updateFinanceRecord);
  router.delete("/:resource/:id", requireWrite, deleteFinanceRecord);
  router.use(crudRouter(paymentCrudConfig));
  return router;
}
