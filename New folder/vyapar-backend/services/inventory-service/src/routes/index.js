import express from "express";
import mongoose from "mongoose";
import { z } from "zod";
import {
  asyncHandler, badRequest, bool, conflict, crudRouter, findScoped, money, notFound, optDate, paging, parseTaxRate,
  reqText, requireAuth, requireBusiness, requireInternal, requireWrite, round2, text,
} from "@vyapar/shared";
import { Category, Item, StockLedger, Unit } from "../models/index.js";

const itemSchema = z.object({
  type: z.enum(["Product", "Service"]).optional(),
  name: reqText("Item name"),
  category: text(100), unit: text(40), code: text(60), hsn: text(30), barcode: text(60),
  salePrice: money, salePriceTaxInclusive: bool,
  purchasePrice: money, purchasePriceTaxInclusive: bool,
  tax: text(40), taxPct: money,
  openingQuantity: money, stockAtPrice: money, stockDate: optDate,
  minStock: money, location: text(100), onlinePrice: money, onlineDescription: text(1000),
});

const nameSchema = z.object({ name: reqText("Name", 80), shortName: text(20) });
const adjustSchema = z.object({
  type: z.enum(["add", "reduce"]),
  quantity: z.coerce.number().positive("Quantity must be greater than zero."),
  atPrice: money, date: optDate, remark: text(200),
});

async function moveStock(businessId, lines, meta) {
  const ids = [...new Set(lines.map((l) => String(l.itemId)))].filter((id) => mongoose.isValidObjectId(id));
  const products = await Item.find({ businessId, _id: { $in: ids }, type: "Product" }).select("_id");
  const valid = new Set(products.map((p) => String(p._id)));
  const applied = lines.filter((l) => valid.has(String(l.itemId)) && l.delta);
  if (!applied.length) return { applied: 0, ignored: lines.length };
  await Item.bulkWrite(applied.map((l) => ({
    updateOne: { filter: { _id: l.itemId, businessId }, update: { $inc: { stock: round2(l.delta) } } },
  })));
  const fresh = new Map((await Item.find({ businessId, _id: { $in: [...valid] } }).select("stock")).map((i) => [String(i._id), i.stock]));
  await StockLedger.insertMany(applied.map((l) => ({
    businessId, itemId: l.itemId, delta: round2(l.delta), stockAfter: fresh.get(String(l.itemId)),
    reason: meta.reason, refType: meta.refType, refId: meta.refId, atPrice: meta.atPrice, date: meta.date || new Date(),
  })));
  return { applied: applied.length, ignored: lines.length - applied.length };
}

export function inventoryRoutes() {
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

  // Called by sales / purchase services. Idempotency is handled by the caller's effectsState.
  internal.post("/stock", asyncHandler(async (req, res) => {
    const body = z.object({
      lines: z.array(z.object({ itemId: z.string(), delta: z.coerce.number().finite() })).min(1).max(500),
      reason: z.string().optional(), refType: z.string().optional(), refId: z.string().optional(),
    }).parse(req.body);
    res.json(await moveStock(businessOf(req), body.lines, body));
  }));

  internal.get("/summary", asyncHandler(async (req, res) => {
    const businessId = new mongoose.Types.ObjectId(businessOf(req));
    const [agg] = await Item.aggregate([
      { $match: { businessId } },
      { $group: {
        _id: null, itemCount: { $sum: 1 },
        stockValue: { $sum: { $cond: [{ $eq: ["$type", "Product"] }, { $multiply: [{ $max: ["$stock", 0] }, "$purchasePrice"] }, 0] } },
        lowStockCount: { $sum: { $cond: [{ $and: [{ $eq: ["$type", "Product"] }, { $gt: ["$minStock", 0] }, { $lte: ["$stock", "$minStock"] }] }, 1, 0] } },
      } },
    ]);
    res.json({ itemCount: agg?.itemCount || 0, stockValue: round2(agg?.stockValue || 0), lowStockCount: agg?.lowStockCount || 0 });
  }));

  // ---------- categories & units (mounted before /:id so they are not treated as item ids) ----------
  router.use("/categories", crudRouter({ Model: Category, createSchema: nameSchema.pick({ name: true }), searchFields: ["name"], defaultSort: "name" }));
  router.use("/units", crudRouter({ Model: Unit, createSchema: nameSchema, searchFields: ["name"], defaultSort: "name" }));

  const guard = [requireAuth, requireBusiness];

  router.get("/low-stock", guard, asyncHandler(async (req, res) => {
    const data = await Item.find({
      businessId: req.businessId, type: "Product", minStock: { $gt: 0 }, $expr: { $lte: ["$stock", "$minStock"] },
    }).sort({ stock: 1 }).limit(200);
    res.json({ data });
  }));

  router.post("/import", guard, requireWrite, asyncHandler(async (req, res) => {
    const rows = z.array(z.unknown()).min(1, "No rows to import.").max(1000, "Import at most 1000 items at a time.").parse(req.body?.items);
    const existing = new Set((await Item.find({ businessId: req.businessId }).select("nameKey")).map((i) => i.nameKey));
    const created = [];
    const skipped = [];
    for (const [index, raw] of rows.entries()) {
      const parsed = itemSchema.safeParse(raw);
      if (!parsed.success) { skipped.push({ row: index + 1, reason: parsed.error.issues[0].message }); continue; }
      const key = parsed.data.name.toLowerCase();
      if (existing.has(key)) { skipped.push({ row: index + 1, reason: "An item with this name already exists." }); continue; }
      existing.add(key);
      const d = parsed.data;
      created.push({
        ...d, businessId: req.businessId, createdBy: req.user.id, taxPct: d.taxPct ?? parseTaxRate(d.tax),
        stock: (d.type || "Product") === "Product" ? d.openingQuantity || 0 : 0,
      });
    }
    if (created.length) await Item.insertMany(created);
    res.status(created.length ? 201 : 200).json({ created: created.length, skipped });
  }));

  // Bulk price/tax/category edits: { updates: [{ id, salePrice?, purchasePrice?, tax?, ... }] }
  router.patch("/bulk", guard, requireWrite, asyncHandler(async (req, res) => {
    const { updates } = z.object({ updates: z.array(z.object({ id: z.string() }).passthrough()).min(1).max(500) }).parse(req.body);
    const editable = itemSchema.omit({ openingQuantity: true, stockAtPrice: true, stockDate: true }).partial();
    const ops = updates.map(({ id, ...fields }) => {
      if (!mongoose.isValidObjectId(id)) throw badRequest(`Invalid item id: ${id}`);
      const set = editable.parse(fields);
      if (set.name) set.nameKey = set.name.toLowerCase();
      if (set.tax !== undefined && set.taxPct === undefined) set.taxPct = parseTaxRate(set.tax);
      return { updateOne: { filter: { _id: id, businessId: req.businessId }, update: { $set: set } } };
    });
    const result = await Item.bulkWrite(ops);
    res.json({ matched: result.matchedCount, modified: result.modifiedCount });
  }));

  router.get("/:id/ledger", guard, asyncHandler(async (req, res) => {
    const item = await findScoped(Item, req);
    if (!item) throw notFound("Item not found.");
    const { page, limit, skip } = paging(req.query);
    const filter = { businessId: req.businessId, itemId: item._id };
    const [data, total] = await Promise.all([
      StockLedger.find(filter).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limit),
      StockLedger.countDocuments(filter),
    ]);
    res.json({ data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  }));

  router.post("/:id/adjust", guard, requireWrite, asyncHandler(async (req, res) => {
    const item = await findScoped(Item, req);
    if (!item) throw notFound("Item not found.");
    if (item.type !== "Product") throw badRequest("Stock can only be adjusted for products.");
    const body = adjustSchema.parse(req.body);
    await moveStock(req.businessId, [{ itemId: item.id, delta: body.type === "add" ? body.quantity : -body.quantity }], {
      reason: body.remark || "Stock adjustment", refType: "ADJUSTMENT", atPrice: body.atPrice, date: body.date,
    });
    res.json(await Item.findById(item._id));
  }));

  router.use(crudRouter({
    Model: Item,
    createSchema: itemSchema,
    searchFields: ["name", "code", "hsn", "barcode"],
    filterFields: ["category", "type"],
    defaultSort: "name",
    hooks: {
      async beforeCreate(req, data) {
        if (await Item.exists({ businessId: req.businessId, nameKey: data.name.toLowerCase() })) throw conflict("An item with this name already exists.");
        if (data.code && await Item.exists({ businessId: req.businessId, code: data.code })) throw conflict("An item with this code already exists.");
        const type = data.type || "Product";
        return { ...data, type, taxPct: data.taxPct ?? parseTaxRate(data.tax), stock: type === "Product" ? data.openingQuantity || 0 : 0 };
      },
      async afterCreate(req, doc) {
        if (doc.type === "Product" && doc.openingQuantity) {
          await StockLedger.create({
            businessId: doc.businessId, itemId: doc._id, delta: doc.openingQuantity, stockAfter: doc.stock,
            reason: "Opening stock", refType: "OPENING", atPrice: doc.stockAtPrice, date: doc.stockDate || new Date(),
          });
        }
      },
      async beforeUpdate(req, doc, data) {
        if (data.name && data.name.toLowerCase() !== doc.nameKey
          && await Item.exists({ businessId: req.businessId, nameKey: data.name.toLowerCase(), _id: { $ne: doc._id } })) {
          throw conflict("An item with this name already exists.");
        }
        if (data.tax !== undefined && data.taxPct === undefined) data.taxPct = parseTaxRate(data.tax);
        if (data.openingQuantity !== undefined && doc.type === "Product") {
          req.stockDiff = round2(data.openingQuantity - doc.openingQuantity);
          data.stock = round2(doc.stock + req.stockDiff); // transactions stay, only the opening part moves
        }
      },
      async afterUpdate(req, doc) {
        if (req.stockDiff) {
          await StockLedger.create({
            businessId: doc.businessId, itemId: doc._id, delta: req.stockDiff, stockAfter: doc.stock,
            reason: "Opening stock changed", refType: "OPENING", date: new Date(),
          });
        }
      },
      async beforeDelete(req, doc) {
        if (await StockLedger.exists({ businessId: doc.businessId, itemId: doc._id, refType: { $nin: ["OPENING", "ADJUSTMENT"] } })) {
          throw badRequest("This item is used in transactions and cannot be deleted.");
        }
        await StockLedger.deleteMany({ businessId: doc.businessId, itemId: doc._id });
      },
    },
  }));

  return router;
}
