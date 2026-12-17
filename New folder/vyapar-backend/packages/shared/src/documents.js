import express from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { requireAuth, requireBusiness, requireInternal, requireWrite } from "./auth.js";
import { computeDocument, paymentStatus, parseTaxRate, round2 } from "./calc.js";
import { config } from "./config.js";
import { Schema, jsonTransform } from "./db.js";
import { allEffectsDone, effectsStateFields, runSteps } from "./effects.js";
import { asyncHandler, badRequest, conflict, notFound } from "./errors.js";
import { asString, dateRange, escapeRegex, findScoped, paging, parseSort } from "./crud.js";
import { internalRequest } from "./http.js";
import { nextSequence } from "./sequence.js";
import { bool, money, optDate, optId, reqText, text } from "./validators.js";

const ObjectId = Schema.Types.ObjectId;
const oid = (value) => new mongoose.Types.ObjectId(String(value));

/** One collection holds every document type of a service; `slug` tells them apart. */
export function buildDocumentModel(modelName, collection, extraFields = {}) {
  const line = new Schema({
    itemId: ObjectId, name: { type: String, required: true }, hsn: String, unit: String, description: String,
    qty: { type: Number, required: true }, price: { type: Number, default: 0 },
    discountPct: Number, discountAmt: { type: Number, default: 0 },
    taxPct: { type: Number, default: 0 }, taxInclusive: Boolean,
    taxableAmount: Number, taxAmt: Number, amount: Number,
  }, { _id: false });

  const schema = new Schema({
    businessId: { type: ObjectId, required: true },
    createdBy: ObjectId,
    slug: { type: String, required: true },
    docType: String,
    number: { type: String, required: true },
    date: { type: Date, default: Date.now },
    dueDate: Date,
    partyId: ObjectId, partyName: String, phone: String, stateOfSupply: String,
    paymentMode: String,
    items: [line],
    subTotal: Number, discountTotal: Number, taxTotal: Number, roundOff: Boolean, roundOffAmount: Number,
    total: { type: Number, required: true },
    advancePaid: { type: Number, default: 0 },
    paymentsApplied: { type: Number, default: 0 },
    paid: { type: Number, default: 0 },
    balance: { type: Number, default: 0 },
    status: { type: String, default: "open" },
    description: String, terms: String, referenceNumber: String,
    refDoc: { slug: String, id: ObjectId },
    convertedTo: { slug: String, id: ObjectId },
    ...effectsStateFields,
    ...extraFields,
  }, { timestamps: true });
  schema.index({ businessId: 1, slug: 1, number: 1 }, { unique: true });
  schema.index({ businessId: 1, slug: 1, date: -1 });
  schema.index({ businessId: 1, partyId: 1 });
  jsonTransform(schema);
  return mongoose.models[modelName] || mongoose.model(modelName, schema, collection);
}

const lineObject = z.object({
  itemId: optId,
  name: reqText("Item name"),
  hsn: text(30), unit: text(30), description: text(300),
  qty: z.coerce.number({ invalid_type_error: "Quantity must be a number." }).positive("Quantity must be greater than zero."),
  price: z.coerce.number({ invalid_type_error: "Price must be a number." }).min(0, "Price cannot be negative."),
  discountPct: money, discountAmt: money, taxPct: money, taxInclusive: bool,
});
const lineSchema = z.preprocess((l) => (l && typeof l === "object"
  ? { ...l, name: l.name ?? l.item, taxPct: l.taxPct ?? parseTaxRate(l.tax) }
  : l), lineObject);

export const documentBodySchema = z.object({
  number: text(40), date: optDate, dueDate: optDate,
  partyId: optId, partyName: text(200), phone: text(30), stateOfSupply: text(80), paymentMode: text(50),
  items: z.array(lineSchema).min(1, "Add at least one item.").max(500),
  roundOff: bool, advancePaid: money,
  description: text(1000), terms: text(2000), referenceNumber: text(60),
  status: z.enum(["open", "closed", "draft"]).optional(),
});

/**
 * types: { [slug]: { docType, label, payable, party: 1|-1|0, stock: 1|-1|0, convertsTo?: [slug] } }
 *  party: effect on the party's running balance of (total - advancePaid). Positive balance = party owes us.
 *  stock: effect on item stock per line quantity.
 */
export function documentRouter({ Model, types }) {
  const router = express.Router();
  const internal = express.Router();
  const api = express.Router();
  router.use("/internal", internal);
  router.use(api);

  const typeOf = (slug) => {
    const cfg = types[slug];
    if (!cfg) throw notFound("Unknown document type.");
    return cfg;
  };

  async function resolveParty(businessId, body) {
    if (!body.partyId) return;
    const party = await internalRequest(config.urls.party, `/parties/internal/${body.partyId}?businessId=${businessId}`);
    body.partyName = body.partyName || party.name;
    body.phone = body.phone || party.phone;
    body.stateOfSupply = body.stateOfSupply || party.state;
  }

  function buildFields(cfg, body, existing) {
    const calc = computeDocument(body.items, { roundOff: body.roundOff ?? true });
    let advance = 0;
    if (cfg.payable) {
      advance = body.advancePaid !== undefined ? round2(body.advancePaid) : (body.partyId ? 0 : calc.total);
      if (advance > calc.total) throw badRequest("Amount paid cannot be more than the total.");
      if (calc.total - advance > 0 && !body.partyId) throw badRequest("Select a party for credit (unpaid) transactions.");
    }
    const paymentsApplied = existing?.paymentsApplied ?? 0;
    const paid = round2(advance + paymentsApplied);
    if (paid > calc.total + 0.004) throw badRequest("Total cannot be lower than the payments already recorded against this document.");
    return {
      ...calc, roundOff: body.roundOff ?? true, advancePaid: advance, paymentsApplied, paid, balance: round2(calc.total - paid),
      status: cfg.payable ? paymentStatus(calc.total, paid) : (body.status || existing?.status || "open"),
      date: body.date ?? existing?.date ?? new Date(), dueDate: body.dueDate ?? existing?.dueDate,
      partyId: body.partyId || undefined, partyName: body.partyName, phone: body.phone, stateOfSupply: body.stateOfSupply,
      paymentMode: body.paymentMode, description: body.description, terms: body.terms, referenceNumber: body.referenceNumber,
    };
  }

  function stepsFor(doc, cfg) {
    const businessId = String(doc.businessId);
    const delta = cfg.party ? round2(cfg.party * (doc.total - doc.advancePaid)) : 0;
    const lines = cfg.stock ? doc.items.filter((l) => l.itemId).map((l) => ({ itemId: String(l.itemId), qty: l.qty })) : [];
    const ref = { refType: cfg.docType, refId: String(doc.id), reason: `${cfg.label} #${doc.number}` };
    const partyCall = (sign) => internalRequest(config.urls.party, `/parties/internal/${doc.partyId}/balance`, {
      method: "POST", body: { businessId, delta: sign * delta, ...ref },
    });
    const stockCall = (sign) => internalRequest(config.urls.inventory, "/items/internal/stock", {
      method: "POST", body: { businessId, lines: lines.map((l) => ({ itemId: l.itemId, delta: sign * cfg.stock * l.qty })), ...ref },
    });
    return [
      { key: "party", needed: Boolean(doc.partyId) && delta !== 0, apply: () => partyCall(1), revert: () => partyCall(-1) },
      { key: "stock", needed: lines.length > 0, apply: () => stockCall(1), revert: () => stockCall(-1) },
    ];
  }

  async function createDoc({ businessId, userId, slug, body, refDoc }) {
    const cfg = typeOf(slug);
    await resolveParty(businessId, body);
    const fields = buildFields(cfg, body, null);
    const manual = body.number?.trim();
    let doc;
    for (let attempt = 0; attempt < 5 && !doc; attempt += 1) {
      const number = manual || String(await nextSequence(businessId, `${Model.modelName}:${slug}`));
      try {
        doc = await Model.create({ ...fields, slug, docType: cfg.docType, number, businessId, createdBy: userId, refDoc });
      } catch (error) {
        if (error?.code !== 11000) throw error;
        if (manual) throw conflict(`${cfg.label} number ${manual} already exists.`);
      }
    }
    if (!doc) throw conflict("Could not allocate a document number. Please retry.");
    let warning;
    try { await runSteps(doc, stepsFor(doc, cfg), "apply"); } catch (error) { warning = error.message; }
    return { doc, warning };
  }

  api.use(requireAuth, requireBusiness);

  api.get("/:slug", asyncHandler(async (req, res) => {
    const { slug } = req.params;
    typeOf(slug);
    const { page, limit, skip } = paging(req.query);
    const filter = { businessId: oid(req.businessId), slug, ...dateRange(req.query, "date") };
    if (req.query.partyId) filter.partyId = oid(asString(req.query.partyId, "partyId"));
    if (req.query.status) filter.status = asString(req.query.status, "status");
    if (req.query.q) {
      const rx = { $regex: escapeRegex(asString(req.query.q, "q").slice(0, 100)), $options: "i" };
      filter.$or = [{ number: rx }, { partyName: rx }, { phone: rx }];
    }
    const sort = parseSort(req.query.sort, "-date", Model);
    const [docs, total, sums] = await Promise.all([
      Model.find(filter).sort(sort).skip(skip).limit(limit),
      Model.countDocuments(filter),
      Model.aggregate([{ $match: filter }, { $group: { _id: null, total: { $sum: "$total" }, paid: { $sum: "$paid" }, balance: { $sum: "$balance" } } }]),
    ]);
    const totals = sums[0] ? { total: round2(sums[0].total), paid: round2(sums[0].paid), balance: round2(sums[0].balance) } : { total: 0, paid: 0, balance: 0 };
    res.json({ data: docs, totals, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  }));

  api.get("/:slug/:id", asyncHandler(async (req, res) => {
    typeOf(req.params.slug);
    const doc = await findScoped(Model, req, { slug: req.params.slug });
    if (!doc) throw notFound();
    res.json(doc);
  }));

  api.post("/:slug", requireWrite, asyncHandler(async (req, res) => {
    typeOf(req.params.slug);
    const body = documentBodySchema.parse(req.body);
    const { doc, warning } = await createDoc({ businessId: req.businessId, userId: req.user.id, slug: req.params.slug, body });
    res.status(201).json(warning ? { ...doc.toJSON(), warning } : doc);
  }));

  api.put("/:slug/:id", requireWrite, asyncHandler(async (req, res) => {
    const { slug } = req.params;
    const cfg = typeOf(slug);
    const doc = await findScoped(Model, req, { slug });
    if (!doc) throw notFound();
    if (doc.status === "converted") throw badRequest("A converted document can no longer be edited.");
    const body = documentBodySchema.parse(req.body);
    await resolveParty(req.businessId, body);
    const fields = buildFields(cfg, body, doc); // validate everything before touching side effects
    const number = body.number?.trim() || doc.number;
    if (number !== doc.number && await Model.exists({ businessId: req.businessId, slug, number })) {
      throw conflict(`${cfg.label} number ${number} already exists.`);
    }
    await runSteps(doc, stepsFor(doc, cfg), "revert");
    doc.set({ ...fields, number });
    await doc.save();
    let warning;
    try { await runSteps(doc, stepsFor(doc, cfg), "apply"); } catch (error) { warning = error.message; }
    res.json(warning ? { ...doc.toJSON(), warning } : doc);
  }));

  api.delete("/:slug/:id", requireWrite, asyncHandler(async (req, res) => {
    const cfg = typeOf(req.params.slug);
    const doc = await findScoped(Model, req, { slug: req.params.slug });
    if (!doc) throw notFound();
    if (doc.paymentsApplied > 0) throw badRequest("This document has payments recorded against it. Delete those payments first.");
    await runSteps(doc, stepsFor(doc, cfg), "revert");
    await doc.deleteOne();
    res.status(204).end();
  }));

  // Re-run side effects that failed earlier (party balance / stock).
  api.post("/:slug/:id/retry-effects", requireWrite, asyncHandler(async (req, res) => {
    const cfg = typeOf(req.params.slug);
    const doc = await findScoped(Model, req, { slug: req.params.slug });
    if (!doc) throw notFound();
    const steps = stepsFor(doc, cfg);
    await runSteps(doc, steps, "apply");
    res.json({ id: doc.id, effectsApplied: allEffectsDone(doc, steps) });
  }));

  // Estimate -> invoice, order -> invoice/bill, etc.
  api.post("/:slug/:id/convert", requireWrite, asyncHandler(async (req, res) => {
    const cfg = typeOf(req.params.slug);
    const toSlug = asString(req.body?.toType, "toType");
    if (!cfg.convertsTo?.includes(toSlug)) throw badRequest(`${cfg.label} cannot be converted to "${toSlug}".`);
    const source = await findScoped(Model, req, { slug: req.params.slug });
    if (!source) throw notFound();
    if (source.status === "converted") throw badRequest("This document has already been converted.");
    const body = documentBodySchema.parse({
      partyId: source.partyId ? String(source.partyId) : undefined,
      partyName: source.partyName, phone: source.phone, stateOfSupply: source.stateOfSupply,
      paymentMode: source.paymentMode, roundOff: source.roundOff, description: source.description, terms: source.terms,
      items: source.items.map((i) => i.toObject()).map((i) => ({ ...i, itemId: i.itemId ? String(i.itemId) : undefined })),
      ...(req.body?.date ? { date: req.body.date } : {}),
    });
    const { doc, warning } = await createDoc({
      businessId: req.businessId, userId: req.user.id, slug: toSlug, body, refDoc: { slug: req.params.slug, id: source._id },
    });
    source.status = "converted";
    source.convertedTo = { slug: toSlug, id: doc._id };
    await source.save();
    res.status(201).json(warning ? { ...doc.toJSON(), warning } : doc);
  }));

  // ---------------- internal (service-to-service) ----------------
  internal.use(requireInternal);
  const internalBusiness = (req) => {
    const id = String(req.query.businessId || req.body?.businessId || "");
    if (!mongoose.isValidObjectId(id)) throw badRequest("businessId is required.");
    return id;
  };

  internal.get("/documents/:id", asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw notFound();
    const doc = await Model.findOne({ _id: req.params.id, businessId: internalBusiness(req) });
    if (!doc) throw notFound("Document not found.");
    res.json(doc);
  }));

  // Finance service records a payment against a bill/invoice.
  internal.post("/documents/:id/payments", asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw notFound();
    const doc = await Model.findOne({ _id: req.params.id, businessId: internalBusiness(req) });
    if (!doc) throw notFound("Document not found.");
    const amount = round2(z.coerce.number().positive().parse(req.body.amount));
    const sign = req.body.mode === "revert" ? -1 : 1;
    const next = round2(doc.paymentsApplied + sign * amount);
    if (next < -0.004) throw badRequest("Payment reversal exceeds the amount applied.");
    if (doc.advancePaid + next > doc.total + 0.004) throw badRequest(`Payment exceeds the pending balance of ${doc.balance}.`);
    doc.paymentsApplied = Math.max(0, next);
    doc.paid = round2(doc.advancePaid + doc.paymentsApplied);
    doc.balance = round2(doc.total - doc.paid);
    doc.status = paymentStatus(doc.total, doc.paid);
    await doc.save();
    res.json({ id: doc.id, paid: doc.paid, balance: doc.balance, status: doc.status });
  }));

  internal.get("/summary", asyncHandler(async (req, res) => {
    const match = { businessId: oid(internalBusiness(req)), ...dateRange(req.query, "date") };
    const rows = await Model.aggregate([
      { $match: match },
      { $group: { _id: "$slug", count: { $sum: 1 }, total: { $sum: "$total" }, paid: { $sum: "$paid" }, balance: { $sum: "$balance" }, tax: { $sum: "$taxTotal" } } },
    ]);
    res.json(Object.fromEntries(rows.map((r) => [r._id, {
      count: r.count, total: round2(r.total), paid: round2(r.paid), balance: round2(r.balance), tax: round2(r.tax),
    }])));
  }));

  internal.get("/trend", asyncHandler(async (req, res) => {
    const slug = asString(req.query.slug, "slug");
    typeOf(slug);
    const format = req.query.groupBy === "month" ? "%Y-%m" : "%Y-%m-%d";
    const rows = await Model.aggregate([
      { $match: { businessId: oid(internalBusiness(req)), slug, ...dateRange(req.query, "date") } },
      { $group: { _id: { $dateToString: { format, date: "$date" } }, total: { $sum: "$total" }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);
    res.json(rows.map((r) => ({ period: r._id, total: round2(r.total), count: r.count })));
  }));

  internal.get("/party/:partyId", asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.partyId)) throw notFound();
    const docs = await Model.find({ businessId: internalBusiness(req), partyId: req.params.partyId })
      .sort({ date: 1 }).select("slug docType number date total paid balance status").limit(1000);
    res.json(docs);
  }));

  return router;
}
