import mongoose from "mongoose";
import { Schema, jsonTransform } from "@myapp/shared";

const documentSchema = new Schema({
  workspaceId: { type: Schema.Types.ObjectId, required: true },
  createdBy: Schema.Types.ObjectId,
  direction: { type: String, enum: ["sale", "purchase"], required: true },
  type: { type: String, required: true },
  number: { type: String, required: true },
  date: { type: Date, default: Date.now },
  bankDetails: Schema.Types.Mixed,
  partyId: Schema.Types.ObjectId,
  partyName: String,
  phone: String,
  stateOfSupply: String,
  items: { type: [Schema.Types.Mixed], default: [] },
  subtotal: { type: Number, default: 0 },
  taxTotal: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
  paid: { type: Number, default: 0 },
  balance: { type: Number, default: 0 },
  status: { type: String, enum: ["draft", "confirmed", "paid", "cancelled"], default: "confirmed" },
  roundOffAmount: { type: Number, default: 0 },
  paymentMode: String,
  description: String,
  termsTitle: String,
  terms: String,
  termsApplicable: { type: [String], default: [] },
  attachment: {
    name: String,
    type: String,
    size: Number,
    data: String,
  },
  convertedFrom: Schema.Types.ObjectId,
}, { timestamps: true });

documentSchema.index({ workspaceId: 1, direction: 1, type: 1, number: 1 }, { unique: true });
documentSchema.index({ workspaceId: 1, direction: 1, partyId: 1, date: -1 });
documentSchema.virtual("received").get(function received() { return this.direction === "sale" ? this.paid : undefined; });
jsonTransform(documentSchema);

export const Document = mongoose.models.BusinessDocument || mongoose.model("BusinessDocument", documentSchema);
