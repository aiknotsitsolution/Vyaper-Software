import mongoose from "mongoose";
import { Schema, jsonTransform } from "@myapp/shared";

const contactSchema = new Schema({
  workspaceId: { type: Schema.Types.ObjectId, required: true },
  createdBy: Schema.Types.ObjectId,
  name: { type: String, required: true, trim: true },
  nameKey: { type: String, required: true }, // lower-cased name for the per-workspace unique index
  type: { type: String, enum: ["customer", "supplier", "both"], default: "customer" },
  phone: String, email: String, gstin: String, address: Schema.Types.Mixed, notes: String,
  gstType: String, state: String,
  billingAddress: String, billingAddressLine1: String, billingAddressLine2: String,
  billingAddressCity: String, billingAddressState: String, billingAddressPincode: String,
  shippingAddress: String, shippingAddressLine1: String, shippingAddressLine2: String,
  shippingAddressCity: String, shippingAddressState: String, shippingAddressPincode: String,
  openingBalance: { type: Number, default: 0 }, balanceAsOf: Date,
  balanceType: { type: String, enum: ["toCollect", "toPay"], default: "toCollect" },
  creditLimit: { type: Number, default: 0 }, creditLimitUnlimited: { type: Boolean, default: true },
  creditPeriod: { type: Number, default: 0 }, additionalFields: { type: [Schema.Types.Mixed], default: [] },
}, { timestamps: true });
contactSchema.index({ workspaceId: 1, nameKey: 1 }, { unique: true });
contactSchema.pre("validate", function setNameKey() { this.nameKey = (this.name || "").trim().toLowerCase(); });
contactSchema.virtual("balance").get(function getBalance() { return this.openingBalance || 0; });
jsonTransform(contactSchema);

export const Contact = mongoose.models.Contact || mongoose.model("Contact", contactSchema);
