import mongoose from "mongoose";
import { z } from "zod";
import {
  asyncHandler, badRequest, findScoped, money, notFound, optDate, optId, paging, reqText, signedNumber, text,
} from "@myapp/shared";
import { Category, Item, StockMovement, Unit } from "../models/index.js";
import { applyStockChange } from "../services/stockService.js";

const defaultUnits = [
  { name: "BAGS", shortName: "Bag" },
  { name: "BOTTLES", shortName: "Btl" },
  { name: "BOX", shortName: "Box" },
  { name: "BUNDLES", shortName: "Bdl" },
  { name: "CANS", shortName: "Can" },
  { name: "CARTONS", shortName: "Ctn" },
  { name: "CUBIC METER", shortName: "Mtq" },
  { name: "DAY", shortName: "Day" },
  { name: "DOZENS", shortName: "Dzn" },
  { name: "GRAMMES", shortName: "Gm" },
  { name: "HOUR", shortName: "Hur" },
  { name: "KILOGRAMS", shortName: "Kg" },
  { name: "KILOMETER", shortName: "Kmt" },
  { name: "LITRE", shortName: "Ltr" },
  { name: "METERS", shortName: "Mtr" },
  { name: "MILILITRE", shortName: "Ml" },
  { name: "NUMBERS", shortName: "Nos" },
  { name: "PACKS", shortName: "Pac" },
  { name: "PAIRS", shortName: "Prs" },
  { name: "PIECES", shortName: "Pcs" },
  { name: "QUINTAL", shortName: "Qtl" },
  { name: "ROLLS", shortName: "Rol" },
  { name: "SERVICE", shortName: "Ser" },
  { name: "SET", shortName: "Set" },
  { name: "SQUARE FEET", shortName: "Sqf" },
  { name: "SQUARE METERS", shortName: "Sqm" },
  { name: "TABLETS", shortName: "Tbs" },
  { name: "TON / METRIC TON", shortName: "Ton" },
  { name: "UNIT", shortName: "Unit" },
];

const itemSchema = z.object({
  name: reqText("Item name"),
  sku: text(60), code: text(60), unit: text(30), category: text(100),
  price: money, salePrice: money, purchasePrice: money, imageUrl: text(2000), hsn: text(20), description: text(1000),
  tax: text(40), minStock: money, stockAtPrice: money,
  location: text(100), onlinePrice: money,
  customFields: z.record(z.string()).optional(),
  mrp: z.union([z.string(), z.number()]).optional(),
  serial: z.string().optional(),
  batch: z.string().optional(),
  expiry: z.string().optional(),
  manufacturingDate: z.string().optional(),
  model: z.string().optional(),
  size: z.string().optional(),
  wholesalePrice: z.union([z.string(), z.number()]).optional(),
  discount: z.union([z.string(), z.number()]).optional(),
  type: z.enum(["Product", "Service"]).optional(),
  taxRate: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.coerce.number().min(0).max(100).optional()),
  stock: signedNumber, openingQuantity: signedNumber, categoryId: optId, stockDate: optDate,
});

const unitConversionSchema = z.union([
  z.object({
    baseUnitId: reqText("Base unit id", 64),
    baseUnitName: reqText("Base unit", 60),
    baseUnitShortName: text(20),
    rate: z.coerce.number().finite().min(0),
    secondaryUnitId: reqText("Secondary unit id", 64),
    secondaryUnitName: reqText("Secondary unit", 60),
    secondaryUnitShortName: text(20),
  }),
  z.object({
    unitName: reqText("Unit name", 60),
    factor: z.coerce.number().finite().min(0),
  }),
]);

export const itemCrudConfig = {
  Model: Item,
  createSchema: itemSchema,
  searchFields: ["name", "sku", "code"],
  filterFields: ["categoryId", "type"],
  defaultSort: "name",
  hooks: {
    beforeCreate(_req, data) {
      const taxRate = (data.taxRate ?? Number.parseFloat(String(data.tax || "").replace(/[^\d.]/g, ""))) || 0;
      return {
        ...data,
        price: data.price ?? data.salePrice ?? 0,
        taxRate,
        stock: data.stock ?? data.openingQuantity ?? 0,
        sku: data.sku || data.code,
      };
    },
  },
};
export const categoryCrudConfig = {
  Model: Category, createSchema: z.object({ name: reqText("Category name", 100) }), searchFields: ["name"], defaultSort: "name",
};

export const adjustStock = asyncHandler(async (req, res) => {
  const { delta, reason } = z.object({ delta: z.coerce.number().finite(), reason: text(200) }).parse(req.body);
  const item = await findScoped(Item, req);
  if (!item) throw notFound();
  res.json((await applyStockChange(item, delta, { workspaceId: req.workspaceId, itemId: item._id, createdBy: req.user.id, reason })).toJSON());
});

function listResponse(data, req) {
  const { page, limit } = paging(req.query);
  return { data, pagination: { page, limit, total: data.length, pages: data.length ? 1 : 0 } };
}

export const listUnits = asyncHandler(async (req, res) => {
  const existingUnits = await Unit.find({ workspaceId: req.workspaceId }).select("_id name defaultKey");
  const byName = new Map(existingUnits.map((unit) => [unit.name.trim().toLowerCase(), unit]));
  const byDefaultKey = new Map(existingUnits.filter((unit) => unit.defaultKey).map((unit) => [unit.defaultKey, unit]));
  await Unit.bulkWrite(defaultUnits.map((unit) => {
    const defaultKey = unit.shortName.toLowerCase();
    const existing = byName.get(unit.name.toLowerCase()) || byDefaultKey.get(defaultKey);
    return existing
      ? {
        updateOne: {
          filter: { _id: existing._id },
          update: { $set: { defaultKey, isDefault: true } },
        },
      }
      : {
        updateOne: {
          filter: { workspaceId: req.workspaceId, defaultKey },
          update: { $setOnInsert: { ...unit, defaultKey, isDefault: true, workspaceId: req.workspaceId } },
          upsert: true,
        },
      };
  }), { ordered: true });
  const units = await Unit.find({ workspaceId: req.workspaceId }).sort("name");
  res.json(listResponse(units.map((unit) => unit.toJSON()), req));
});

export const createUnit = asyncHandler(async (req, res) => {
  const data = z.object({ name: reqText("Unit name", 60), shortName: text(20) }).parse(req.body);
  const unit = await Unit.create({ ...data, workspaceId: req.workspaceId, createdBy: req.user.id });
  res.status(201).json(unit.toJSON());
});

export const updateUnit = asyncHandler(async (req, res) => {
  const data = z.object({
    name: reqText("Unit name", 60).optional(),
    shortName: text(20),
    conversions: z.array(unitConversionSchema).max(1000).optional(),
  }).parse(req.body);
  const linkedUnits = (data.conversions || []).filter((conversion) => conversion.baseUnitId);
  const linkedUnitIds = linkedUnits.flatMap((conversion) => [conversion.baseUnitId, conversion.secondaryUnitId]);
  if (linkedUnits.some((conversion) => conversion.baseUnitId !== req.params.id)
    || linkedUnitIds.some((id) => !mongoose.isValidObjectId(id))) {
    throw badRequest("Each conversion must reference valid units and be saved on its base unit.");
  }
  const uniqueLinkedUnitIds = [...new Set(linkedUnitIds)];
  if (uniqueLinkedUnitIds.length) {
    const foundUnits = await Unit.countDocuments({
      workspaceId: req.workspaceId,
      _id: { $in: uniqueLinkedUnitIds },
    });
    if (foundUnits !== uniqueLinkedUnitIds.length) throw badRequest("Choose units from this business.");
  }
  const unit = await Unit.findOneAndUpdate({ _id: req.params.id, workspaceId: req.workspaceId }, data, { new: true, runValidators: true });
  if (!unit) throw notFound();
  res.json(unit.toJSON());
});

export const deleteUnit = asyncHandler(async (req, res) => {
  const unit = await Unit.findOne({ _id: req.params.id, workspaceId: req.workspaceId });
  if (!unit) throw notFound();
  if (unit.isDefault) throw badRequest("Default units cannot be deleted.");
  await unit.deleteOne();
  res.status(204).end();
});

export const getItemImages = asyncHandler(async (req, res) => {
  const ids = String(req.query.ids || "").split(",").filter((id) => mongoose.isValidObjectId(id));
  const items = ids.length ? await Item.find({ _id: { $in: ids }, workspaceId: req.workspaceId }).select("_id imageUrl") : [];
  res.json({ data: items.map((item) => ({ id: String(item._id), imageUrl: item.imageUrl })) });
});

export const lowStock = asyncHandler(async (req, res) => {
  const items = await Item.find({ workspaceId: req.workspaceId, type: { $ne: "Service" }, $expr: { $lte: ["$stock", 5] } }).sort("stock").limit(200);
  res.json({ data: items.map((item) => item.toJSON()) });
});

export const itemLedger = asyncHandler(async (req, res) => {
  const item = await findScoped(Item, req);
  if (!item) throw notFound();
  const { page, limit, skip } = paging(req.query);
  const [data, total] = await Promise.all([
    StockMovement.find({ workspaceId: req.workspaceId, itemId: item._id }).sort("-createdAt").skip(skip).limit(limit),
    StockMovement.countDocuments({ workspaceId: req.workspaceId, itemId: item._id }),
  ]);
  res.json({ data: data.map((entry) => entry.toJSON()), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const importItems = asyncHandler(async (req, res) => {
  const items = z.object({ items: z.array(itemSchema).min(1).max(500) }).parse(req.body).items;
  const created = await Item.create(items.map((item) => ({ ...item, workspaceId: req.workspaceId, createdBy: req.user.id })), { ordered: false });
  res.status(201).json({ imported: created.length, data: created.map((item) => item.toJSON()) });
});

export const bulkUpdateItems = asyncHandler(async (req, res) => {
  const { updates } = z.object({
    updates: z.array(z.object({ id: z.string().refine(mongoose.isValidObjectId), data: itemSchema.partial() })).min(1).max(500),
  }).parse(req.body);
  const results = await Promise.all(updates.map(({ id, data }) => Item.findOneAndUpdate(
    { _id: id, workspaceId: req.workspaceId }, data, { new: true, runValidators: true },
  )));
  if (results.some((item) => !item)) throw notFound("One or more items were not found in this business.");
  res.json({ updated: results.length, data: results.map((item) => item.toJSON()) });
});

// ---------- internal ----------
export const getInternalItem = asyncHandler(async (req, res) => {
  const { workspaceId } = req.query;
  if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(workspaceId)) throw badRequest("Valid id and workspaceId required.");
  const item = await Item.findOne({ _id: req.params.id, workspaceId });
  if (!item) throw notFound("Item not found.");
  res.json(item.toJSON());
});

export const internalStockSummary = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.query.workspaceId)) throw badRequest("workspaceId is required.");
  const workspaceId = new mongoose.Types.ObjectId(String(req.query.workspaceId));
  const [rows, lowStockCount] = await Promise.all([
    Item.aggregate([
      { $match: { workspaceId, type: { $ne: "Service" } } },
      { $group: { _id: null, stockValue: { $sum: { $multiply: ["$stock", "$price"] } }, count: { $sum: 1 } } },
    ]),
    Item.countDocuments({ workspaceId, type: { $ne: "Service" }, $expr: { $lte: ["$stock", 5] } }),
  ]);
  res.json({ stockValue: rows[0]?.stockValue || 0, itemCount: rows[0]?.count || 0, lowStockCount });
});

export const internalAdjustStock = asyncHandler(async (req, res) => {
  const { delta, reason, createdBy } = z.object({
    delta: z.coerce.number().finite(),
    reason: text(200),
    createdBy: optId,
  }).parse(req.body);
  const workspaceId = String(req.query.workspaceId || "");
  if (!mongoose.isValidObjectId(workspaceId) || !mongoose.isValidObjectId(req.params.id)) {
    throw badRequest("Valid item id and workspaceId are required.");
  }
  const item = await Item.findOne({ _id: req.params.id, workspaceId });
  if (!item) throw notFound("Item not found.");
  res.json((await applyStockChange(item, delta, {
    workspaceId, itemId: item._id, createdBy, reason,
  })).toJSON());
});
