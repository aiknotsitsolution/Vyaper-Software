import mongoose from "mongoose";
import { Schema, jsonTransform } from "@myapp/shared";

const unitSchema = new Schema({
  workspaceId: { type: Schema.Types.ObjectId, required: true },
  createdBy: Schema.Types.ObjectId,
  name: { type: String, required: true, trim: true },
  shortName: { type: String, trim: true },
  defaultKey: { type: String },
  isDefault: { type: Boolean, default: false },
  conversions: { type: [Schema.Types.Mixed], default: [] },
}, { timestamps: true });
unitSchema.index({ workspaceId: 1, name: 1 }, { unique: true });
unitSchema.index(
  { workspaceId: 1, defaultKey: 1 },
  { unique: true, partialFilterExpression: { defaultKey: { $type: "string" } } },
);
jsonTransform(unitSchema);

export const Unit = mongoose.models.Unit || mongoose.model("Unit", unitSchema);
