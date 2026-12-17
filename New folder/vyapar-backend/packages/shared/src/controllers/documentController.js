import mongoose from "mongoose";
import { z } from "zod";
import { computeDocument, paymentStatus, round2 } from "../calc.js";
import { config } from "../config.js";
import { allEffectsDone, runSteps } from "../effects.js";
import { asyncHandler, badRequest, conflict, notFound } from "../errors.js";
import { asString, dateRange, escapeRegex, findScoped, paging, parseSort } from "../crud.js";
import { internalRequest } from "../http.js";
import { nextSequence } from "../sequence.js";

const oid = (value) => new mongoose.Types.ObjectId(String(value));

export function createDocumentController({ Model, types, bodySchema }) {
  const typeOf = (slug) => {
    const configForType = types[slug];
    if (!configForType) throw notFound("Unknown document type.");
    return configForType;
  };

  async function resolveParty(businessId, body) {
    if (!body.partyId) return;
    const party = await internalRequest(config.urls.party, `/parties/internal/${body.partyId}?businessId=${businessId}`);
    body.partyName = body.partyName || party.name;
    body.phone = body.phone || party.phone;
    body.stateOfSupply = body.stateOfSupply || party.state;
  }

  function buildFields(configForType, body, existing) {
    const calc = computeDocument(body.items, { roundOff: body.roundOff ?? true });
    let advance = 0;
    if (configForType.payable) {
      advance = body.advancePaid !== undefined ? round2(body.advancePaid) : (body.partyId ? 0 : calc.total);
      if (advance > calc.total) throw badRequest("Amount paid cannot be more than the total.");
      if (calc.total - advance > 0 && !body.partyId) throw badRequest("Select a party for credit (unpaid) transactions.");
    }
    const paymentsApplied = existing?.paymentsApplied ?? 0;
    const paid = round2(advance + paymentsApplied);
    if (paid > calc.total + 0.004) throw badRequest("Total cannot be lower than the payments already recorded against this document.");
    return {
      ...calc,
      roundOff: body.roundOff ?? true,
      advancePaid: advance,
      paymentsApplied,
      paid,
      balance: round2(calc.total - paid),
      status: configForType.payable ? paymentStatus(calc.total, paid) : (body.status || existing?.status || "open"),
      date: body.date ?? existing?.date ?? new Date(),
      dueDate: body.dueDate ?? existing?.dueDate,
      partyId: body.partyId || undefined,
      partyName: body.partyName,
      phone: body.phone,
      stateOfSupply: body.stateOfSupply,
      paymentMode: body.paymentMode,
      description: body.description,
      termsTitle: body.termsTitle,
      terms: body.terms,
      referenceNumber: body.referenceNumber,
    };
  }

  function stepsFor(doc, configForType) {
    const businessId = String(doc.businessId);
    const delta = configForType.party ? round2(configForType.party * (doc.total - doc.advancePaid)) : 0;
    const lines = configForType.stock ? doc.items.filter((line) => line.itemId).map((line) => ({ itemId: String(line.itemId), qty: line.qty })) : [];
    const ref = { refType: configForType.docType, refId: String(doc.id), reason: `${configForType.label} #${doc.number}` };
    const partyCall = (sign) => internalRequest(config.urls.party, `/parties/internal/${doc.partyId}/balance`, {
      method: "POST",
      body: { businessId, delta: sign * delta, ...ref },
    });
    const stockCall = (sign) => internalRequest(config.urls.inventory, "/items/internal/stock", {
      method: "POST",
      body: { businessId, lines: lines.map((line) => ({ itemId: line.itemId, delta: sign * configForType.stock * line.qty })), ...ref },
    });
    return [
      { key: "party", needed: Boolean(doc.partyId) && delta !== 0, apply: () => partyCall(1), revert: () => partyCall(-1) },
      { key: "stock", needed: lines.length > 0, apply: () => stockCall(1), revert: () => stockCall(-1) },
    ];
  }

  async function createDoc({ businessId, userId, slug, body, refDoc }) {
    const configForType = typeOf(slug);
    await resolveParty(businessId, body);
    const fields = buildFields(configForType, body, null);
    const manual = body.number?.trim();
    let doc;
    for (let attempt = 0; attempt < 5 && !doc; attempt += 1) {
      const number = manual || String(await nextSequence(businessId, `${Model.modelName}:${slug}`));
      try {
        doc = await Model.create({ ...fields, slug, docType: configForType.docType, number, businessId, createdBy: userId, refDoc });
      } catch (error) {
        if (error?.code !== 11000) throw error;
        if (manual) throw conflict(`${configForType.label} number ${manual} already exists.`);
      }
    }
    if (!doc) throw conflict("Could not allocate a document number. Please retry.");
    let warning;
    try {
      await runSteps(doc, stepsFor(doc, configForType), "apply");
    } catch (error) {
      warning = error.message;
    }
    return { doc, warning };
  }

  const list = asyncHandler(async (req, res) => {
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
    const activeFilter = {
      ...filter,
      status: filter.status && filter.status !== "cancelled" ? filter.status : { $ne: "cancelled" },
    };
    const [docs, total, sums] = await Promise.all([
      Model.find(filter).sort(sort).skip(skip).limit(limit),
      Model.countDocuments(filter),
      Model.aggregate([{ $match: activeFilter }, { $group: { _id: null, total: { $sum: "$total" }, paid: { $sum: "$paid" }, balance: { $sum: "$balance" } } }]),
    ]);
    const totals = sums[0]
      ? { total: round2(sums[0].total), paid: round2(sums[0].paid), balance: round2(sums[0].balance) }
      : { total: 0, paid: 0, balance: 0 };
    res.json({ data: docs, totals, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  });

  const get = asyncHandler(async (req, res) => {
    typeOf(req.params.slug);
    const doc = await findScoped(Model, req, { slug: req.params.slug });
    if (!doc) throw notFound();
    res.json(doc);
  });

  const create = asyncHandler(async (req, res) => {
    typeOf(req.params.slug);
    const body = bodySchema.parse(req.body);
    const { doc, warning } = await createDoc({ businessId: req.businessId, userId: req.user.id, slug: req.params.slug, body });
    res.status(201).json(warning ? { ...doc.toJSON(), warning } : doc);
  });

  const update = asyncHandler(async (req, res) => {
    const { slug } = req.params;
    const configForType = typeOf(slug);
    const doc = await findScoped(Model, req, { slug });
    if (!doc) throw notFound();
    if (["converted", "cancelled"].includes(doc.status)) throw badRequest("A converted or cancelled document can no longer be edited.");
    const body = bodySchema.parse(req.body);
    await resolveParty(req.businessId, body);
    const fields = buildFields(configForType, body, doc);
    const number = body.number?.trim() || doc.number;
    if (number !== doc.number && await Model.exists({ businessId: req.businessId, slug, number })) {
      throw conflict(`${configForType.label} number ${number} already exists.`);
    }
    await runSteps(doc, stepsFor(doc, configForType), "revert");
    doc.set({ ...fields, number });
    await doc.save();
    let warning;
    try {
      await runSteps(doc, stepsFor(doc, configForType), "apply");
    } catch (error) {
      warning = error.message;
    }
    res.json(warning ? { ...doc.toJSON(), warning } : doc);
  });

  const remove = asyncHandler(async (req, res) => {
    const configForType = typeOf(req.params.slug);
    const doc = await findScoped(Model, req, { slug: req.params.slug });
    if (!doc) throw notFound();
    if (doc.paymentsApplied > 0) throw badRequest("This document has payments recorded against it. Delete those payments first.");
    await runSteps(doc, stepsFor(doc, configForType), "revert");
    await doc.deleteOne();
    res.status(204).end();
  });

  const cancel = asyncHandler(async (req, res) => {
    const configForType = typeOf(req.params.slug);
    const doc = await findScoped(Model, req, { slug: req.params.slug });
    if (!doc) throw notFound();
    if (doc.status === "cancelled") {
      res.json(doc);
      return;
    }
    if (doc.status === "converted") throw badRequest("A converted document cannot be cancelled.");
    if (Number(doc.paid) > 0 || Number(doc.paymentsApplied) > 0) {
      throw badRequest("Reverse or delete payments before cancelling this document.");
    }
    await runSteps(doc, stepsFor(doc, configForType), "revert");
    doc.status = "cancelled";
    await doc.save();
    res.json(doc);
  });

  const retryEffects = asyncHandler(async (req, res) => {
    const configForType = typeOf(req.params.slug);
    const doc = await findScoped(Model, req, { slug: req.params.slug });
    if (!doc) throw notFound();
    if (doc.status === "cancelled") throw badRequest("A cancelled document cannot have its effects retried.");
    const steps = stepsFor(doc, configForType);
    await runSteps(doc, steps, "apply");
    res.json({ id: doc.id, effectsApplied: allEffectsDone(doc, steps) });
  });

  const convert = asyncHandler(async (req, res) => {
    const configForType = typeOf(req.params.slug);
    const toSlug = asString(req.body?.toType, "toType");
    if (!configForType.convertsTo?.includes(toSlug)) throw badRequest(`${configForType.label} cannot be converted to "${toSlug}".`);
    const source = await findScoped(Model, req, { slug: req.params.slug });
    if (!source) throw notFound();
    if (["converted", "cancelled"].includes(source.status)) throw badRequest("A converted or cancelled document cannot be converted.");
    const body = bodySchema.parse({
      partyId: source.partyId ? String(source.partyId) : undefined,
      partyName: source.partyName,
      phone: source.phone,
      stateOfSupply: source.stateOfSupply,
      paymentMode: source.paymentMode,
      roundOff: source.roundOff,
      description: source.description,
      termsTitle: source.termsTitle,
      terms: source.terms,
      items: source.items.map((item) => item.toObject()).map((item) => ({ ...item, itemId: item.itemId ? String(item.itemId) : undefined })),
      ...(req.body?.date ? { date: req.body.date } : {}),
    });
    const { doc, warning } = await createDoc({
      businessId: req.businessId,
      userId: req.user.id,
      slug: toSlug,
      body,
      refDoc: { slug: req.params.slug, id: source._id },
    });
    source.status = "converted";
    source.convertedTo = { slug: toSlug, id: doc._id };
    await source.save();
    res.status(201).json(warning ? { ...doc.toJSON(), warning } : doc);
  });

  const internalBusiness = (req) => {
    const id = String(req.query.businessId || req.body?.businessId || "");
    if (!mongoose.isValidObjectId(id)) throw badRequest("businessId is required.");
    return id;
  };

  const getInternalDocument = asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw notFound();
    const doc = await Model.findOne({ _id: req.params.id, businessId: internalBusiness(req) });
    if (!doc) throw notFound("Document not found.");
    res.json(doc);
  });

  const recordPayment = asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw notFound();
    const doc = await Model.findOne({ _id: req.params.id, businessId: internalBusiness(req) });
    if (!doc) throw notFound("Document not found.");
    if (doc.status === "cancelled") throw badRequest("A cancelled document cannot receive payments.");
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
  });

  const summary = asyncHandler(async (req, res) => {
    const match = { businessId: oid(internalBusiness(req)), status: { $ne: "cancelled" }, ...dateRange(req.query, "date") };
    const rows = await Model.aggregate([
      { $match: match },
      { $group: { _id: "$slug", count: { $sum: 1 }, total: { $sum: "$total" }, paid: { $sum: "$paid" }, balance: { $sum: "$balance" }, tax: { $sum: "$taxTotal" } } },
    ]);
    res.json(Object.fromEntries(rows.map((row) => [row._id, {
      count: row.count,
      total: round2(row.total),
      paid: round2(row.paid),
      balance: round2(row.balance),
      tax: round2(row.tax),
    }])));
  });

  const trend = asyncHandler(async (req, res) => {
    const slug = asString(req.query.slug, "slug");
    typeOf(slug);
    const format = req.query.groupBy === "month" ? "%Y-%m" : "%Y-%m-%d";
    const rows = await Model.aggregate([
      { $match: { businessId: oid(internalBusiness(req)), slug, status: { $ne: "cancelled" }, ...dateRange(req.query, "date") } },
      { $group: { _id: { $dateToString: { format, date: "$date" } }, total: { $sum: "$total" }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);
    res.json(rows.map((row) => ({ period: row._id, total: round2(row.total), count: row.count })));
  });

  const getPartyDocuments = asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.partyId)) throw notFound();
    const docs = await Model.find({ businessId: internalBusiness(req), partyId: req.params.partyId })
      .sort({ date: 1 })
      .select("slug docType number date total paid balance status")
      .limit(1000);
    res.json(docs);
  });

  return {
    list,
    get,
    create,
    update,
    remove,
    cancel,
    retryEffects,
    convert,
    getInternalDocument,
    recordPayment,
    summary,
    trend,
    getPartyDocuments,
  };
}
