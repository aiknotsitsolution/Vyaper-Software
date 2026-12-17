import mongoose from "mongoose";
import { z } from "zod";
import { badRequest, dateRange, findScoped, notFound, paging, round2, moneyReq, optDate, text } from "@vyapar/shared";
import { bankBalances, cashBalance } from "../utils/balances.js";
import {
  BankAccount, BankTransaction, CashAdjustment, Expense, LoanAccount, Payment,
} from "../models/index.js";

const oid = (id) => new mongoose.Types.ObjectId(String(id));

const adjustSchema = z.object({
  type: z.enum(["deposit", "withdrawal"]), amount: moneyReq.refine((v) => v > 0, "Amount must be greater than zero."),
  date: optDate, description: text(200),
});
const transferSchema = z.object({
  from: z.string(), to: z.string(), amount: moneyReq.refine((v) => v > 0, "Amount must be greater than zero."),
  date: optDate, description: text(200),
});
const cashAdjustSchema = z.object({
  type: z.enum(["add", "reduce"]), amount: moneyReq.refine((v) => v > 0, "Amount must be greater than zero."),
  date: optDate, description: text(200),
});

export const financeController = {
  async summary(req, res) {
    const businessId = String(req.query.businessId || "");
    if (!mongoose.isValidObjectId(businessId)) throw badRequest("businessId is required.");
    const range = dateRange(req.query, "date");
    const match = { businessId: oid(businessId), ...range };
    const [payments, expenses, loans, banks, cash] = await Promise.all([
      Payment.aggregate([{ $match: match }, { $group: { _id: "$direction", total: { $sum: "$amount" } } }]),
      Expense.aggregate([{ $match: match }, { $group: { _id: null, total: { $sum: "$total" }, count: { $sum: 1 } } }]),
      LoanAccount.aggregate([{ $match: { businessId: oid(businessId) } }, { $group: { _id: null, total: { $sum: "$currentBalance" } } }]),
      bankBalances(businessId),
      cashBalance(businessId),
    ]);
    const paid = (dir) => round2(payments.find((p) => p._id === dir)?.total || 0);
    res.json({
      paymentIn: paid("in"), paymentOut: paid("out"),
      expenses: round2(expenses[0]?.total || 0), expenseCount: expenses[0]?.count || 0,
      loanBalance: round2(loans[0]?.total || 0),
      bankBalance: round2([...banks.values()].reduce((s, v) => s + v, 0)), bankAccountCount: banks.size,
      cashInHand: cash,
    });
  },

  async partyPayments(req, res) {
    const businessId = String(req.query.businessId || "");
    if (!mongoose.isValidObjectId(businessId) || !mongoose.isValidObjectId(req.params.partyId)) throw badRequest("businessId is required.");
    res.json(await Payment.find({ businessId, partyId: req.params.partyId }).sort({ date: 1 }).select("direction number date amount paymentType").limit(1000));
  },

  async transfer(req, res) {
    const body = transferSchema.parse(req.body);
    if (body.from === body.to) throw badRequest("Choose two different accounts.");
    for (const side of [body.from, body.to]) {
      if (side !== "cash" && !(mongoose.isValidObjectId(side) && await BankAccount.exists({ _id: side, businessId: req.businessId }))) {
        throw badRequest("Bank account not found.");
      }
    }
    const transferId = new mongoose.Types.ObjectId();
    const common = { businessId: req.businessId, createdBy: req.user.id, amount: body.amount, date: body.date || new Date(), description: body.description || "Transfer", transferId };
    const entry = (side, outgoing) => (side === "cash"
      ? CashAdjustment.create({ ...common, type: outgoing ? "reduce" : "add" })
      : BankTransaction.create({ ...common, bankAccountId: side, type: outgoing ? "withdrawal" : "deposit" }));
    await entry(body.from, true);
    try { await entry(body.to, false); } catch (error) {
      await Promise.all([BankTransaction.deleteMany({ transferId }), CashAdjustment.deleteMany({ transferId })]);
      throw error;
    }
    res.status(201).json({ transferId: String(transferId) });
  },

  async adjustBankAccount(req, res) {
    const account = await findScoped(BankAccount, req);
    if (!account) throw notFound("Bank account not found.");
    const body = adjustSchema.parse(req.body);
    const txn = await BankTransaction.create({ ...body, date: body.date || new Date(), businessId: req.businessId, bankAccountId: account._id, createdBy: req.user.id });
    const balance = (await bankBalances(req.businessId)).get(account.id);
    res.status(201).json({ transaction: txn, currentBalance: balance });
  },

  async bankTransactions(req, res) {
    const account = await findScoped(BankAccount, req);
    if (!account) throw notFound("Bank account not found.");
    const match = { businessId: account.businessId, bankAccountId: account._id };
    const [txns, payments, expenses] = await Promise.all([
      BankTransaction.find(match).sort({ date: -1 }).limit(300),
      Payment.find(match).sort({ date: -1 }).limit(300),
      Expense.find(match).sort({ date: -1 }).limit(300),
    ]);
    const rows = [
      ...txns.map((t) => ({ id: t.id, date: t.date, kind: t.type, label: t.description || t.type, amount: t.type === "deposit" ? t.amount : -t.amount })),
      ...payments.map((p) => ({ id: p.id, date: p.date, kind: `payment-${p.direction}`, label: `Payment-${p.direction === "in" ? "In" : "Out"} #${p.number} ${p.partyName || ""}`.trim(), amount: p.direction === "in" ? p.amount : -p.amount })),
      ...expenses.map((e) => ({ id: e.id, date: e.date, kind: "expense", label: `Expense #${e.number} ${e.category || ""}`.trim(), amount: -e.total })),
    ].sort((a, b) => b.date - a.date);
    res.json({ openingBalance: account.openingBalance, data: rows.slice(0, 500) });
  },

  async cash(req, res) {
    const { page, limit, skip } = paging(req.query);
    const filter = { businessId: req.businessId };
    const [balance, data, total] = await Promise.all([
      cashBalance(req.businessId),
      CashAdjustment.find(filter).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limit),
      CashAdjustment.countDocuments(filter),
    ]);
    res.json({ balance, data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  },

  async adjustCash(req, res) {
    const body = cashAdjustSchema.parse(req.body);
    const entry = await CashAdjustment.create({ ...body, date: body.date || new Date(), businessId: req.businessId, createdBy: req.user.id });
    res.status(201).json({ adjustment: entry, balance: await cashBalance(req.businessId) });
  },
};
