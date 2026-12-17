import mongoose from "mongoose";
import { config } from "./config.js";

export async function connectDb(dbName) {
  mongoose.set("strictQuery", true);
  await mongoose.connect(config.mongoUri, { dbName, serverSelectionTimeoutMS: 10000 });
  console.log(`[db] connected to MongoDB database "${dbName}"`);
}

// Exposes `id` instead of `_id`/`__v` in every JSON response.
export function jsonTransform(schema) {
  schema.set("toJSON", {
    virtuals: true,
    versionKey: false,
    transform: (_doc, ret) => {
      ret.id = String(ret._id);
      delete ret._id;
      return ret;
    },
  });
  schema.set("toObject", { virtuals: true, versionKey: false });
}

export const { Schema } = mongoose;
export const objectIdString = (value) => mongoose.isValidObjectId(value);
