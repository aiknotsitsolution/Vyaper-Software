import mongoose from "mongoose";
import { Schema, jsonTransform } from "@myapp/shared";

const unitSchema = new Schema({
  workspaceId: { type: Schema.Types.ObjectId, required: true },
  createdBy: Schema.Types.ObjectId,
  name: { type: String, required: true, trim: true },
  shortName: { type: String, trim: true },
  conversions: { type: [Schema.Types.Mixed], default: [] },
}, { timestamps: true });
unitSchema.index({ workspaceId: 1, name: 1 }, { unique: true });
jsonTransform(unitSchema);

export const Unit = mongoose.models.Unit || mongoose.model("Unit", unitSchema);
