import { Schema, jsonTransform } from "@myapp/shared";
import mongoose from "mongoose";

const sessionSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  expiresAt: { type: Date, required: true },
  revokedAt: Date,
  userAgent: String,
}, { timestamps: true });
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // Mongo removes expired sessions
jsonTransform(sessionSchema);

export const Session = mongoose.models.Session || mongoose.model("Session", sessionSchema);
