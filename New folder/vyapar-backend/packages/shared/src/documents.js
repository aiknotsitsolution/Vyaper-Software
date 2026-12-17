import express from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { requireAuth, requireBusiness, requireInternal, requireWrite } from "./auth.js";
import { parseTaxRate } from "./calc.js";
import { Schema, jsonTransform } from "./db.js";
import { effectsStateFields } from "./effects.js";
import { createDocumentController } from "./controllers/documentController.js";
import { bool, money, optDate, optId, reqText, text } from "./validators.js";

const ObjectId = Schema.Types.ObjectId;

/** One collection holds every document type of a service; `slug` tells them apart. */
export function buildDocumentModel(modelName, collection, extraFields = {}) {
  const line = new Schema({
    itemId: ObjectId,
    name: { type: String, required: true },
    category: String,
    code: String,
    hsn: String,
    unit: String,
    description: String,
    qty: { type: Number, required: true },
    price: { type: Number, default: 0 },
    discountPct: Number,
    discountAmt: { type: Number, default: 0 },
    taxPct: { type: Number, default: 0 },
    taxInclusive: Boolean,
    taxableAmount: Number,
    taxAmt: Number,
    amount: Number,
  }, { _id: false });

  const schema = new Schema({
    businessId: { type: ObjectId, required: true },
    createdBy: ObjectId,
    slug: { type: String, required: true },
    docType: String,
    number: { type: String, required: true },
    date: { type: Date, default: Date.now },
    dueDate: Date,
    partyId: ObjectId,
    partyName: String,
    phone: String,
    stateOfSupply: String,
    paymentMode: String,
    items: [line],
    subTotal: Number,
    discountTotal: Number,
    taxTotal: Number,
    roundOff: Boolean,
    roundOffAmount: Number,
    total: { type: Number, required: true },
    advancePaid: { type: Number, default: 0 },
    paymentsApplied: { type: Number, default: 0 },
    paid: { type: Number, default: 0 },
    balance: { type: Number, default: 0 },
    status: { type: String, default: "open" },
    description: String,
    termsTitle: String,
    terms: String,
    referenceNumber: String,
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
  category: text(100),
  code: text(60),
  hsn: text(30),
  unit: text(30),
  description: text(300),
  qty: z.coerce.number({ invalid_type_error: "Quantity must be a number." }).positive("Quantity must be greater than zero."),
  price: z.coerce.number({ invalid_type_error: "Price must be a number." }).min(0, "Price cannot be negative."),
  discountPct: money,
  discountAmt: money,
  taxPct: money,
  taxInclusive: bool,
});
const lineSchema = z.preprocess((line) => (line && typeof line === "object"
  ? { ...line, name: line.name ?? line.item, taxPct: line.taxPct ?? parseTaxRate(line.tax) }
  : line), lineObject);

export const documentBodySchema = z.object({
  number: text(40),
  date: optDate,
  dueDate: optDate,
  partyId: optId,
  partyName: text(200),
  phone: text(30),
  stateOfSupply: text(80),
  paymentMode: text(50),
  items: z.array(lineSchema).min(1, "Add at least one item.").max(500),
  roundOff: bool,
  advancePaid: money,
  description: text(1000),
  termsTitle: text(80),
  terms: text(2000),
  referenceNumber: text(60),
  status: z.enum(["open", "closed", "draft"]).optional(),
});

/**
 * types: { [slug]: { docType, label, payable, party: 1|-1|0, stock: 1|-1|0, convertsTo?: [slug] } }
 * party controls the running balance; stock controls the item quantity effect.
 */
export function documentRouter({ Model, types }) {
  const router = express.Router();
  const internal = express.Router();
  const api = express.Router();
  const controller = createDocumentController({ Model, types, bodySchema: documentBodySchema });
  router.use("/internal", internal);
  router.use(api);

  api.use(requireAuth, requireBusiness);
  api.get("/:slug", controller.list);
  api.get("/:slug/:id", controller.get);
  api.post("/:slug", requireWrite, controller.create);
  api.put("/:slug/:id", requireWrite, controller.update);
  api.delete("/:slug/:id", requireWrite, controller.remove);
  api.post("/:slug/:id/cancel", requireWrite, controller.cancel);
  api.post("/:slug/:id/retry-effects", requireWrite, controller.retryEffects);
  api.post("/:slug/:id/convert", requireWrite, controller.convert);

  internal.use(requireInternal);
  internal.get("/documents/:id", controller.getInternalDocument);
  internal.post("/documents/:id/payments", controller.recordPayment);
  internal.get("/summary", controller.summary);
  internal.get("/trend", controller.trend);
  internal.get("/party/:partyId", controller.getPartyDocuments);
  return router;
}
