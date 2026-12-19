import { badRequest } from "@myapp/shared";
import { StockMovement } from "../models/index.js";

export async function applyStockChange(item, delta, movement) {
  const movementRecord = await StockMovement.create({ ...movement, delta });
  let updated;
  try {
    updated = await item.constructor.findOneAndUpdate({
      _id: item._id,
      workspaceId: item.workspaceId,
      ...(delta < 0 ? { stock: { $gte: -delta } } : {}),
    }, { $inc: { stock: delta } }, { new: true, runValidators: true });
  } catch (error) {
    try {
      await movementRecord.deleteOne();
    } catch (cleanupError) {
      console.error("[catalog] failed to remove uncommitted stock movement:", cleanupError);
      throw new Error("Stock update failed and its ledger entry could not be removed.");
    }
    throw error;
  }
  if (!updated) {
    await movementRecord.deleteOne();
    if (delta < 0) throw badRequest("Stock cannot go below zero.");
    throw badRequest("Item not found in this business.");
  }
  return updated;
}
