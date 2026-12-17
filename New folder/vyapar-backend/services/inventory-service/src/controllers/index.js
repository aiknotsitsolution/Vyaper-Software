import mongoose from "mongoose";
import { z } from "zod";
import {
  badRequest, bool, findScoped, money, notFound, optDate, paging, parseTaxRate, reqText, round2, text,
} from "@vyapar/shared";
import { Item, StockLedger } from "../models/index.js";

export const itemSchema = z.object({
  type: z.enum(["Product", "Service"]).optional(),
  name: reqText("Item name"),
  category: text(100), unit: text(40), code: text(60), hsn: text(30), barcode: text(60),
  imageUrl: text(50_000),
  salePrice: money, salePriceTaxInclusive: bool,
  purchasePrice: money, purchasePriceTaxInclusive: bool,
  tax: text(40), taxPct: money,
  openingQuantity: money, stockAtPrice: money, stockDate: optDate,
  minStock: money, location: text(100), onlinePrice: money, onlineDescription: text(1000),
});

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

function businessOf(req) {
  const id = String(req.query.businessId || req.body?.businessId || "");
  if (!mongoose.isValidObjectId(id)) throw badRequest("businessId is required.");
  return id;
}

export const inventoryController = {
  async getItemImages(req, res) {
    const ids = typeof req.query.ids === "string" ? [...new Set(req.query.ids.split(",").filter(Boolean))] : [];
    if (!ids.length || ids.length > 100 || ids.some((id) => !mongoose.isValidObjectId(id))) {
      throw badRequest("Provide between 1 and 100 valid item ids.");
    }
    const items = await Item.find({ businessId: req.businessId, _id: { $in: ids } }).select("_id imageUrl");
    res.json({
      data: items.map((item) => ({ id: String(item._id), imageUrl: item.imageUrl || "" })),
    });
  },
  async moveStock(req, res) {
    const body = z.object({
      lines: z.array(z.object({ itemId: z.string(), delta: z.coerce.number().finite() })).min(1).max(500),
      reason: z.string().optional(), refType: z.string().optional(), refId: z.string().optional(),
    }).parse(req.body);
    res.json(await moveStock(businessOf(req), body.lines, body));
  },

  async summary(req, res) {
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
  },

  async lowStock(req, res) {
    const data = await Item.find({
      businessId: req.businessId, type: "Product", minStock: { $gt: 0 }, $expr: { $lte: ["$stock", "$minStock"] },
    }).sort({ stock: 1 }).limit(200);
    res.json({ data });
  },

  async importItems(req, res) {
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
  },

  async bulkUpdate(req, res) {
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
  },

  async ledger(req, res) {
    const item = await findScoped(Item, req);
    if (!item) throw notFound("Item not found.");
    const { page, limit, skip } = paging(req.query);
    const filter = { businessId: req.businessId, itemId: item._id };
    const [data, total] = await Promise.all([
      StockLedger.find(filter).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limit),
      StockLedger.countDocuments(filter),
    ]);
    res.json({ data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  },

  async adjust(req, res) {
    const item = await findScoped(Item, req);
    if (!item) throw notFound("Item not found.");
    if (item.type !== "Product") throw badRequest("Stock can only be adjusted for products.");
    const body = adjustSchema.parse(req.body);
    await moveStock(req.businessId, [{ itemId: item.id, delta: body.type === "add" ? body.quantity : -body.quantity }], {
      reason: body.remark || "Stock adjustment", refType: "ADJUSTMENT", atPrice: body.atPrice, date: body.date,
    });
    res.json(await Item.findById(item._id));
  },
};
