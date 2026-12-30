import mongoose from "mongoose";
import { Schema, jsonTransform } from "@myapp/shared";

const financeRecordSchema = new Schema({
  workspaceId: { type: Schema.Types.ObjectId, required: true },
  createdBy: Schema.Types.ObjectId,
  resource: { type: String, required: true, index: true },
  data: { type: Schema.Types.Mixed, required: true, default: () => ({}) },
}, { timestamps: true });
financeRecordSchema.index({ workspaceId: 1, resource: 1, createdAt: -1 });
financeRecordSchema.index({ workspaceId: 1, resource: 1, "data.name": 1 });
financeRecordSchema.index(
  { workspaceId: 1, resource: 1, "data.number": 1 },
  { unique: true, partialFilterExpression: { resource: "expenses", "data.number": { $type: "string" } } },
);
financeRecordSchema.index(
  { workspaceId: 1 },
  { unique: true, partialFilterExpression: { resource: "cash" } },
);
financeRecordSchema.set("toJSON", {
  virtuals: true,
  versionKey: false,
  transform: (_doc, ret) => {
    const data = ret.data || {};
    delete ret.data;
    ret.id = String(ret._id);
    delete ret._id;
    return { ...ret, ...data };
  },
});

export const FinanceRecord = mongoose.models.FinanceRecord || mongoose.model("FinanceRecord", financeRecordSchema);
