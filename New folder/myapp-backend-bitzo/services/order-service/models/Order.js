import mongoose from "mongoose";
import { Schema, jsonTransform } from "@myapp/shared";

const lineSchema = new Schema({
  itemId: Schema.Types.ObjectId,
  name: { type: String, required: true },
  qty: { type: Number, required: true },
  price: { type: Number, required: true },
  taxRate: { type: Number, default: 0 },
  amount: Number,
}, { _id: false });

const orderSchema = new Schema({
  workspaceId: { type: Schema.Types.ObjectId, required: true },
  createdBy: Schema.Types.ObjectId,
  number: { type: Number, required: true },
  contactId: { type: Schema.Types.ObjectId, required: true },
  status: { type: String, enum: ["draft", "confirmed", "paid", "cancelled"], default: "confirmed" },
  lines: { type: [lineSchema], validate: [(v) => v.length > 0, "Add at least one line."] },
  subtotal: Number, tax: Number, total: Number,
  paidAmount: { type: Number, default: 0 },
  dueDate: Date,
  notes: String,
}, { timestamps: true });
orderSchema.index({ workspaceId: 1, number: 1 }, { unique: true });
orderSchema.virtual("dueAmount").get(function due() { return Math.max(0, Math.round(((this.total || 0) - (this.paidAmount || 0)) * 100) / 100); });
jsonTransform(orderSchema);

export const Order = mongoose.models.Order || mongoose.model("Order", orderSchema);
