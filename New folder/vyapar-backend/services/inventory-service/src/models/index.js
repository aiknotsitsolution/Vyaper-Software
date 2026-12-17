import mongoose from "mongoose";
import { Schema, jsonTransform } from "@vyapar/shared";

const itemSchema = new Schema({
  businessId: { type: Schema.Types.ObjectId, required: true },
  createdBy: Schema.Types.ObjectId,
  type: { type: String, enum: ["Product", "Service"], default: "Product" },
  name: { type: String, required: true, trim: true },
  nameKey: { type: String, required: true },
  category: String, unit: String, code: String, hsn: String, barcode: String,
  imageUrl: String,
  salePrice: { type: Number, default: 0 }, salePriceTaxInclusive: Boolean,
  purchasePrice: { type: Number, default: 0 }, purchasePriceTaxInclusive: Boolean,
  tax: { type: String, default: "None" },
  taxPct: { type: Number, default: 0 },
  openingQuantity: { type: Number, default: 0 },
  stockAtPrice: { type: Number, default: 0 },
  stockDate: Date,
  minStock: { type: Number, default: 0 },
  location: String,
  onlinePrice: Number, onlineDescription: String,
  stock: { type: Number, default: 0 }, // current quantity - only changed through stock movements
}, { timestamps: true });
itemSchema.index({ businessId: 1, nameKey: 1 }, { unique: true });
itemSchema.index({ businessId: 1, code: 1 });
itemSchema.index({ businessId: 1, barcode: 1 });
itemSchema.pre("validate", function setKey() { this.nameKey = (this.name || "").trim().toLowerCase(); });
itemSchema.virtual("lowStock").get(function low() { return this.type === "Product" && this.minStock > 0 && this.stock <= this.minStock; });
itemSchema.virtual("stockValue").get(function value() { return this.type === "Product" ? Math.round(this.stock * this.purchasePrice * 100) / 100 : 0; });
jsonTransform(itemSchema);

const ledgerSchema = new Schema({
  businessId: { type: Schema.Types.ObjectId, required: true },
  itemId: { type: Schema.Types.ObjectId, required: true },
  delta: { type: Number, required: true },
  stockAfter: Number,
  reason: String, refType: String, refId: String, atPrice: Number,
  date: { type: Date, default: Date.now },
}, { timestamps: { createdAt: true, updatedAt: false } });
ledgerSchema.index({ businessId: 1, itemId: 1, date: -1 });
jsonTransform(ledgerSchema);

const categorySchema = new Schema({
  businessId: { type: Schema.Types.ObjectId, required: true },
  name: { type: String, required: true, trim: true },
}, { timestamps: true });
categorySchema.index({ businessId: 1, name: 1 }, { unique: true });
jsonTransform(categorySchema);

const unitSchema = new Schema({
  businessId: { type: Schema.Types.ObjectId, required: true },
  name: { type: String, required: true, trim: true },
  shortName: { type: String, trim: true },
  conversions: [{ unitName: { type: String, required: true }, factor: { type: Number, required: true, min: 0 } }],
}, { timestamps: true });
unitSchema.index({ businessId: 1, name: 1 }, { unique: true });
jsonTransform(unitSchema);

export const Item = mongoose.model("Item", itemSchema);
export const StockLedger = mongoose.model("StockLedger", ledgerSchema);
export const Category = mongoose.model("Category", categorySchema);
export const Unit = mongoose.model("Unit", unitSchema);
