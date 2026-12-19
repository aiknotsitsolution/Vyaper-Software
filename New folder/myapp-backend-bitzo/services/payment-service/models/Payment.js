import mongoose from "mongoose";
import { Schema, jsonTransform } from "@myapp/shared";

const paymentSchema = new Schema({
  workspaceId: { type: Schema.Types.ObjectId, required: true },
  createdBy: Schema.Types.ObjectId,
  orderId: { type: Schema.Types.ObjectId, required: true, index: true },
  amount: { type: Number, required: true, min: 0.01 },
  method: { type: String, enum: ["cash", "upi", "card", "bank"], default: "cash" },
  paidAt: { type: Date, default: Date.now },
  reference: String,
}, { timestamps: true });
paymentSchema.index({ workspaceId: 1, paidAt: -1 });
jsonTransform(paymentSchema);

export const Payment = mongoose.models.Payment || mongoose.model("Payment", paymentSchema);
