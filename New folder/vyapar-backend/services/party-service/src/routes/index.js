import express from "express";
import mongoose from "mongoose";
import { z } from "zod";
import {
  asyncHandler, badRequest, conflict, config, crudRouter, findScoped, internalRequest, money, notFound, optDate, paging,
  reqText, requireAuth, requireBusiness, requireInternal, requireWrite, round2, signedNumber, text, bool,
} from "@vyapar/shared";
import { Party, PartyLedger } from "../models/index.js";

const addressShape = {};
for (const side of ["billing", "shipping"]) {
  addressShape[`${side}Address`] = text(300);
  for (const part of ["Line1", "Line2", "City", "State", "Pincode"]) addressShape[`${side}Address${part}`] = text(150);
}

const partySchema = z.object({
  name: reqText("Party name"),
  gstin: z.preprocess((v) => (typeof v === "string" ? v.trim().toUpperCase() : v),
    z.string().regex(/^(\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z])?$/, "Enter a valid 15-character GSTIN.").optional()),
  phone: text(20).refine((v) => !v || /^\+?[\d\s-]{6,20}$/.test(v), "Enter a valid phone number."),
  email: text(120).refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email address."),
  gstType: text(60), state: text(80), group: text(80),
  ...addressShape,
  creditLimit: money, creditLimitUnlimited: bool,
  openingBalance: money, balanceAsOf: optDate,
  balanceType: z.enum(["toCollect", "toPay"]).optional(),
  additionalFields: z.array(z.object({ name: text(60), value: text(200) })).max(10).optional(),
});

const signedOpening = (data) => (data.balanceType === "toPay" ? -1 : 1) * (data.openingBalance || 0);

export function partyRoutes() {
  const router = express.Router();
  const internal = express.Router();
  router.use("/internal", internal);

  // ---------- internal ----------
  internal.use(requireInternal);
  const businessOf = (req) => {
    const id = String(req.query.businessId || req.body?.businessId || "");
    if (!mongoose.isValidObjectId(id)) throw badRequest("businessId is required.");
    return id;
  };

  internal.get("/summary", asyncHandler(async (req, res) => {
    const rows = await Party.aggregate([
      { $match: { businessId: new mongoose.Types.ObjectId(businessOf(req)) } },
      { $group: { _id: { $cond: [{ $gt: ["$balance", 0] }, "toCollect", { $cond: [{ $lt: ["$balance", 0] }, "toPay", "settled"] }] }, total: { $sum: "$balance" }, count: { $sum: 1 } } },
    ]);
    const get = (k) => rows.find((r) => r._id === k) || { total: 0, count: 0 };
    res.json({
      toCollect: round2(get("toCollect").total), toCollectCount: get("toCollect").count,
      toPay: round2(Math.abs(get("toPay").total)), toPayCount: get("toPay").count,
      partyCount: rows.reduce((s, r) => s + r.count, 0),
    });
  }));

  internal.get("/:id", asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw notFound("Party not found.");
    const party = await Party.findOne({ _id: req.params.id, businessId: businessOf(req) });
    if (!party) throw notFound("Party not found.");
    res.json(party);
  }));

  // Atomic balance change called by sales / purchase / finance services.
  internal.post("/:id/balance", asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw notFound("Party not found.");
    const delta = round2(z.coerce.number().finite().parse(req.body.delta));
    const businessId = businessOf(req);
    const party = await Party.findOneAndUpdate({ _id: req.params.id, businessId }, { $inc: { balance: delta } }, { new: true });
    if (!party) throw notFound("Party not found.");
    party.balance = round2(party.balance);
    await PartyLedger.create({
      businessId, partyId: party._id, delta, balanceAfter: party.balance,
      reason: req.body.reason, refType: req.body.refType, refId: req.body.refId,
    });
    res.json({ id: party.id, balance: party.balance });
  }));

  // ---------- public ----------
  const guard = [requireAuth, requireBusiness];

  router.get("/:id/ledger", guard, asyncHandler(async (req, res) => {
    const party = await findScoped(Party, req);
    if (!party) throw notFound("Party not found.");
    const { page, limit, skip } = paging(req.query);
    const filter = { businessId: req.businessId, partyId: party._id };
    const [data, total] = await Promise.all([
      PartyLedger.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      PartyLedger.countDocuments(filter),
    ]);
    res.json({ data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  }));

  // Bulk import used by "Import Parties".
  router.post("/import", guard, requireWrite, asyncHandler(async (req, res) => {
    const rows = z.array(z.unknown()).min(1, "No rows to import.").max(1000, "Import at most 1000 parties at a time.").parse(req.body?.parties);
    const existing = new Set((await Party.find({ businessId: req.businessId }).select("nameKey")).map((p) => p.nameKey));
    const created = [];
    const skipped = [];
    for (const [index, raw] of rows.entries()) {
      const parsed = partySchema.safeParse(raw);
      if (!parsed.success) { skipped.push({ row: index + 1, reason: parsed.error.issues[0].message }); continue; }
      const key = parsed.data.name.toLowerCase();
      if (existing.has(key)) { skipped.push({ row: index + 1, reason: "A party with this name already exists." }); continue; }
      existing.add(key);
      created.push({ ...parsed.data, businessId: req.businessId, createdBy: req.user.id, balance: signedOpening(parsed.data) });
    }
    if (created.length) await Party.insertMany(created);
    res.status(created.length ? 201 : 200).json({ created: created.length, skipped });
  }));

  router.use(crudRouter({
    Model: Party,
    createSchema: partySchema,
    searchFields: ["name", "phone", "gstin", "email"],
    filterFields: ["group", "balanceType"],
    defaultSort: "name",
    hooks: {
      async beforeCreate(req, data) {
        if (await Party.exists({ businessId: req.businessId, nameKey: data.name.toLowerCase() })) {
          throw conflict("A party with this name already exists.");
        }
        return { ...data, balance: signedOpening(data) };
      },
      async beforeUpdate(req, doc, data) {
        if (data.name && data.name.toLowerCase() !== doc.nameKey
          && await Party.exists({ businessId: req.businessId, nameKey: data.name.toLowerCase(), _id: { $ne: doc._id } })) {
          throw conflict("A party with this name already exists.");
        }
        if (data.openingBalance !== undefined || data.balanceType !== undefined) {
          const next = signedOpening({ openingBalance: data.openingBalance ?? doc.openingBalance, balanceType: data.balanceType ?? doc.balanceType });
          const prev = signedOpening(doc);
          data.balance = round2(doc.balance + (next - prev)); // keep transactions, only move the opening part
        }
      },
      async beforeDelete(req, doc) {
        const q = `?businessId=${req.businessId}`;
        const [sales, purchases] = await Promise.all([
          internalRequest(config.urls.sales, `/sales/internal/party/${doc.id}${q}`),
          internalRequest(config.urls.purchase, `/purchases/internal/party/${doc.id}${q}`),
        ]);
        if (sales.length || purchases.length) throw badRequest("This party has transactions and cannot be deleted.");
      },
    },
  }));

  return router;
}
