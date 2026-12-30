import mongoose from "mongoose";
import { z } from "zod";
import {
  asyncHandler, badRequest, conflict, internalRequest, config, nextSequence, notFound, paging, text,
} from "@myapp/shared";
import { FinanceRecord } from "../models/index.js";

const resources = new Set([
  "cash", "expenses", "expense-categories", "payment-types", "payment-in", "payment-out",
  "bank-accounts", "loans", "cheques",
]);
const money = z.coerce.number().finite().min(0);
const recordSchema = z.object({
  name: text(120), date: z.coerce.date().optional(), amount: money.optional(), openingBalance: money.optional(),
  currentBalance: money.optional(), partyId: text(80), partyName: text(160), paymentType: text(60),
  description: text(1000), items: z.array(z.record(z.string(), z.unknown())).max(200).optional(),
}).passthrough();
const reservedRecordFields = new Set([
  "_id", "id", "__v", "workspaceId", "createdBy", "resource", "createdAt", "updatedAt",
]);
const safeData = (data) => Object.fromEntries(
  Object.entries(data).filter(([key]) => !reservedRecordFields.has(key)),
);

export function getFinancialBalanceEffect(resource, data) {
  if (!["payment-in", "payment-out", "expenses"].includes(resource)) return null;
  const amount = Number(data.amount);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const direction = resource === "payment-in" ? 1 : -1;
  if (data.bankAccountId) {
    return { type: "bank", accountId: String(data.bankAccountId), delta: direction * amount };
  }
  if (String(data.paymentType || "").toLowerCase() === "cash") {
    return { type: "cash", delta: direction * amount };
  }
  return null;
}

function resourceOf(req) {
  const resource = String(req.params.resource || "");
  if (!resources.has(resource)) throw notFound("Finance resource not found.");
  return resource;
}

function serialize(record) {
  const { data = {}, ...meta } = record.toJSON();
  return { ...meta, ...data, resource: record.resource };
}

async function changeCashBalance(workspaceId, delta, createdBy) {
  let cash = await FinanceRecord.findOne({ workspaceId, resource: "cash" });
  if (!cash) {
    if (delta < 0) throw badRequest("Cash balance cannot go below zero.");
    try {
      cash = await FinanceRecord.create({
        workspaceId, createdBy, resource: "cash", data: { currentBalance: 0 },
      });
    } catch (error) {
      if (error?.code !== 11000) throw error;
      cash = await FinanceRecord.findOne({ workspaceId, resource: "cash" });
      if (!cash) throw error;
    }
  }
  const updated = await FinanceRecord.updateOne({
    _id: cash._id,
    workspaceId,
    resource: "cash",
    ...(delta < 0 ? { "data.currentBalance": { $gte: -delta } } : {}),
  }, { $inc: { "data.currentBalance": delta } });
  if (updated.modifiedCount !== 1) throw badRequest("Cash balance cannot go below zero.");
}

async function changeBankBalance(workspaceId, accountId, delta) {
  await getAccount(workspaceId, accountId);
  const updated = await FinanceRecord.updateOne({
    _id: accountId,
    workspaceId,
    resource: "bank-accounts",
    ...(delta < 0 ? { "data.currentBalance": { $gte: -delta } } : {}),
  }, { $inc: { "data.currentBalance": delta } });
  if (updated.modifiedCount !== 1) {
    if (delta < 0) throw badRequest("Bank account balance cannot go below zero.");
    throw notFound("Bank account not found.");
  }
}

async function applyFinancialBalanceEffect(workspaceId, userId, effect, record) {
  if (effect.type === "bank") {
    await changeBankBalance(workspaceId, effect.accountId, effect.delta);
    return;
  }

  await changeCashBalance(workspaceId, effect.delta, userId);
  try {
    await FinanceRecord.create({
      workspaceId,
      createdBy: userId,
      resource: "cash-entry",
      data: {
        type: effect.delta > 0 ? "add" : "reduce",
        amount: Math.abs(effect.delta),
        delta: effect.delta,
        date: record.data.date || new Date(),
        description: record.data.description || "",
        sourceRecordId: String(record._id),
        sourceResource: record.resource,
      },
    });
  } catch (error) {
    try {
      await changeCashBalance(workspaceId, -effect.delta, userId);
    } catch (rollbackError) {
      console.error("[finance] cash balance rollback failed:", rollbackError);
      throw new Error("Payment was not saved and its cash balance could not be restored.");
    }
    throw error;
  }
}

async function reverseFinancialBalanceEffect(workspaceId, userId, effect, record) {
  if (effect.type === "bank") {
    await changeBankBalance(workspaceId, effect.accountId, -effect.delta);
    return;
  }

  await changeCashBalance(workspaceId, -effect.delta, userId);
  try {
    await FinanceRecord.deleteOne({
      workspaceId,
      resource: "cash-entry",
      "data.sourceRecordId": String(record._id),
      "data.sourceResource": record.resource,
    });
  } catch (error) {
    try {
      await changeCashBalance(workspaceId, effect.delta, userId);
    } catch (rollbackError) {
      console.error("[finance] cash balance restore failed:", rollbackError);
      throw new Error("Payment deletion failed and its cash balance could not be restored.");
    }
    throw error;
  }
}

export const listFinanceRecords = asyncHandler(async (req, res) => {
  const resource = resourceOf(req);
  const { page, limit, skip } = paging(req.query);
  const filter = { workspaceId: req.workspaceId, resource };
  const from = req.query.from ? new Date(String(req.query.from)) : null;
  const to = req.query.to ? new Date(String(req.query.to)) : null;
  if (from && Number.isNaN(from.getTime())) throw badRequest("Invalid `from` date.");
  if (to && Number.isNaN(to.getTime())) throw badRequest("Invalid `to` date.");
  if (from || to) {
    filter["data.date"] = {};
    if (from) filter["data.date"].$gte = from;
    if (to) {
      to.setHours(23, 59, 59, 999);
      filter["data.date"].$lte = to;
    }
  }
  const [records, total] = await Promise.all([
    FinanceRecord.find(resource === "cash"
      ? { workspaceId: req.workspaceId, resource: "cash-entry" }
      : filter).sort("-createdAt").skip(skip).limit(limit),
    FinanceRecord.countDocuments(resource === "cash"
      ? { workspaceId: req.workspaceId, resource: "cash-entry" }
      : filter),
  ]);
  if (resource === "cash") {
    const balanceRecord = await FinanceRecord.findOne({ workspaceId: req.workspaceId, resource: "cash" });
    return res.json({
      balance: Number(balanceRecord?.data.currentBalance || 0),
      data: records.map(serialize),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  }
  res.json({ data: records.map(serialize), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export async function createFinanceRecordData(req, resourceName, body) {
  const resource = resourceName || resourceOf(req);
  const data = safeData(recordSchema.parse(body));
  if (["expense-categories", "payment-types"].includes(resource) && !data.name) {
    throw badRequest("Name is required.");
  }
  const amount = Number(data.amount ?? data.loanAmount ?? data.currentBalance);
  if (["payment-in", "payment-out", "expenses", "cheques", "loans"].includes(resource) && !(amount > 0) && !Array.isArray(data.items)) {
    throw badRequest("Amount must be greater than zero.");
  }
  if (["expense-categories", "payment-types"].includes(resource)) {
    const duplicate = await FinanceRecord.exists({
      workspaceId: req.workspaceId, resource, "data.name": { $regex: `^${escapeRegex(data.name)}$`, $options: "i" },
    });
    if (duplicate) throw conflict("This name already exists.");
  }
  if (resource === "expenses" && data.number) {
    const duplicateNumber = await FinanceRecord.exists({
      workspaceId: req.workspaceId, resource: "expenses", "data.number": String(data.number),
    });
    if (duplicateNumber) throw conflict("Expense number already exists. Enter a unique number.");
  }
  if (resource === "expenses") {
    const calculated = (data.items || []).reduce((total, item) => {
      const base = Number(item.qty || 0) * Number(item.price || 0);
      const rate = Number(item.tax || item.taxPct || 0);
      return total + base + base * rate / 100;
    }, 0);
    data.amount = Number(data.amount ?? calculated);
  }
  if (resource === "bank-accounts") {
    data.currentBalance = Number(data.currentBalance ?? data.openingBalance ?? 0);
  }
  if (["expenses", "payment-in", "payment-out", "cheques"].includes(resource) && !data.number) {
    data.number = String(await nextSequence(`${req.workspaceId}:${resource}`));
  }
  const allocations = ["payment-in", "payment-out"].includes(resource) && Array.isArray(data.allocations)
    ? data.allocations
    : [];
  const allocatedAmount = allocations.reduce((total, entry) => total + Number(entry.amount || 0), 0);
  if (allocatedAmount > Number(data.amount || 0) + 0.001) throw badRequest("Allocated payments cannot exceed the payment amount.");
  let record;
  let allocationsApplied = false;
  let balanceEffect = null;
  try {
    record = await FinanceRecord.create({
      workspaceId: req.workspaceId, createdBy: req.user.id, resource, data,
    });
    if (allocations.length) {
      await applyAllocations(req.workspaceId, allocations, 1);
      allocationsApplied = true;
    }
    const newBalanceEffect = getFinancialBalanceEffect(resource, data);
    if (newBalanceEffect) {
      await applyFinancialBalanceEffect(req.workspaceId, req.user.id, newBalanceEffect, record);
      balanceEffect = newBalanceEffect;
    }
  } catch (error) {
    try {
      if (balanceEffect && record) {
        await reverseFinancialBalanceEffect(req.workspaceId, req.user.id, balanceEffect, record);
      }
      if (allocationsApplied) await applyAllocations(req.workspaceId, allocations, -1);
      if (record) await record.deleteOne();
    } catch (rollbackError) {
      console.error("[finance] failed to roll back a finance record:", rollbackError);
      throw new Error("Saving the finance record failed and its related balances could not be fully restored.");
    }
    throw error;
  }
  return serialize(record);
}

export const createFinanceRecord = asyncHandler(async (req, res) => {
  const record = await createFinanceRecordData(req, req.params.resource, req.body);
  res.status(201).json(record);
});

export const updateFinanceRecord = asyncHandler(async (req, res) => {
  const resource = resourceOf(req);
  const patch = safeData(recordSchema.partial().parse(req.body));
  const record = await FinanceRecord.findOne({ _id: req.params.id, workspaceId: req.workspaceId, resource });
  if (!record) throw notFound();
  if (["payment-in", "payment-out"].includes(resource) && ("amount" in patch || "allocations" in patch)) {
    throw badRequest("Recorded payment amounts and allocations cannot be edited.");
  }
  if (["payment-in", "payment-out", "expenses"].includes(resource)
    && ("paymentType" in patch || "bankAccountId" in patch)) {
    throw badRequest("Payment account settings cannot be edited after the record is saved.");
  }
  record.data = { ...record.data, ...patch };
  await record.save();
  res.json(serialize(record));
});

export const deleteFinanceRecord = asyncHandler(async (req, res) => {
  const resource = resourceOf(req);
  const record = await FinanceRecord.findOne({ _id: req.params.id, workspaceId: req.workspaceId, resource });
  if (!record) throw notFound();
  const allocations = ["payment-in", "payment-out"].includes(resource) && Array.isArray(record.data.allocations)
    ? record.data.allocations
    : [];
  const balanceEffect = getFinancialBalanceEffect(resource, record.data);
  let balanceReversed = false;
  let allocationsReversed = false;
  try {
    if (balanceEffect) {
      await reverseFinancialBalanceEffect(req.workspaceId, req.user.id, balanceEffect, record);
      balanceReversed = true;
    }
    if (allocations.length) {
      await applyAllocations(req.workspaceId, allocations, -1);
      allocationsReversed = true;
    }
    await record.deleteOne();
  } catch (error) {
    try {
      if (allocationsReversed) await applyAllocations(req.workspaceId, allocations, 1);
      if (balanceReversed) await applyFinancialBalanceEffect(req.workspaceId, req.user.id, balanceEffect, record);
    } catch (rollbackError) {
      console.error("[finance] finance deletion rollback failed:", rollbackError);
      throw new Error("Finance record deletion failed and its related balances could not be fully restored.");
    }
    throw error;
  }
  res.status(204).end();
});

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function applyAllocations(workspaceId, allocations, direction) {
  const schema = z.array(z.object({
    slug: z.string().min(1).max(80),
    docId: z.string().refine(mongoose.isValidObjectId),
    amount: z.coerce.number().finite().positive(),
  })).max(100);
  const valid = schema.parse(allocations);
  const applied = [];
  try {
    for (const allocation of valid) {
      await internalRequest(config.urls.order, `/orders/internal/documents/${allocation.docId}/payment`, {
        method: "POST",
        body: { workspaceId, amount: direction * allocation.amount, documentType: allocation.slug },
      });
      applied.push(allocation);
    }
  } catch (error) {
    try {
      for (const allocation of applied.reverse()) {
        await internalRequest(config.urls.order, `/orders/internal/documents/${allocation.docId}/payment`, {
          method: "POST",
          body: { workspaceId, amount: -direction * allocation.amount, documentType: allocation.slug },
        });
      }
    } catch (rollbackError) {
      console.error("[finance] payment allocation rollback failed:", rollbackError);
      throw new Error("Payment allocation failed and could not be fully reversed. Reconcile this payment manually.");
    }
    throw error;
  }
}

async function getAccount(workspaceId, id) {
  if (!mongoose.isValidObjectId(id)) throw badRequest("A valid bank account id is required.");
  const account = await FinanceRecord.findOne({ _id: id, workspaceId, resource: "bank-accounts" });
  if (!account) throw notFound("Bank account not found.");
  return account;
}

export const adjustBankAccount = asyncHandler(async (req, res) => {
  const { delta, amount } = z.object({
    delta: z.coerce.number().finite().optional(),
    amount: z.coerce.number().finite().optional(),
  }).refine((value) => value.delta !== undefined || value.amount !== undefined, "Enter an adjustment amount.").parse(req.body);
  const change = delta ?? amount;
  await getAccount(req.workspaceId, req.params.id);
  const updated = await FinanceRecord.findOneAndUpdate({
    _id: req.params.id, workspaceId: req.workspaceId, resource: "bank-accounts",
    ...(change < 0 ? { "data.currentBalance": { $gte: -change } } : {}),
  }, { $inc: { "data.currentBalance": change } }, { new: true });
  if (!updated) throw badRequest("Bank balance cannot go below zero.");
  res.json(serialize(updated));
});

export const transferFunds = asyncHandler(async (req, res) => {
  const { fromAccountId, toAccountId, amount, date, description } = z.object({
    fromAccountId: z.string().refine(mongoose.isValidObjectId),
    toAccountId: z.string().refine(mongoose.isValidObjectId),
    amount: z.coerce.number().finite().positive(),
    date: z.coerce.date().optional(),
    description: text(500),
  }).parse(req.body);
  if (fromAccountId === toAccountId) throw badRequest("Choose two different bank accounts.");
  const [source, target] = await Promise.all([
    getAccount(req.workspaceId, fromAccountId),
    getAccount(req.workspaceId, toAccountId),
  ]);
  if (Number(source.data.currentBalance || 0) < amount) throw badRequest("Insufficient funds in the source account.");
  const transfer = await FinanceRecord.create({
    workspaceId: req.workspaceId, createdBy: req.user.id, resource: "bank-transfer",
    data: { fromAccountId, toAccountId, amount, date: date || new Date(), description, status: "pending" },
  });
  let debited = false;
  let credited = false;
  try {
    const debit = await FinanceRecord.updateOne({
      _id: source._id, workspaceId: req.workspaceId, resource: "bank-accounts",
      "data.currentBalance": { $gte: amount },
    }, { $inc: { "data.currentBalance": -amount } });
    if (debit.modifiedCount !== 1) throw badRequest("Insufficient funds in the source account.");
    debited = true;
    const credit = await FinanceRecord.updateOne({
      _id: target._id, workspaceId: req.workspaceId, resource: "bank-accounts",
    }, { $inc: { "data.currentBalance": amount } });
    if (credit.modifiedCount !== 1) throw notFound("Destination bank account not found.");
    credited = true;
    transfer.data = { ...transfer.data, status: "completed" };
    await transfer.save();
  } catch (error) {
    try {
      if (credited) {
        const reversal = await FinanceRecord.updateOne({
          _id: target._id, workspaceId: req.workspaceId,
          "data.currentBalance": { $gte: amount },
        }, { $inc: { "data.currentBalance": -amount } });
        if (reversal.modifiedCount !== 1) throw new Error("Could not reverse the destination account credit.");
      }
      if (debited) {
        const reversal = await FinanceRecord.updateOne({ _id: source._id, workspaceId: req.workspaceId }, { $inc: { "data.currentBalance": amount } });
        if (reversal.modifiedCount !== 1) throw new Error("Could not reverse the source account debit.");
      }
      const removal = await FinanceRecord.deleteOne({ _id: transfer._id, workspaceId: req.workspaceId });
      if (removal.deletedCount !== 1) throw new Error("Could not remove the failed transfer record.");
    } catch (rollbackError) {
      console.error("[finance] bank transfer debit rollback failed:", rollbackError);
      throw new Error("Bank transfer failed and its balances could not be fully reversed. Reconcile this transfer manually.");
    }
    throw error;
  }
  res.status(201).json(serialize(transfer));
});

export const adjustCash = asyncHandler(async (req, res) => {
  const { amount, delta, type, date, description } = z.object({
    amount: z.coerce.number().finite().positive().optional(),
    delta: z.coerce.number().finite().optional(),
    type: z.enum(["add", "reduce"]).optional(),
    date: z.coerce.date().optional(),
    description: text(500),
  }).refine((value) => value.amount !== undefined || value.delta !== undefined, "Enter a cash adjustment.").parse(req.body);
  const change = delta ?? (type === "reduce" ? -amount : amount);
  let cash = await FinanceRecord.findOne({ workspaceId: req.workspaceId, resource: "cash" });
  if (!cash) {
    if (change < 0) throw badRequest("Cash balance cannot go below zero.");
    try {
      cash = await FinanceRecord.create({ workspaceId: req.workspaceId, createdBy: req.user.id, resource: "cash", data: { currentBalance: 0 } });
    } catch (error) {
      if (error?.code !== 11000) throw error;
      cash = await FinanceRecord.findOne({ workspaceId: req.workspaceId, resource: "cash" });
      if (!cash) throw error;
    }
  }
  const entry = await FinanceRecord.create({
    workspaceId: req.workspaceId, createdBy: req.user.id, resource: "cash-entry",
    data: { type: type || (change >= 0 ? "add" : "reduce"), amount: Math.abs(change), delta: change, date: date || new Date(), description },
  });
  let update;
  try {
    update = await FinanceRecord.updateOne({
      _id: cash._id, workspaceId: req.workspaceId, resource: "cash",
      ...(change < 0 ? { "data.currentBalance": { $gte: -change } } : {}),
    }, { $inc: { "data.currentBalance": change } });
  } catch (error) {
    try {
      await entry.deleteOne();
    } catch (cleanupError) {
      console.error("[finance] failed to remove unapplied cash adjustment:", cleanupError);
      throw new Error("Cash adjustment failed and its ledger entry could not be removed.");
    }
    throw error;
  }
  if (update.modifiedCount !== 1) {
    try {
      await entry.deleteOne();
    } catch (error) {
      console.error("[finance] failed to remove rejected cash adjustment:", error);
      throw new Error("Cash adjustment was rejected and its ledger entry could not be removed.");
    }
    throw badRequest("Cash balance cannot go below zero.");
  }
  cash = await FinanceRecord.findById(cash._id);
  res.json({ ...serialize(entry), balance: Number(cash.data.currentBalance || 0) });
});

export const financeSummary = asyncHandler(async (req, res) => {
  const workspaceId = String(req.query.workspaceId || "");
  if (!mongoose.isValidObjectId(workspaceId)) throw badRequest("workspaceId is required.");
  const match = { workspaceId: new mongoose.Types.ObjectId(workspaceId) };
  if (req.query.from || req.query.to) {
    match["data.date"] = {};
    if (req.query.from) match["data.date"].$gte = new Date(String(req.query.from));
    if (req.query.to) {
      const end = new Date(String(req.query.to));
      end.setHours(23, 59, 59, 999);
      match["data.date"].$lte = end;
    }
    if (Object.values(match["data.date"]).some((date) => Number.isNaN(date.getTime()))) throw badRequest("Invalid date range.");
  }
  const [rows, balanceRows] = await Promise.all([FinanceRecord.aggregate([
    { $match: match },
    { $group: {
      _id: "$resource",
      total: { $sum: { $ifNull: ["$data.amount", 0] } },
      balance: { $sum: { $ifNull: ["$data.currentBalance", 0] } },
      count: { $sum: 1 },
    } },
  ]), FinanceRecord.aggregate([
    { $match: { workspaceId: new mongoose.Types.ObjectId(workspaceId), resource: { $in: ["cash", "bank-accounts"] } } },
    { $group: { _id: "$resource", balance: { $sum: { $ifNull: ["$data.currentBalance", 0] } } } },
  ])]);
  const summary = Object.fromEntries(rows.map((row) => [row._id, {
    total: row.total, balance: row.balance, count: row.count,
  }]));
  for (const row of balanceRows) {
    summary[row._id] = { ...(summary[row._id] || {}), balance: row.balance };
  }
  res.json(summary);
});
