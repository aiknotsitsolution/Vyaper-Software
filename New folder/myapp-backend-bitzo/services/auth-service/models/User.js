import { Schema, jsonTransform } from "@myapp/shared";
import mongoose from "mongoose";

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, default: "My Account" },
  email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
  phone: { type: String, unique: true, sparse: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
}, { timestamps: true });
userSchema.set("toJSON", {
  virtuals: true, versionKey: false,
  transform: (_d, ret) => { ret.id = String(ret._id); delete ret._id; delete ret.passwordHash; return ret; },
});

export const User = mongoose.models.User || mongoose.model("User", userSchema);
