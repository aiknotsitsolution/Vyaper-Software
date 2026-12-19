import mongoose from "mongoose";
import { Schema, jsonTransform } from "@myapp/shared";

const categorySchema = new Schema({
  workspaceId: { type: Schema.Types.ObjectId, required: true },
  createdBy: Schema.Types.ObjectId,
  name: { type: String, required: true, trim: true },
}, { timestamps: true });
categorySchema.index({ workspaceId: 1, name: 1 }, { unique: true });
jsonTransform(categorySchema);

export const Category = mongoose.models.Category || mongoose.model("Category", categorySchema);
