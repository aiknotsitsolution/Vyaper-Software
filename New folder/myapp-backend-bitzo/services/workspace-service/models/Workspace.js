import mongoose from "mongoose";
import { Schema, jsonTransform } from "@myapp/shared";

const workspaceSchema = new Schema({
  name: { type: String, required: true, trim: true },
  ownerId: { type: Schema.Types.ObjectId, required: true },
  currency: { type: String, default: "INR" },
  address: Schema.Types.Mixed, phone: String, email: String, gstin: String, businessType: String, category: String,
  logoUrl: String, signatureUrl: String, description: String, financialYearStart: Date,
  settings: { type: Schema.Types.Mixed, default: () => ({}) },
}, { timestamps: true });
jsonTransform(workspaceSchema);

export const Workspace = mongoose.models.Workspace || mongoose.model("Workspace", workspaceSchema);
