import mongoose from "mongoose";
import { Schema } from "@myapp/shared";

const otpChallengeSchema = new Schema({
  destination: { type: String, required: true },
  channel: { type: String, enum: ["email", "phone"], required: true },
  codeHash: { type: String, required: true },
  expiresAt: { type: Date, required: true },
  lastSentAt: { type: Date, required: true },
  attempts: { type: Number, default: 0 },
}, { timestamps: true });

otpChallengeSchema.index({ destination: 1 }, { unique: true });
otpChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const OtpChallenge = mongoose.models.OtpChallenge || mongoose.model("OtpChallenge", otpChallengeSchema);
