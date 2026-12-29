import crypto from "node:crypto";
import mongoose from "mongoose";
import { z } from "zod";
import { asyncHandler, badRequest } from "@myapp/shared";
import { FinanceRecord } from "../models/index.js";
import { createFinanceRecordData } from "./financeController.js";

const keyId = () => process.env.RAZORPAY_KEY_ID;
const keySecret = () => process.env.RAZORPAY_KEY_SECRET;
const razorpayAuth = () => {
  if (!keyId() || !keySecret()) throw badRequest("Razorpay keys are not configured.");
  return `Basic ${Buffer.from(`${keyId()}:${keySecret()}`).toString("base64")}`;
};

async function razorpayRequest(path, options = {}) {
  const response = await fetch(`https://api.razorpay.com/v1${path}`, {
    ...options,
    headers: {
      Authorization: razorpayAuth(),
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const data = await response.json();
  if (!response.ok) throw badRequest(data?.error?.description || "Razorpay request failed.");
  return data;
}

export const createRazorpayOrder = asyncHandler(async (req, res) => {
  const input = z.object({
    amount: z.coerce.number().finite().positive(),
    partyId: z.string().refine(mongoose.isValidObjectId),
    partyName: z.string().max(160),
    docId: z.string().refine(mongoose.isValidObjectId),
    date: z.string().max(20),
  }).parse(req.body);
  const amount = Math.round(input.amount * 100);
  if (amount < 100) throw badRequest("Minimum Razorpay amount is INR 1.");
  const order = await razorpayRequest("/orders", {
    method: "POST",
    body: JSON.stringify({
      amount,
      currency: "INR",
      receipt: `sale_${input.docId.slice(-12)}`,
      notes: {
        workspaceId: String(req.workspaceId),
        partyId: input.partyId,
        partyName: input.partyName.slice(0, 256),
        docId: input.docId,
        date: input.date,
      },
    }),
  });
  res.status(201).json({
    id: order.id,
    amount: order.amount,
    currency: order.currency,
    keyId: keyId(),
  });
});

export const verifyRazorpayPayment = asyncHandler(async (req, res) => {
  const input = z.object({
    razorpay_order_id: z.string().min(1),
    razorpay_payment_id: z.string().min(1),
    razorpay_signature: z.string().min(1),
  }).parse(req.body);
  if (!keySecret()) throw badRequest("Razorpay keys are not configured.");
  const expected = crypto.createHmac("sha256", keySecret())
    .update(`${input.razorpay_order_id}|${input.razorpay_payment_id}`)
    .digest("hex");
  const signature = Buffer.from(input.razorpay_signature);
  if (signature.length !== Buffer.byteLength(expected) || !crypto.timingSafeEqual(Buffer.from(expected), signature)) {
    throw badRequest("Razorpay payment signature is invalid.");
  }
  const order = await razorpayRequest(`/orders/${encodeURIComponent(input.razorpay_order_id)}`);
  if (order.currency !== "INR" || !Number.isFinite(order.amount) || order.amount <= 0) {
    throw badRequest("Razorpay order amount is invalid.");
  }
  const notes = order.notes || {};
  if (String(notes.workspaceId || "") !== String(req.workspaceId)) {
    throw badRequest("Razorpay order does not belong to this workspace.");
  }
  if (!mongoose.isValidObjectId(notes.partyId) || !mongoose.isValidObjectId(notes.docId)) {
    throw badRequest("Razorpay order metadata is invalid.");
  }
  const existing = await FinanceRecord.findOne({
    workspaceId: req.workspaceId,
    resource: "payment-in",
    "data.gatewayPaymentId": input.razorpay_payment_id,
  });
  if (existing) return res.json({ status: "already_recorded", amount: order.amount / 100 });
  const record = await createFinanceRecordData(req, "payment-in", {
    partyId: notes.partyId,
    partyName: notes.partyName || "",
    amount: order.amount / 100,
    date: notes.date || new Date(),
    paymentType: "Razorpay",
    gatewayPaymentId: input.razorpay_payment_id,
    gatewayOrderId: input.razorpay_order_id,
    allocations: [{ slug: "sale-invoice", docId: notes.docId, amount: order.amount / 100 }],
  });
  res.status(201).json({ status: "recorded", amount: record.amount, paymentId: input.razorpay_payment_id });
});
