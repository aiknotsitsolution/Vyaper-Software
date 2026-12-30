import express from "express";
import mongoose from "mongoose";
import { z } from "zod";
import {
  asyncHandler, badRequest, conflict, config, internalRequest, nextSequence, notFound, paging, requireWrite, round2, text,
} from "@myapp/shared";
import { Document } from "../models/index.js";

const SALE_TYPES = new Set([
  "sale-invoice", "proforma-invoice", "quotation", "estimate-quotation", "delivery-challan", "sales-order", "sale-return",
]);
const PURCHASE_TYPES = new Set(["purchase-bill", "purchase-order", "purchase-return"]);
const STOCK_AFFECTING_TYPES = new Set(["sale-invoice", "delivery-challan", "sale-return", "purchase-bill", "purchase-return"]);
const lineSchema = z.object({
  itemId: z.string().refine(mongoose.isValidObjectId).optional(),
  name: z.string().trim().min(1).max(200),
  category: text(100), code: text(60), hsn: text(30), description: text(1000), unit: text(30),
  size: z.string().trim().max(120).optional(),
  customFields: z.record(z.string()).optional(),
  mrp: z.union([z.string(), z.number()]).optional(),
  serial: z.string().optional(),
  batch: z.string().optional(),
  expiry: z.string().optional(),
  manufacturingDate: z.string().optional(),
  model: z.string().optional(),
  wholesalePrice: z.union([z.string(), z.number()]).optional(),
  discount: z.union([z.string(), z.number()]).optional(),
  qty: z.coerce.number().finite().positive(),
  price: z.coerce.number().finite().min(0),
  taxPct: z.coerce.number().finite().min(0).max(100).optional(),
  tax: z.coerce.number().finite().min(0).max(100).optional(),
});
const documentSchema = z.object({
  number: text(80), date: z.coerce.date().optional(),
  bankDetails: z.object({
    accountHolderName: text(160), bankName: text(160), accountNumber: text(80),
    ifscCode: text(20), upiId: text(160),
  }).optional(),
  partyId: z.string().refine(mongoose.isValidObjectId).optional(),
  partyName: text(160), customer: text(160), phone: text(30),
  stateOfSupply: text(100), paymentMode: text(60), description: text(1000),
  termsTitle: text(100), terms: text(2000), roundOff: z.union([z.boolean(), z.coerce.number()]).optional(),
  roundOffAmount: z.coerce.number().finite().optional(),
  termsApplicable: z.array(z.string().trim().min(1).max(60)).optional(),
  attachment: z.object({
    name: z.string().trim().min(1).max(255),
    type: z.string().trim().min(1).max(100),
    size: z.coerce.number().finite().min(0),
    data: z.string().min(1).max(20_000_000),
  }).optional(),
  items: z.array(lineSchema).min(1).max(200),
});

export function assertType(direction, type) {
  const allowed = direction === "sale" ? SALE_TYPES : PURCHASE_TYPES;
  if (!allowed.has(type)) throw notFound("Document type not found.");
}

export function calculateDocumentTotals(items, input = {}) {
  const normalized = items.map((item) => {
    const taxRate = Number(item.taxPct ?? item.tax ?? 0);
    const taxable = round2(Number(item.qty) * Number(item.price));
    const taxAmt = round2(taxable * taxRate / 100);
    return { ...item, taxPct: taxRate, taxAmt, amount: round2(taxable + taxAmt) };
  });
  const subtotal = round2(normalized.reduce((sum, item) => sum + item.qty * item.price, 0));
  const taxTotal = round2(normalized.reduce((sum, item) => sum + item.taxAmt, 0));
  const totalBeforeRound = subtotal + taxTotal;
  const roundOffAmount = Number(input.roundOffAmount ?? (typeof input.roundOff === "number" ? input.roundOff : 0));
  const total = Math.max(0, round2(totalBeforeRound + roundOffAmount));
  return { items: normalized, subtotal, taxTotal, roundOffAmount, total };
}

export function calculateInventoryDeltas(type, items, previousItems = []) {
  if (!STOCK_AFFECTING_TYPES.has(type)) return [];
  const sign = ["sale-invoice", "delivery-challan", "purchase-return"].includes(type) ? -1 : 1;
  const deltaByItem = new Map();
  for (const item of previousItems) {
    if (item.itemId) deltaByItem.set(String(item.itemId), (deltaByItem.get(String(item.itemId)) || 0) - sign * Number(item.qty));
  }
  for (const item of items) {
    if (item.itemId) deltaByItem.set(String(item.itemId), (deltaByItem.get(String(item.itemId)) || 0) + sign * Number(item.qty));
  }
  return [...deltaByItem].filter(([, delta]) => delta !== 0).map(([itemId, delta]) => ({ itemId, delta }));
}

async function applyInventoryDeltas(req, deltas) {
  const applied = [];
  try {
    for (const { itemId, delta } of deltas) {
      await internalRequest(config.urls.catalog, `/items/internal/${itemId}/stock?workspaceId=${req.workspaceId}`, {
        method: "POST",
        body: { delta, reason: "business document", createdBy: req.user.id },
      });
      applied.push({ itemId, delta });
    }
  } catch (error) {
    try {
      for (const { itemId, delta } of applied.reverse()) {
        await internalRequest(config.urls.catalog, `/items/internal/${itemId}/stock?workspaceId=${req.workspaceId}`, {
          method: "POST",
          body: { delta: -delta, reason: "document rollback", createdBy: req.user.id },
        });
      }
    } catch (rollbackError) {
      console.error("[orders] inventory rollback failed:", rollbackError);
      throw new Error("Document inventory update failed and could not be fully reversed. Reconcile this document manually.");
    }
    throw error;
  }
  return applied;
}

async function rollbackInventory(req, applied) {
  try {
    for (const { itemId, delta } of [...applied].reverse()) {
      await internalRequest(config.urls.catalog, `/items/internal/${itemId}/stock?workspaceId=${req.workspaceId}`, {
        method: "POST",
        body: { delta: -delta, reason: "document rollback", createdBy: req.user.id },
      });
    }
  } catch (error) {
    console.error("[orders] inventory rollback failed:", error);
    throw new Error("Document save failed and inventory could not be fully restored. Reconcile this document manually.");
  }
}

async function validateParty(workspaceId, partyId) {
  if (!partyId) return null;
  return internalRequest(config.urls.contact, `/contacts/internal/${partyId}?workspaceId=${workspaceId}`);
}

function responseData(doc) {
  const value = doc.toJSON();
  value.balance = round2(Math.max(0, value.total - value.paid));
  if (value.direction === "sale") value.received = value.paid;
  return value;
}

export function createDocumentHandlers(direction) {
  return {
    list: asyncHandler(async (req, res) => {
      assertType(direction, req.params.type);
      const { page, limit, skip } = paging(req.query);
      const filter = { workspaceId: req.workspaceId, direction, type: req.params.type };
      if (req.query.partyId) filter.partyId = req.query.partyId;
      if (req.query.status) filter.status = String(req.query.status);
      if (req.query.from || req.query.to) {
        filter.date = {};
        if (req.query.from) filter.date.$gte = new Date(String(req.query.from));
        if (req.query.to) {
          const to = new Date(String(req.query.to));
          to.setHours(23, 59, 59, 999);
          filter.date.$lte = to;
        }
        if (Object.values(filter.date).some((value) => Number.isNaN(value.getTime()))) throw badRequest("Invalid date range.");
      }
      const [docs, total] = await Promise.all([
        Document.find(filter).sort("-date").skip(skip).limit(limit),
        Document.countDocuments(filter),
      ]);
      res.json({ data: docs.map(responseData), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
    }),
    create: asyncHandler(async (req, res) => {
      assertType(direction, req.params.type);
      const data = documentSchema.parse(req.body);
      const party = await validateParty(req.workspaceId, data.partyId);
      const totals = calculateDocumentTotals(data.items, data);
      const number = data.number || String(await nextSequence(`${req.workspaceId}:${direction}:${req.params.type}`));
      const appliedInventory = await applyInventoryDeltas(
        req, calculateInventoryDeltas(req.params.type, data.items),
      );
      let doc;
      try {
        doc = await Document.create({
          ...data, ...totals, direction, type: req.params.type, number,
          partyName: data.partyName || data.customer || party?.name || "",
          date: data.date || new Date(), status: "confirmed", paid: 0,
          workspaceId: req.workspaceId, createdBy: req.user.id,
        });
      } catch (error) {
        await rollbackInventory(req, appliedInventory);
        if (error?.code === 11000) throw conflict("Invoice number already exists. Enter a unique number.");
        throw error;
      }
      res.status(201).json(responseData(doc));
    }),
    update: asyncHandler(async (req, res) => {
      assertType(direction, req.params.type);
      const data = documentSchema.partial().parse(req.body);
      const doc = await Document.findOne({ _id: req.params.id, workspaceId: req.workspaceId, direction, type: req.params.type });
      if (!doc) throw notFound();
      if (doc.status === "cancelled") throw badRequest("A cancelled document cannot be edited.");
      if (data.partyId) {
        const party = await validateParty(req.workspaceId, data.partyId);
        if (!data.partyName && party?.name) data.partyName = party.name;
      }
      const next = { ...doc.toObject(), ...data };
      const totals = data.items ? calculateDocumentTotals(data.items, next) : {};
      const appliedInventory = data.items
        ? await applyInventoryDeltas(req, calculateInventoryDeltas(req.params.type, data.items, doc.items))
        : [];
      try {
        doc.set({ ...data, ...totals, balance: Math.max(0, Number(totals.total ?? doc.total) - doc.paid) });
        await doc.save();
      } catch (error) {
        await rollbackInventory(req, appliedInventory);
        if (error?.code === 11000) throw conflict("Invoice number already exists. Enter a unique number.");
        throw error;
      }
      res.json(responseData(doc));
    }),
    remove: asyncHandler(async (req, res) => {
      assertType(direction, req.params.type);
      const doc = await Document.findOne({ _id: req.params.id, workspaceId: req.workspaceId, direction, type: req.params.type });
      if (!doc) throw notFound();
      if (doc.paid > 0) throw badRequest("A document with payments cannot be deleted. Cancel it instead.");
      const appliedInventory = await applyInventoryDeltas(
        req, calculateInventoryDeltas(req.params.type, [], doc.items),
      );
      try {
        await doc.deleteOne();
      } catch (error) {
        await rollbackInventory(req, appliedInventory);
        throw error;
      }
      res.status(204).end();
    }),
    cancel: asyncHandler(async (req, res) => {
      assertType(direction, req.params.type);
      const doc = await Document.findOne({ _id: req.params.id, workspaceId: req.workspaceId, direction, type: req.params.type });
      if (!doc) throw notFound();
      if (doc.status === "paid") throw badRequest("A paid document cannot be cancelled.");
      if (doc.status !== "cancelled") {
        const appliedInventory = await applyInventoryDeltas(
          req, calculateInventoryDeltas(req.params.type, [], doc.items),
        );
        try {
          doc.status = "cancelled";
          await doc.save();
        } catch (error) {
          await rollbackInventory(req, appliedInventory);
          throw error;
        }
      }
      res.json(responseData(doc));
    }),
    convert: asyncHandler(async (req, res) => {
      assertType(direction, req.params.type);
      const { toType } = z.object({ toType: z.string().min(1).max(80) }).parse(req.body);
      assertType(direction, toType);
      const source = await Document.findOne({ _id: req.params.id, workspaceId: req.workspaceId, direction, type: req.params.type });
      if (!source) throw notFound();
      const totals = calculateDocumentTotals(source.items, source);
      const appliedInventory = await applyInventoryDeltas(
        req, calculateInventoryDeltas(toType, source.items),
      );
      let converted;
      try {
        converted = await Document.create({
          ...source.toObject(), _id: new mongoose.Types.ObjectId(), type: toType,
          number: String(await nextSequence(`${req.workspaceId}:${direction}:${toType}`)),
          convertedFrom: source._id, paid: 0, status: "confirmed", ...totals,
        });
      } catch (error) {
        await rollbackInventory(req, appliedInventory);
        throw error;
      }
      res.status(201).json(responseData(converted));
    }),
  };
}

export const applyDocumentPayment = asyncHandler(async (req, res) => {
  const { workspaceId, amount, documentType } = z.object({
    workspaceId: z.string().refine(mongoose.isValidObjectId),
    amount: z.coerce.number().finite(),
    documentType: z.string().min(1).max(80),
  }).parse(req.body);
  const doc = await Document.findOne({ _id: req.params.id, workspaceId, type: documentType });
  if (!doc) throw notFound("Document not found.");
  if (doc.status === "cancelled") throw badRequest("Cannot apply payment to a cancelled document.");
  const paid = round2(doc.paid + amount);
  if (paid < 0 || paid > doc.total + 0.001) throw badRequest("Payment exceeds the document balance.");
  doc.paid = paid;
  doc.balance = round2(doc.total - paid);
  doc.status = paid >= doc.total ? "paid" : "confirmed";
  await doc.save();
  res.json(responseData(doc));
});

export const documentSummary = asyncHandler(async (req, res) => {
  const workspaceId = String(req.query.workspaceId || "");
  if (!mongoose.isValidObjectId(workspaceId)) throw badRequest("workspaceId is required.");
  const match = { workspaceId: new mongoose.Types.ObjectId(workspaceId), status: { $ne: "cancelled" } };
  if (req.query.from || req.query.to) {
    match.date = {};
    if (req.query.from) match.date.$gte = new Date(String(req.query.from));
    if (req.query.to) {
      const end = new Date(String(req.query.to));
      end.setHours(23, 59, 59, 999);
      match.date.$lte = end;
    }
    if (Object.values(match.date).some((date) => Number.isNaN(date.getTime()))) throw badRequest("Invalid date range.");
  }
  const groupBy = req.query.groupBy === "day" ? "%Y-%m-%d" : "%Y-%m";
  const results = await Document.aggregate([
    { $match: match },
    { $group: {
      _id: { direction: "$direction", period: { $dateToString: { format: groupBy, date: "$date" } } },
      count: { $sum: 1 }, total: { $sum: "$total" }, paid: { $sum: "$paid" }, tax: { $sum: "$taxTotal" },
    } },
  ]);
  res.json(results.map((row) => ({
    direction: row._id.direction, period: row._id.period, count: row.count,
    total: round2(row.total), paid: round2(row.paid), tax: round2(row.tax),
  })));
});

export const documentList = asyncHandler(async (req, res) => {
  const workspaceId = String(req.query.workspaceId || "");
  if (!mongoose.isValidObjectId(workspaceId)) throw badRequest("workspaceId is required.");
  const filter = { workspaceId: new mongoose.Types.ObjectId(workspaceId), status: { $ne: "cancelled" } };
  if (req.query.from || req.query.to) {
    filter.date = {};
    if (req.query.from) filter.date.$gte = new Date(String(req.query.from));
    if (req.query.to) {
      const to = new Date(String(req.query.to));
      to.setHours(23, 59, 59, 999);
      filter.date.$lte = to;
    }
    if (Object.values(filter.date).some((value) => Number.isNaN(value.getTime()))) throw badRequest("Invalid date range.");
  }
  const documents = await Document.find(filter).sort("-date").limit(500);
  res.json(documents.map((document) => ({
    ...responseData(document),
    documentType: document.type,
  })));
});

export const documentPartyLedger = asyncHandler(async (req, res) => {
  const { workspaceId, partyId } = req.query;
  if (!mongoose.isValidObjectId(workspaceId) || !mongoose.isValidObjectId(partyId)) {
    throw badRequest("Valid workspaceId and partyId are required.");
  }
  const { page, limit, skip } = paging(req.query);
  const filter = { workspaceId, partyId };
  const [docs, total] = await Promise.all([
    Document.find(filter).sort("-date").skip(skip).limit(limit),
    Document.countDocuments(filter),
  ]);
  res.json({
    data: docs.map((doc) => ({ ...responseData(doc), documentType: doc.type })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export function documentRoutes(direction) {
  const router = express.Router();
  const handlers = createDocumentHandlers(direction);
  router.get("/:type", handlers.list);
  router.post("/:type", requireWrite, handlers.create);
  router.put("/:type/:id", requireWrite, handlers.update);
  router.patch("/:type/:id", requireWrite, handlers.update);
  router.delete("/:type/:id", requireWrite, handlers.remove);
  router.post("/:type/:id/cancel", requireWrite, handlers.cancel);
  router.post("/:type/:id/convert", requireWrite, handlers.convert);
  return router;
}
