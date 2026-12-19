import mongoose from "mongoose";
import { z } from "zod";
import {
  asyncHandler, badRequest, objectId, optDate, round2, text,
} from "@myapp/shared";
import { Payment } from "../models/index.js";
import { applyToOrder, getOrder } from "../services/orderClient.js";

const paymentSchema = z.object({
  orderId: objectId,
  amount: z.coerce.number({ invalid_type_error: "Enter a valid amount." }).finite().positive("Amount must be greater than 0."),
  method: z.enum(["cash", "upi", "card", "bank"]).optional(),
  paidAt: optDate,
  reference: text(100),
});

export const paymentCrudConfig = {
  Model: Payment,
  createSchema: paymentSchema,
  updateSchema: z.object({ method: z.enum(["cash", "upi", "card", "bank"]).optional(), reference: text(100) }), // amount is immutable
  filterFields: ["orderId", "method"],
  dateField: "paidAt",
  defaultSort: "-paidAt",
  hooks: {
    // Check the order first so a bad orderId never leaves an orphan payment.
    async beforeCreate(req, data) {
      const order = await getOrder(req.workspaceId, data.orderId);
      if (order.status === "cancelled") throw badRequest("Cannot take payment for a cancelled order.");
      if (data.amount > order.dueAmount + 0.001) throw badRequest(`Amount exceeds the due amount (${order.dueAmount}).`);
    },
    afterCreate: (req, doc) => applyToOrder(req.workspaceId, doc.orderId, doc.amount),
    beforeDelete: (req, doc) => applyToOrder(req.workspaceId, doc.orderId, -doc.amount),
  },
};

// ---------- internal ----------
export const summary = asyncHandler(async (req, res) => {
  const workspaceId = String(req.query.workspaceId || "");
  if (!mongoose.isValidObjectId(workspaceId)) throw badRequest("workspaceId is required.");
  const rows = await Payment.aggregate([
    { $match: { workspaceId: new mongoose.Types.ObjectId(workspaceId) } },
    { $group: { _id: "$method", count: { $sum: 1 }, total: { $sum: "$amount" } } },
  ]);
  res.json({
    count: rows.reduce((s, r) => s + r.count, 0),
    total: round2(rows.reduce((s, r) => s + r.total, 0)),
    byMethod: Object.fromEntries(rows.map((r) => [r._id, round2(r.total)])),
  });
});
