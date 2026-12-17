import express from "express";
import mongoose from "mongoose";
import { z } from "zod";
import {
  asyncHandler, badRequest, forbidden, notFound, requireAuth, requireInternal, text, reqText, bool,
} from "@vyapar/shared";
import { Business, Membership } from "../models/index.js";

// Indian financial year: 1 Apr - 31 Mar.
export function currentFinancialYear(now = new Date()) {
  const startYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return {
    label: `FY ${startYear}-${String(startYear + 1).slice(2)}`,
    startDate: new Date(Date.UTC(startYear, 3, 1)),
    endDate: new Date(Date.UTC(startYear + 1, 2, 31, 23, 59, 59)),
  };
}

const addressSchema = z.object({
  line1: text(200), line2: text(200), city: text(100), state: text(100), pincode: text(12), country: text(60),
}).optional();

const businessSchema = z.object({
  name: reqText("Business name", 120),
  phone: text(20), email: text(120), category: text(80),
  gstin: text(20), pan: text(12), address: addressSchema, logoUrl: text(500),
  settings: z.object({
    currency: text(5), gstEnabled: bool, invoicePrefix: text(10), roundOffDefault: bool, stockEnabled: bool,
  }).optional(),
});

const view = (business, role) => ({ ...business.toJSON(), role });

async function membershipFor(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw notFound("Business not found.");
  const membership = await Membership.findOne({ businessId: req.params.id, userId: req.user.id });
  const business = membership && await Business.findOne({ _id: req.params.id, deletedAt: { $exists: false } });
  if (!business) throw notFound("Business not found.");
  return { membership, business };
}

export function businessRoutes() {
  const router = express.Router();

  // Used by every other service to authorise a user for a business.
  router.get("/internal/membership", requireInternal, asyncHandler(async (req, res) => {
    const { userId, businessId } = req.query;
    if (!mongoose.isValidObjectId(userId) || !mongoose.isValidObjectId(businessId)) throw badRequest("userId and businessId are required.");
    const membership = await Membership.findOne({ userId, businessId });
    const business = membership && await Business.exists({ _id: businessId, deletedAt: { $exists: false } });
    if (!business) throw notFound();
    res.json({ role: membership.role });
  }));

  router.use(requireAuth);

  // The frontend expects a plain array here.
  router.get("/", asyncHandler(async (req, res) => {
    const memberships = await Membership.find({ userId: req.user.id });
    const roles = new Map(memberships.map((m) => [String(m.businessId), m.role]));
    const businesses = await Business.find({ _id: { $in: [...roles.keys()] }, deletedAt: { $exists: false } }).sort({ createdAt: 1 });
    res.json(businesses.map((b) => view(b, roles.get(String(b._id)))));
  }));

  router.post("/", asyncHandler(async (req, res) => {
    const data = businessSchema.parse(req.body);
    const business = await Business.create({ ...data, ownerId: req.user.id, financialYear: currentFinancialYear() });
    try {
      await Membership.create({ businessId: business._id, userId: req.user.id, role: "owner" });
    } catch (error) {
      await business.deleteOne(); // no half-created business without an owner
      throw error;
    }
    res.status(201).json(view(business, "owner"));
  }));

  router.get("/:id", asyncHandler(async (req, res) => {
    const { membership, business } = await membershipFor(req);
    res.json(view(business, membership.role));
  }));

  const update = asyncHandler(async (req, res) => {
    const { membership, business } = await membershipFor(req);
    if (!["owner", "admin"].includes(membership.role)) throw forbidden("Only an owner or admin can edit business details.");
    const data = businessSchema.partial().parse(req.body);
    const { settings, address, ...rest } = data;
    business.set(rest);
    if (address) business.set("address", { ...business.address?.toObject?.(), ...address });
    if (settings) for (const [key, value] of Object.entries(settings)) if (value !== undefined) business.set(`settings.${key}`, value);
    await business.save();
    res.json(view(business, membership.role));
  });
  router.put("/:id", update);
  router.patch("/:id", update);

  // Archive instead of hard delete: the other services keep their data for audit.
  router.delete("/:id", asyncHandler(async (req, res) => {
    const { membership, business } = await membershipFor(req);
    if (membership.role !== "owner") throw forbidden("Only the owner can delete a business.");
    business.deletedAt = new Date();
    await business.save();
    res.status(204).end();
  }));

  return router;
}
