import mongoose from "mongoose";
import { Schema, jsonTransform } from "@myapp/shared";

import { ROLES } from "./constants.js";

const membershipSchema = new Schema({
  workspaceId: { type: Schema.Types.ObjectId, required: true },
  userId: { type: Schema.Types.ObjectId, required: true },
  role: { type: String, enum: ROLES, default: "staff" },
  isDefault: { type: Boolean, default: false },
  defaultUpdatedAt: { type: Date, default: Date.now },
}, { timestamps: true });
membershipSchema.index({ workspaceId: 1, userId: 1 }, { unique: true });
membershipSchema.index({ userId: 1 });
membershipSchema.index(
  { userId: 1, isDefault: 1 },
  { unique: true, partialFilterExpression: { isDefault: true } },
);
jsonTransform(membershipSchema);

export const Membership = mongoose.models.Membership || mongoose.model("Membership", membershipSchema);
