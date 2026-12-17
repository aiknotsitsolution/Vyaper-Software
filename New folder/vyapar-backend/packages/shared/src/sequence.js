import mongoose from "mongoose";

const counterSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, required: true },
  key: { type: String, required: true },
  seq: { type: Number, default: 0 },
});
counterSchema.index({ businessId: 1, key: 1 }, { unique: true });
const Counter = mongoose.models.Counter || mongoose.model("Counter", counterSchema);

// Atomic per-business running number (invoice no., expense no., ...).
export async function nextSequence(businessId, key) {
  const run = () => Counter.findOneAndUpdate(
    { businessId, key },
    { $inc: { seq: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );
  try {
    return (await run()).seq;
  } catch (error) {
    if (error?.code === 11000) return (await run()).seq; // lost the first-insert race
    throw error;
  }
}
