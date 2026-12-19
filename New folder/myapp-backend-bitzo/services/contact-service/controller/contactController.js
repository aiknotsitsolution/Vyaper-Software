import mongoose from "mongoose";
import { z } from "zod";
import {
  asyncHandler, badRequest, config, internalRequest, notFound, optDate, paging, reqText, text, money,
} from "@myapp/shared";
import { Contact } from "../models/index.js";

export const contactSchema = z.object({
  name: reqText("Contact name"),
  type: z.enum(["customer", "supplier", "both"]).optional(),
  phone: text(20).refine((v) => !v || /^\+?[\d\s-]{6,20}$/.test(v), "Enter a valid phone number."),
  email: text(120).refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email address."),
  gstType: text(60), state: text(80),
  billingAddress: text(300), billingAddressLine1: text(200), billingAddressLine2: text(200),
  billingAddressCity: text(100), billingAddressState: text(100), billingAddressPincode: text(20),
  shippingAddress: text(300), shippingAddressLine1: text(200), shippingAddressLine2: text(200),
  shippingAddressCity: text(100), shippingAddressState: text(100), shippingAddressPincode: text(20),
  gstin: text(20),
  address: z.union([text(300), z.record(z.string(), z.unknown())]).optional(),
  notes: text(500),
  openingBalance: money,
  balanceAsOf: optDate,
  balanceType: z.enum(["toCollect", "toPay"]).optional(),
  creditLimit: money,
  creditLimitUnlimited: z.coerce.boolean().optional(),
  creditPeriod: z.coerce.number().int().min(0).max(365).optional(),
  additionalFields: z.array(z.record(z.string(), z.unknown())).max(50).optional(),
});

export const contactCrudConfig = {
  Model: Contact,
  createSchema: contactSchema,
  searchFields: ["name", "phone", "email"],
  filterFields: ["type"],
  defaultSort: "name",
};

// ---------- internal ----------
export const getInternalContact = asyncHandler(async (req, res) => {
  const { workspaceId } = req.query;
  if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(workspaceId)) throw badRequest("Valid id and workspaceId required.");
  const contact = await Contact.findOne({ _id: req.params.id, workspaceId });
  if (!contact) throw notFound("Contact not found.");
  res.json(contact.toJSON());
});

export const importContacts = asyncHandler(async (req, res) => {
  const rows = z.object({ parties: z.array(contactSchema).min(1).max(500) }).parse(req.body).parties;
  const docs = await Contact.create(rows.map((row) => ({
    ...row,
    workspaceId: req.workspaceId,
    createdBy: req.user.id,
  })), { ordered: false });
  res.status(201).json({ imported: docs.length, data: docs.map((doc) => doc.toJSON()) });
});

export const partyLedger = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw notFound();
  const contact = await Contact.findOne({ _id: req.params.id, workspaceId: req.workspaceId });
  if (!contact) throw notFound();
  const { page, limit } = paging(req.query);
  const params = new URLSearchParams({
    workspaceId: req.workspaceId, partyId: req.params.id, page: String(page), limit: String(limit),
  });
  res.json(await internalRequest(config.urls.order, `/orders/internal/documents/party-ledger?${params}`));
});
