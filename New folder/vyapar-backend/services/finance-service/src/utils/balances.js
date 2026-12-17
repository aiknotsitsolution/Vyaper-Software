import mongoose from "mongoose";
import { round2 } from "@vyapar/shared";
import { BankAccount, BankTransaction, CashAdjustment, Expense, Payment } from "../models/index.js";

const oid = (id) => new mongoose.Types.ObjectId(String(id));
const CASH = /^cash$/i;

/** Current balance per bank account = opening + deposits - withdrawals + payments in - payments out - expenses. */
export async function bankBalances(businessId) {
  const businessOid = oid(businessId);
  const [accounts, payments, expenses, txns] = await Promise.all([
    BankAccount.find({ businessId }).select("openingBalance"),
    Payment.aggregate([
      { $match: { businessId: businessOid, bankAccountId: { $ne: null } } },
      { $group: { _id: { acc: "$bankAccountId", dir: "$direction" }, total: { $sum: "$amount" } } },
    ]),
    Expense.aggregate([
      { $match: { businessId: businessOid, bankAccountId: { $ne: null } } },
      { $group: { _id: "$bankAccountId", total: { $sum: "$total" } } },
    ]),
    BankTransaction.aggregate([
      { $match: { businessId: businessOid } },
      { $group: { _id: { acc: "$bankAccountId", type: "$type" }, total: { $sum: "$amount" } } },
    ]),
  ]);
  const balances = new Map(accounts.map((a) => [String(a._id), a.openingBalance || 0]));
  const bump = (id, amount) => { if (balances.has(String(id))) balances.set(String(id), balances.get(String(id)) + amount); };
  payments.forEach((p) => bump(p._id.acc, p._id.dir === "in" ? p.total : -p.total));
  expenses.forEach((e) => bump(e._id, -e.total));
  txns.forEach((t) => bump(t._id.acc, t._id.type === "deposit" ? t.total : -t.total));
  return new Map([...balances].map(([id, value]) => [id, round2(value)]));
}

/** Cash in hand = adjustments + cash payments in - cash payments out - cash expenses. */
export async function cashBalance(businessId) {
  const businessOid = oid(businessId);
  const noBank = { bankAccountId: null, paymentType: CASH };
  const [adjustments, payments, expenses] = await Promise.all([
    CashAdjustment.aggregate([{ $match: { businessId: businessOid } }, { $group: { _id: "$type", total: { $sum: "$amount" } } }]),
    Payment.aggregate([{ $match: { businessId: businessOid, ...noBank } }, { $group: { _id: "$direction", total: { $sum: "$amount" } } }]),
    Expense.aggregate([{ $match: { businessId: businessOid, ...noBank } }, { $group: { _id: null, total: { $sum: "$total" } } }]),
  ]);
  const sum = (rows, key) => rows.find((r) => r._id === key)?.total || 0;
  return round2(sum(adjustments, "add") - sum(adjustments, "reduce") + sum(payments, "in") - sum(payments, "out") - (expenses[0]?.total || 0));
}
