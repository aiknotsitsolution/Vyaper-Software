import mongoose from "mongoose";
import { z } from "zod";
import {
  asyncHandler, badRequest, computeTotals, moneyReq, nextSequence, notFound,
  objectId, optDate, optId, reqText, round2, text,
} from "@myapp/shared";
import { Order } from "../models/index.js";
import { assertContactExists } from "../services/contactClient.js";

const lineSchema = z.object({
  itemId: optId,
  name: reqText("Line name"),
  qty: z.coerce.number().positive("Quantity must be greater than 0."),
  price: moneyReq,
  taxRate: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.coerce.number().min(0).max(100).optional()),
});

const orderSchema = z.object({
  contactId: objectId,
  status: z.enum(["draft", "confirmed", "cancelled"]).optional(),
  lines: z.array(lineSchema).min(1, "Add at least one line.").max(200),
  dueDate: optDate,
  notes: text(500),
});

export const orderCrudConfig = {
  Model: Order,
  createSchema: orderSchema,
  filterFields: ["status", "contactId"],
  dateField: "createdAt",
  hooks: {
    async beforeCreate(req, data) {
      // Make sure the contact really belongs to this workspace (asks contact-service).
      await assertContactExists(req.workspaceId, data.contactId);
      const number = await nextSequence(`${req.workspaceId}:order`);
      return { ...data, ...computeTotals(data.lines), number };
    },
    beforeUpdate(_req, doc, data) {
      if (doc.status === "paid" || doc.status === "cancelled") throw badRequest(`A ${doc.status} order cannot be edited.`);
      if (data.lines) Object.assign(data, computeTotals(data.lines));
    },
    beforeDelete(_req, doc) {
      if (doc.paidAmount > 0) throw badRequest("An order with payments cannot be deleted. Cancel it instead.");
    },
  },
};

// ---------- internal ----------
const inWorkspace = (req) => {
  const id = String(req.query.workspaceId || req.body?.workspaceId || "");
  if (!mongoose.isValidObjectId(id)) throw badRequest("workspaceId is required.");
  return id;
};

export const getInternalOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, workspaceId: inWorkspace(req) });
  if (!order) throw notFound("Order not found.");
  res.json(order.toJSON());
});

// payment-service calls this after a payment is recorded (negative amount = payment removed).
export const applyPayment = asyncHandler(async (req, res) => {
  const amount = z.object({ amount: z.coerce.number().finite() }).parse(req.body).amount;
  const order = await Order.findOne({ _id: req.params.id, workspaceId: inWorkspace(req) });
  if (!order) throw notFound("Order not found.");
  if (order.status === "cancelled") throw badRequest("Cannot take payment for a cancelled order.");
  order.paidAmount = round2(Math.max(0, order.paidAmount + amount));
  if (order.paidAmount >= order.total) order.status = "paid";
  else if (order.status === "paid") order.status = "confirmed";
  await order.save();
  res.json(order.toJSON());
});

export const summary = asyncHandler(async (req, res) => {
  const rows = await Order.aggregate([
    { $match: { workspaceId: new mongoose.Types.ObjectId(inWorkspace(req)), status: { $ne: "cancelled" } } },
    { $group: { _id: null, count: { $sum: 1 }, total: { $sum: "$total" }, paid: { $sum: "$paidAmount" } } },
  ]);
  const r = rows[0] || { count: 0, total: 0, paid: 0 };
  res.json({ count: r.count, total: round2(r.total), paid: round2(r.paid), due: round2(r.total - r.paid) });
});
