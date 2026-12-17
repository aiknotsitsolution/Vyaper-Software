import { Schema, jsonTransform } from "@vyapar/shared";
import mongoose from "mongoose";

const userSchema = new Schema({
  phone: String,
  email: String,
  name: String,
  lastLoginAt: Date,
}, { timestamps: true });
userSchema.index({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: "string" } } });
userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: "string" } } });
jsonTransform(userSchema);

const otpSchema = new Schema({
  identifier: { type: String, required: true, unique: true },
  codeHash: { type: String, required: true },
  expiresAt: { type: Date, required: true },
  attempts: { type: Number, default: 0 },
  lastSentAt: { type: Date, default: Date.now },
});
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // Mongo removes expired OTPs

const sessionSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  expiresAt: { type: Date, required: true },
  revokedAt: Date,
  userAgent: String,
  ip: String,
}, { timestamps: true });
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const User = mongoose.model("User", userSchema);
export const Otp = mongoose.model("Otp", otpSchema);
export const Session = mongoose.model("Session", sessionSchema);
