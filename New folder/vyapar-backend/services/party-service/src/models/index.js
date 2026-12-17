import mongoose from "mongoose";
import { Schema, jsonTransform } from "@vyapar/shared";

const addressFields = {};
for (const side of ["billing", "shipping"]) {
  addressFields[`${side}Address`] = String;
  for (const part of ["Line1", "Line2", "City", "State", "Pincode"]) addressFields[`${side}Address${part}`] = String;
}

const partySchema = new Schema({
  businessId: { type: Schema.Types.ObjectId, required: true },
  createdBy: Schema.Types.ObjectId,
  name: { type: String, required: true, trim: true },
  nameKey: { type: String, required: true }, // lower-cased name for the per-business unique index
  gstin: String, phone: String, email: String, gstType: String, state: String,
  ...addressFields,
  creditLimit: Number, creditLimitUnlimited: { type: Boolean, default: true },
  openingBalance: { type: Number, default: 0 },
  balanceType: { type: String, enum: ["toCollect", "toPay"], default: "toCollect" },
  balanceAsOf: Date,
  group: String,
  additionalFields: [{ _id: false, name: String, value: String }],
  // Running balance: positive = party owes us (To Collect), negative = we owe the party (To Pay).
  balance: { type: Number, default: 0 },
}, { timestamps: true });
partySchema.index({ businessId: 1, nameKey: 1 }, { unique: true });
partySchema.index({ businessId: 1, phone: 1 });
partySchema.pre("validate", function setNameKey() { this.nameKey = (this.name || "").trim().toLowerCase(); });
partySchema.virtual("amount").get(function amount() { return Math.abs(this.balance || 0).toFixed(2); });
partySchema.virtual("balanceStatus").get(function status() {
  if (!this.balance) return "settled";
  return this.balance > 0 ? "toCollect" : "toPay";
});
jsonTransform(partySchema);

const ledgerSchema = new Schema({
  businessId: { type: Schema.Types.ObjectId, required: true },
  partyId: { type: Schema.Types.ObjectId, required: true },
  delta: { type: Number, required: true },
  balanceAfter: Number,
  reason: String, refType: String, refId: String,
}, { timestamps: { createdAt: true, updatedAt: false } });
ledgerSchema.index({ businessId: 1, partyId: 1, createdAt: -1 });
jsonTransform(ledgerSchema);

export const Party = mongoose.model("Party", partySchema);
export const PartyLedger = mongoose.model("PartyLedger", ledgerSchema);
