import mongoose from "mongoose";
import { Schema, jsonTransform } from "@myapp/shared";

const stockMovementSchema = new Schema({
  workspaceId: { type: Schema.Types.ObjectId, required: true },
  itemId: { type: Schema.Types.ObjectId, required: true },
  createdBy: Schema.Types.ObjectId,
  delta: { type: Number, required: true },
  reason: String,
}, { timestamps: true });
stockMovementSchema.index({ workspaceId: 1, itemId: 1, createdAt: -1 });
jsonTransform(stockMovementSchema);

export const StockMovement = mongoose.models.StockMovement || mongoose.model("StockMovement", stockMovementSchema);
