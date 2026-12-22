import mongoose from "mongoose";
import { Schema, jsonTransform } from "@myapp/shared";

const itemSchema = new Schema({
  workspaceId: { type: Schema.Types.ObjectId, required: true },
  createdBy: Schema.Types.ObjectId,
  name: { type: String, required: true, trim: true },
  nameKey: { type: String, required: true },
  sku: String, code: String, unit: { type: String, default: "pcs" }, category: String,
  price: { type: Number, default: 0 },
  salePrice: Number, purchasePrice: Number, imageUrl: String, hsn: String, description: String,
  tax: String, minStock: Number, stockAtPrice: Number, stockDate: Date, location: String, onlinePrice: Number,
  taxRate: { type: Number, default: 0 },
  stock: { type: Number, default: 0 },
  openingQuantity: Number, type: { type: String, enum: ["Product", "Service"], default: "Product" },
  categoryId: Schema.Types.ObjectId,
  customFields: { type: Schema.Types.Mixed, default: {} },
  mrp: Schema.Types.Mixed,
  serial: String,
  batch: String,
  expiry: String,
  manufacturingDate: String,
  model: String,
  size: String,
  wholesalePrice: Number,
  discount: Number,
}, { timestamps: true });
itemSchema.index({ workspaceId: 1, nameKey: 1 }, { unique: true });
itemSchema.pre("validate", function setNameKey() { this.nameKey = (this.name || "").trim().toLowerCase(); });
jsonTransform(itemSchema);

export const Item = mongoose.models.Item || mongoose.model("Item", itemSchema);
