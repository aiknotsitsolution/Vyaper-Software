import mongoose from "mongoose";
import { Schema, jsonTransform } from "@myapp/shared";

const businessTermSchema = new Schema({
  workspaceId: { type: Schema.Types.ObjectId, required: true },
  title: { type: String, required: true, trim: true, maxlength: 80 },
  titleKey: { type: String, required: true, trim: true, lowercase: true },
  content: { type: String, required: true, trim: true, maxlength: 2000 },
  appliesTo: { type: [String], required: true, default: [] },
  createdBy: { type: Schema.Types.ObjectId, required: true },
  updatedBy: { type: Schema.Types.ObjectId, required: true },
}, { timestamps: true });

businessTermSchema.index({ workspaceId: 1, titleKey: 1 }, { unique: true });
businessTermSchema.index({ workspaceId: 1, updatedAt: -1 });
jsonTransform(businessTermSchema);

export const BusinessTerm = mongoose.models.BusinessTerm || mongoose.model("BusinessTerm", businessTermSchema);
