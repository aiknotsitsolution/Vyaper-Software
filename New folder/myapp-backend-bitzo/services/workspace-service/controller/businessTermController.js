import mongoose from "mongoose";
import { z } from "zod";
import { asyncHandler, badRequest, conflict, forbidden, notFound } from "@myapp/shared";
import { BusinessTerm, Workspace } from "../models/index.js";
import { requireMembership } from "../services/membershipService.js";

const termDocumentTypes = [
  "sale-invoice",
  "sales-order",
  "delivery-challan",
  "estimate-quotation",
  "purchase-bill",
  "purchase-order",
  "proforma-invoice",
];

export const businessTermSchema = z.object({
  title: z.string().trim().min(1).max(80),
  content: z.string().trim().min(1).max(2000),
  appliesTo: z.array(z.enum(termDocumentTypes)).min(1).refine(
    (values) => new Set(values).size === values.length,
    "Document types must not be repeated.",
  ),
});

const memberOf = (req) => requireMembership(req.params.id, req.user.id);

async function requireSettingsPermission(req) {
  const membership = await memberOf(req);
  if (!["owner", "admin"].includes(membership.role)) throw forbidden();
}

function handleDuplicateTitle(error) {
  if (error?.code === 11000) throw conflict("A terms entry with this title already exists.");
  throw error;
}

export const listBusinessTerms = asyncHandler(async (req, res) => {
  await memberOf(req);
  const [terms, workspace] = await Promise.all([
    BusinessTerm.find({ workspaceId: req.params.id }).sort({ title: 1, _id: 1 }),
    Workspace.findById(req.params.id).select("settings"),
  ]);
  const seenTitles = new Set(terms.map((term) => term.titleKey));
  const legacyCustomTerms = workspace?.settings?.terms?.customTerms;
  const legacyTerms = (Array.isArray(legacyCustomTerms) ? legacyCustomTerms : [])
    .map((legacyTerm) => businessTermSchema.safeParse(legacyTerm))
    .filter((parsed) => parsed.success && !seenTitles.has(parsed.data.title.toLocaleLowerCase()))
    .map((parsed) => parsed.data);
  res.json({ data: [...terms, ...legacyTerms].sort((a, b) => a.title.localeCompare(b.title)) });
});

export const createBusinessTerm = asyncHandler(async (req, res) => {
  await requireSettingsPermission(req);
  const data = businessTermSchema.parse(req.body);
  try {
    const term = await BusinessTerm.create({
      ...data,
      workspaceId: req.params.id,
      titleKey: data.title.toLocaleLowerCase(),
      createdBy: req.user.id,
      updatedBy: req.user.id,
    });
    res.status(201).json(term);
  } catch (error) {
    handleDuplicateTitle(error);
  }
});

export const updateBusinessTerm = asyncHandler(async (req, res) => {
  await requireSettingsPermission(req);
  if (!mongoose.isValidObjectId(req.params.termId)) throw notFound();
  const data = businessTermSchema.partial().parse(req.body);
  if (Object.keys(data).length === 0) throw badRequest("Provide at least one field to update.");

  const term = await BusinessTerm.findOne({ _id: req.params.termId, workspaceId: req.params.id });
  if (!term) throw notFound("Terms entry not found.");
  if (data.title !== undefined) {
    term.title = data.title;
    term.titleKey = data.title.toLocaleLowerCase();
  }
  if (data.content !== undefined) term.content = data.content;
  if (data.appliesTo !== undefined) term.appliesTo = data.appliesTo;
  term.updatedBy = req.user.id;

  try {
    await term.save();
    res.json(term);
  } catch (error) {
    handleDuplicateTitle(error);
  }
});

export const deleteBusinessTerm = asyncHandler(async (req, res) => {
  await requireSettingsPermission(req);
  if (!mongoose.isValidObjectId(req.params.termId)) throw notFound();
  const result = await BusinessTerm.deleteOne({ _id: req.params.termId, workspaceId: req.params.id });
  if (result.deletedCount === 0) throw notFound("Terms entry not found.");
  res.status(204).end();
});
