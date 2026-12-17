import express from "express";
import { z } from "zod";
import {
  asyncHandler, conflict, crudRouter, money, parseTaxRate,
  reqText, requireAuth, requireBusiness, requireInternal, requireWrite, text,
} from "@vyapar/shared";
import { Category, Item, StockLedger, Unit } from "../models/index.js";
import { inventoryController, itemSchema } from "../controllers/index.js";

const nameSchema = z.object({ name: reqText("Name", 80), shortName: text(20) });
const unitSchema = nameSchema.extend({
  conversions: z.array(z.object({
    unitName: reqText("Unit name", 80),
    factor: z.coerce.number().finite().positive("Conversion factor must be greater than zero."),
  })).max(50).optional(),
});

export function inventoryRoutes() {
  const router = express.Router();
  const internal = express.Router();
  router.use("/internal", internal);

  // ---------- internal ----------
  internal.use(requireInternal);
  // Called by sales / purchase services. Idempotency is handled by the caller's effectsState.
  internal.post("/stock", asyncHandler(inventoryController.moveStock));
  internal.get("/summary", asyncHandler(inventoryController.summary));

  // ---------- categories & units (mounted before /:id so they are not treated as item ids) ----------
  router.use("/categories", crudRouter({ Model: Category, createSchema: nameSchema.pick({ name: true }), searchFields: ["name"], defaultSort: "name" }));
  router.use("/units", crudRouter({ Model: Unit, createSchema: unitSchema, searchFields: ["name", "shortName"], defaultSort: "name" }));

  const guard = [requireAuth, requireBusiness];

  router.get("/low-stock", guard, asyncHandler(inventoryController.lowStock));
  router.get("/images", guard, asyncHandler(inventoryController.getItemImages));
  router.post("/import", guard, requireWrite, asyncHandler(inventoryController.importItems));

  // Bulk price/tax/category edits: { updates: [{ id, salePrice?, purchasePrice?, tax?, ... }] }
  router.patch("/bulk", guard, requireWrite, asyncHandler(inventoryController.bulkUpdate));
  router.get("/:id/ledger", guard, asyncHandler(inventoryController.ledger));
  router.post("/:id/adjust", guard, requireWrite, asyncHandler(inventoryController.adjust));

  router.use(crudRouter({
    Model: Item,
    createSchema: itemSchema,
    select: "-imageUrl",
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
