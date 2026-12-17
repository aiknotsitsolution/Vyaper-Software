import mongoose from "mongoose";
import { Schema, jsonTransform } from "@vyapar/shared";

const businessSchema = new Schema({
  name: { type: String, required: true, trim: true },
  phone: String,
  email: String,
  category: { type: String, default: "Other" },
  gstin: String,
  pan: String,
  address: { line1: String, line2: String, city: String, state: String, pincode: String, country: { type: String, default: "India" } },
  businessType: String,
  logoUrl: String,
  signatureUrl: String,
  ownerId: { type: Schema.Types.ObjectId, required: true, index: true },
  settings: {
    currency: { type: String, default: "INR" },
    gstEnabled: { type: Boolean, default: false },
    invoicePrefix: { type: String, default: "" },
    roundOffDefault: { type: Boolean, default: true },
    stockEnabled: { type: Boolean, default: true },
  },
  financialYear: { label: String, startDate: Date, endDate: Date },
  deletedAt: Date,
}, { timestamps: true });
jsonTransform(businessSchema);

const membershipSchema = new Schema({
  businessId: { type: Schema.Types.ObjectId, required: true },
  userId: { type: Schema.Types.ObjectId, required: true },
  role: { type: String, enum: ["owner", "admin", "staff", "viewer"], default: "staff" },
}, { timestamps: true });
membershipSchema.index({ businessId: 1, userId: 1 }, { unique: true });
membershipSchema.index({ userId: 1 });

export const Business = mongoose.model("Business", businessSchema);
export const Membership = mongoose.model("Membership", membershipSchema);
