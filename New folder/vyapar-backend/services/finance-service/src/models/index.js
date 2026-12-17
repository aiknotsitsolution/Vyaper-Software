import mongoose from "mongoose";
import { Schema, effectsStateFields, jsonTransform } from "@vyapar/shared";

const ObjectId = Schema.Types.ObjectId;
const base = { businessId: { type: ObjectId, required: true }, createdBy: ObjectId };
const make = (name, definition, indexes = [], options = { timestamps: true }) => {
  const schema = new Schema({ ...base, ...definition }, options);
  indexes.forEach(([fields, opts]) => schema.index(fields, opts));
  jsonTransform(schema);
  return mongoose.model(name, schema);
};

export const BankAccount = make("BankAccount", {
  name: { type: String, required: true, trim: true },
  openingBalance: { type: Number, default: 0 },
  asOfDate: Date,
  accountNumber: String, ifscCode: String, upiId: String, bankName: String, accountHolderName: String,
  printOfflineUpiQr: Boolean, printBankDetails: Boolean,
}, [[{ businessId: 1, name: 1 }, { unique: true }]]);

export const BankTransaction = make("BankTransaction", {
  bankAccountId: { type: ObjectId, required: true },
  type: { type: String, enum: ["deposit", "withdrawal"], required: true },
  amount: { type: Number, required: true },
  date: { type: Date, default: Date.now },
  description: String,
  transferId: ObjectId,
}, [[{ businessId: 1, bankAccountId: 1, date: -1 }, {}]]);

export const CashAdjustment = make("CashAdjustment", {
  type: { type: String, enum: ["add", "reduce"], required: true },
  amount: { type: Number, required: true },
  date: { type: Date, default: Date.now },
  description: String,
  transferId: ObjectId,
}, [[{ businessId: 1, date: -1 }, {}]]);

export const Payment = make("Payment", {
  direction: { type: String, enum: ["in", "out"], required: true },
  number: { type: String, required: true },
  date: { type: Date, default: Date.now },
  partyId: { type: ObjectId, required: true },
  partyName: String,
  paymentType: { type: String, default: "Cash" },
  bankAccountId: ObjectId,
  amount: { type: Number, required: true },
  description: String,
  allocations: [{ _id: false, slug: String, docId: ObjectId, amount: Number, applied: { type: Boolean, default: false } }],
  ...effectsStateFields,
}, [[{ businessId: 1, direction: 1, number: 1 }, { unique: true }], [{ businessId: 1, direction: 1, date: -1 }, {}], [{ businessId: 1, partyId: 1 }, {}]]);

export const Expense = make("Expense", {
  number: { type: String, required: true },
  date: { type: Date, default: Date.now },
  category: String, categoryId: ObjectId,
  partyId: ObjectId, partyName: String,
  gstEnabled: { type: Boolean, default: false },
  stateOfSupply: String,
  paymentType: { type: String, default: "Cash" },
  bankAccountId: ObjectId,
  items: [{ _id: false, name: String, hsn: String, unit: String, qty: Number, price: Number, taxPct: Number, taxAmt: Number, amount: Number }],
  subTotal: Number, taxTotal: Number, roundOffAmount: Number,
  total: { type: Number, required: true },
  description: String,
}, [[{ businessId: 1, number: 1 }, { unique: true }], [{ businessId: 1, date: -1 }, {}]]);

export const ExpenseCategory = make("ExpenseCategory", {
  name: { type: String, required: true, trim: true },
  type: { type: String, enum: ["Direct Expense", "Indirect Expense"], default: "Indirect Expense" },
}, [[{ businessId: 1, name: 1 }, { unique: true }]]);

export const PaymentType = make("PaymentType", {
  name: { type: String, required: true, trim: true },
}, [[{ businessId: 1, name: 1 }, { unique: true }]]);

export const Cheque = make("Cheque", {
  kind: { type: String, enum: ["received", "issued"], required: true },
  chequeNumber: { type: String, required: true },
  date: { type: Date, default: Date.now },
  partyId: ObjectId, partyName: String,
  amount: { type: Number, required: true },
  bankAccountId: ObjectId,
  status: { type: String, enum: ["pending", "cleared", "bounced", "cancelled"], default: "pending" },
  description: String,
}, [[{ businessId: 1, status: 1, date: -1 }, {}]]);

export const LoanAccount = make("LoanAccount", {
  accountName: { type: String, required: true, trim: true },
  lenderBank: String, accountNumber: String, description: String,
  loanAmount: { type: Number, default: 0 },
  currentBalance: { type: Number, default: 0 },
  balanceAsOf: Date,
  interestRate: Number, termMonths: Number, processingFee: Number,
  receivedIn: String, bankAccountId: ObjectId,
}, [[{ businessId: 1, accountName: 1 }, { unique: true }]]);
