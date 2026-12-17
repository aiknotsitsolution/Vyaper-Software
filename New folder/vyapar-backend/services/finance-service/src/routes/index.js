import express from "express";
import mongoose from "mongoose";
import { z } from "zod";
import {
  asyncHandler, badRequest, bool, computeDocument, conflict, config, crudRouter, dateRange, findScoped, internalRequest, money,
  moneyReq, nextSequence, notFound, optDate, optId, paging, parseTaxRate, reqText, requireAuth, requireBusiness, requireInternal,
  requireWrite, round2, runSteps, signedNumber, text,
} from "@vyapar/shared";
import { bankBalances, cashBalance } from "../utils/balances.js";
import {
  BankAccount, BankTransaction, CashAdjustment, Cheque, Expense, ExpenseCategory, LoanAccount, Payment, PaymentType,
} from "../models/index.js";

const oid = (id) => new mongoose.Types.ObjectId(String(id));
const guard = [requireAuth, requireBusiness];

// ---------------------------------------------------------------- payments (in / out)
// Which document types a payment can settle, and where they live.
const ALLOCATION_TARGETS = {
  in: { "sale-invoice": [config.urls.sales, "sales"], "purchase-return-dr-note": [config.urls.purchase, "purchases"] },
  out: { "purchase-bill": [config.urls.purchase, "purchases"], "credit-note": [config.urls.sales, "sales"] },
};
const docCall = (direction, slug, docId, businessId, path = "", options) => {
  const [url, base] = ALLOCATION_TARGETS[direction][slug];
  return internalRequest(url, `/${base}/internal/documents/${docId}${path}${options ? "" : `?businessId=${businessId}`}`, options);
};

const paymentSchema = z.object({
  number: text(40), date: optDate,
  partyId: z.string({ required_error: "Please select a party." }).refine((v) => mongoose.isValidObjectId(v), "Invalid party."),
  partyName: text(200), paymentType: text(60), bankAccountId: optId,
  amount: moneyReq.refine((v) => v > 0, "Amount must be greater than zero."),
  description: text(500),
  allocations: z.array(z.object({ slug: z.string(), docId: z.string(), amount: moneyReq.refine((v) => v > 0) })).max(100).optional(),
});
const paymentUpdateSchema = z.object({ date: optDate, description: text(500), paymentType: text(60), bankAccountId: optId }).partial();

function paymentSteps(doc) {
  const businessId = String(doc.businessId);
  const partyDelta = (doc.direction === "in" ? -1 : 1) * doc.amount;
  const ref = { refType: doc.direction === "in" ? "PAYMENT_IN" : "PAYMENT_OUT", refId: String(doc.id), reason: `Payment-${doc.direction === "in" ? "In" : "Out"} #${doc.number}` };
  const partyCall = (sign) => internalRequest(config.urls.party, `/parties/internal/${doc.partyId}/balance`, {
    method: "POST", body: { businessId, delta: sign * partyDelta, ...ref },
  });
  const allocate = async (mode) => {
    for (const [index, allocation] of doc.allocations.entries()) {
      const wanted = mode === "apply";
      if (allocation.applied === wanted) continue;
      await docCall(doc.direction, allocation.slug, allocation.docId, businessId, "/payments", {
        method: "POST", body: { businessId, amount: allocation.amount, mode },
      });
      doc.set(`allocations.${index}.applied`, wanted);
      await doc.save(); // progress survives a crash between allocations
    }
  };
  return [
    { key: "party", needed: true, apply: () => partyCall(1), revert: () => partyCall(-1) },
    { key: "allocations", needed: doc.allocations.length > 0, apply: () => allocate("apply"), revert: () => allocate("revert") },
  ];
}

function paymentRouter(direction) {
  return crudRouter({
    Model: Payment,
    createSchema: paymentSchema,
    updateSchema: paymentUpdateSchema,
    searchFields: ["number", "partyName", "description"],
    filterFields: ["partyId", "paymentType"],
    dateField: "date",
    defaultSort: "-date",
    fixed: { direction },
    hooks: {
      async beforeCreate(req, data) {
        const businessId = req.businessId;
        const party = await internalRequest(config.urls.party, `/parties/internal/${data.partyId}?businessId=${businessId}`);
        if (data.bankAccountId && !(await BankAccount.exists({ _id: data.bankAccountId, businessId }))) throw badRequest("Bank account not found.");
        const allocations = data.allocations || [];
        if (round2(allocations.reduce((s, a) => s + a.amount, 0)) > data.amount + 0.004) {
          throw badRequest("Allocated amount cannot be more than the payment amount.");
        }
        for (const allocation of allocations) {
          if (!ALLOCATION_TARGETS[direction][allocation.slug]) throw badRequest(`Payment-${direction === "in" ? "In" : "Out"} cannot settle "${allocation.slug}".`);
          const document = await docCall(direction, allocation.slug, allocation.docId, businessId);
          if (String(document.partyId) !== data.partyId) throw badRequest(`Document #${document.number} belongs to a different party.`);
          if (allocation.amount > document.balance + 0.004) throw badRequest(`Document #${document.number} has only ${document.balance} pending.`);
        }
        const number = data.number || String(await nextSequence(businessId, `payment-${direction}`));
        return { ...data, partyName: data.partyName || party.name, number, paymentType: data.paymentType || "Cash", allocations };
      },
      afterCreate: (req, doc) => runSteps(doc, paymentSteps(doc), "apply"),
      beforeUpdate: async (req, doc, data) => {
        if (data.bankAccountId && !(await BankAccount.exists({ _id: data.bankAccountId, businessId: req.businessId }))) throw badRequest("Bank account not found.");
      },
      beforeDelete: (req, doc) => runSteps(doc, paymentSteps(doc), "revert"),
    },
  });
}

// ---------------------------------------------------------------- expenses
const expenseRow = z.preprocess((r) => (r && typeof r === "object" ? { ...r, name: r.name ?? r.item, taxPct: r.taxPct ?? parseTaxRate(r.tax) } : r), z.object({
  name: text(200), hsn: text(30), unit: text(30), qty: money, price: money, taxPct: money,
}));
const expenseSchema = z.object({
  number: text(40), date: optDate, category: text(100), categoryId: optId,
  partyId: optId, partyName: text(200), gstEnabled: bool, stateOfSupply: text(80),
  paymentType: text(60), bankAccountId: optId,
  items: z.array(expenseRow).min(1, "Add at least one expense item.").max(200),
  roundOff: bool, description: text(500),
});

function priceExpense(data) {
  // The form ships blank starter rows; keep only rows with a name or an amount.
  const rows = data.items.filter((r) => (r.name && r.name.trim()) || (r.price && r.price > 0));
  if (!rows.length) throw badRequest("Add at least one expense item.");
  const gst = Boolean(data.gstEnabled);
  const calc = computeDocument(rows.map((r) => ({
    name: r.name || "Expense", hsn: r.hsn, unit: r.unit, qty: r.qty ?? 1, price: r.price ?? 0, taxPct: gst ? r.taxPct || 0 : 0,
  })), { roundOff: data.roundOff ?? false });
  return {
    items: calc.items.map(({ name, hsn, unit, qty, price, taxPct, taxAmt, amount }) => ({ name, hsn, unit, qty, price, taxPct, taxAmt, amount })),
    subTotal: calc.subTotal, taxTotal: calc.taxTotal, roundOffAmount: calc.roundOffAmount, total: calc.total,
  };
}

const bankAccountSchema = z.object({
  name: reqText("Account display name"),
  openingBalance: signedNumber, asOfDate: optDate,
  accountNumber: text(40), ifscCode: text(20), upiId: text(80), bankName: text(100), accountHolderName: text(100),
  printOfflineUpiQr: bool, printBankDetails: bool,
});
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

export function financeRoutes() {
  const router = express.Router();
  const internal = express.Router();
  router.use("/internal", internal);

  // ---------- internal ----------
  internal.use(requireInternal);
  internal.get("/summary", asyncHandler(async (req, res) => {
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
  }));
  internal.get("/party/:partyId", asyncHandler(async (req, res) => {
    const businessId = String(req.query.businessId || "");
    if (!mongoose.isValidObjectId(businessId) || !mongoose.isValidObjectId(req.params.partyId)) throw badRequest("businessId is required.");
    res.json(await Payment.find({ businessId, partyId: req.params.partyId }).sort({ date: 1 }).select("direction number date amount paymentType").limit(1000));
  }));

  // ---------- payments ----------
  router.use("/payment-in", paymentRouter("in"));
  router.use("/payment-out", paymentRouter("out"));

  // ---------- expenses ----------
  router.use("/expense-categories", crudRouter({
    Model: ExpenseCategory, searchFields: ["name"], defaultSort: "name",
    createSchema: z.object({ name: reqText("Category name", 80), type: z.enum(["Direct Expense", "Indirect Expense"]).optional() }),
  }));
  router.use("/payment-types", crudRouter({
    Model: PaymentType, searchFields: ["name"], defaultSort: "name", createSchema: z.object({ name: reqText("Payment type", 60) }),
  }));
  router.use("/expenses", crudRouter({
    Model: Expense, createSchema: expenseSchema, searchFields: ["number", "category", "partyName", "description"],
    filterFields: ["category", "paymentType"], dateField: "date", defaultSort: "-date",
    hooks: {
      async beforeCreate(req, data) {
        if (data.bankAccountId && !(await BankAccount.exists({ _id: data.bankAccountId, businessId: req.businessId }))) throw badRequest("Bank account not found.");
        const { items, roundOff, ...rest } = data;
        const number = data.number || String(await nextSequence(req.businessId, "expense"));
        return { ...rest, number, paymentType: data.paymentType || "Cash", ...priceExpense(data) };
      },
      async beforeUpdate(req, doc, data) {
        if (data.items) Object.assign(data, priceExpense({ ...data, gstEnabled: data.gstEnabled ?? doc.gstEnabled }), { roundOff: undefined });
      },
    },
  }));

  // ---------- bank accounts (custom routes first) ----------
  router.post("/bank-accounts/transfer", guard, requireWrite, asyncHandler(async (req, res) => {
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
      await Promise.all([BankTransaction.deleteMany({ transferId }), CashAdjustment.deleteMany({ transferId })]); // undo half transfer
      throw error;
    }
    res.status(201).json({ transferId: String(transferId) });
  }));

  router.post("/bank-accounts/:id/adjust", guard, requireWrite, asyncHandler(async (req, res) => {
    const account = await findScoped(BankAccount, req);
    if (!account) throw notFound("Bank account not found.");
    const body = adjustSchema.parse(req.body);
    const txn = await BankTransaction.create({ ...body, date: body.date || new Date(), businessId: req.businessId, bankAccountId: account._id, createdBy: req.user.id });
    const balance = (await bankBalances(req.businessId)).get(account.id);
    res.status(201).json({ transaction: txn, currentBalance: balance });
  }));

  router.get("/bank-accounts/:id/transactions", guard, asyncHandler(async (req, res) => {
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
  }));

  router.use("/bank-accounts", crudRouter({
    Model: BankAccount, createSchema: bankAccountSchema, searchFields: ["name", "bankName", "accountNumber"], defaultSort: "name",
    hooks: {
      async decorate(req, docs) {
        const balances = await bankBalances(req.businessId);
        return docs.map((d) => ({ ...d.toJSON(), currentBalance: balances.get(d.id) ?? d.openingBalance ?? 0 }));
      },
      async beforeCreate(req, data) {
        if (await BankAccount.exists({ businessId: req.businessId, name: data.name })) throw conflict("A bank account with this name already exists.");
      },
      async beforeDelete(req, doc) {
        const used = await Promise.all([
          Payment.exists({ businessId: doc.businessId, bankAccountId: doc._id }),
          Expense.exists({ businessId: doc.businessId, bankAccountId: doc._id }),
        ]);
        if (used.some(Boolean)) throw badRequest("This account has payments or expenses linked to it and cannot be deleted.");
        await BankTransaction.deleteMany({ businessId: doc.businessId, bankAccountId: doc._id });
      },
    },
  }));

  // ---------- cash in hand ----------
  router.get("/cash", guard, asyncHandler(async (req, res) => {
    const { page, limit, skip } = paging(req.query);
    const filter = { businessId: req.businessId };
    const [balance, data, total] = await Promise.all([
      cashBalance(req.businessId),
      CashAdjustment.find(filter).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limit),
      CashAdjustment.countDocuments(filter),
    ]);
    res.json({ balance, data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  }));
  router.post("/cash/adjust", guard, requireWrite, asyncHandler(async (req, res) => {
    const body = cashAdjustSchema.parse(req.body);
    const entry = await CashAdjustment.create({ ...body, date: body.date || new Date(), businessId: req.businessId, createdBy: req.user.id });
    res.status(201).json({ adjustment: entry, balance: await cashBalance(req.businessId) });
  }));

  // ---------- cheques & loans ----------
  router.use("/cheques", crudRouter({
    Model: Cheque, searchFields: ["chequeNumber", "partyName", "description"], filterFields: ["kind", "status"], dateField: "date", defaultSort: "-date",
    createSchema: z.object({
      kind: z.enum(["received", "issued"]), chequeNumber: reqText("Cheque number", 30), date: optDate,
      partyId: optId, partyName: text(200), amount: moneyReq.refine((v) => v > 0, "Amount must be greater than zero."),
      bankAccountId: optId, status: z.enum(["pending", "cleared", "bounced", "cancelled"]).optional(), description: text(300),
    }),
  }));
  router.use("/loans", crudRouter({
    Model: LoanAccount, searchFields: ["accountName", "lenderBank", "accountNumber"], defaultSort: "accountName",
    createSchema: z.object({
      accountName: reqText("Account name", 120), lenderBank: text(120), accountNumber: text(40), description: text(300),
      loanAmount: money, currentBalance: money, balanceAsOf: optDate, interestRate: money, termMonths: money, processingFee: money,
      receivedIn: text(40), bankAccountId: optId,
    }),
    hooks: {
      beforeCreate: (req, data) => ({ ...data, currentBalance: data.currentBalance ?? data.loanAmount ?? 0 }),
    },
  }));

  return router;
}
