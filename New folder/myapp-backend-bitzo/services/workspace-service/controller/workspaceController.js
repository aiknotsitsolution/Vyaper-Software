import mongoose from "mongoose";
import { z } from "zod";
import {
  asyncHandler, badRequest, config, conflict, email, forbidden, internalRequest, notFound, reqText, text,
} from "@myapp/shared";
import { Membership, ROLES, Workspace } from "../models/index.js";
import { requireMembership } from "../services/membershipService.js";

const memberOf = (req) => requireMembership(req.params.id, req.user.id);

const optionalEmail = z.preprocess(
  (value) => typeof value === "string" && value.trim() === "" ? "" : value,
  z.union([z.literal(""), email]).optional(),
);

export const workspaceSchema = z.object({
  name: reqText("Workspace name", 120),
  currency: text(3),
  address: z.union([text(300), z.record(z.string(), z.unknown())]).optional(),
  phone: text(30), email: optionalEmail, gstin: text(20), businessType: text(80), category: text(80),
  logoUrl: text(580_000), signatureUrl: text(580_000),
  description: text(160),
  financialYearStart: z.coerce.date().optional(),
  settings: z.record(z.string(), z.unknown()).optional(),
});
const memberSchema = z.object({ email, role: z.enum(ROLES.filter((r) => r !== "owner")).default("staff") });

export const listMine = asyncHandler(async (req, res) => {
  let memberships = await Membership.find({ userId: req.user.id }).sort({ createdAt: 1, _id: 1 });
  if (memberships.length && !memberships.some((membership) => membership.isDefault)) {
    const defaultMembership = memberships.find((membership) => membership.role === "owner") || memberships[0];
    await Membership.updateOne(
      { _id: defaultMembership._id, isDefault: { $ne: true } },
      { $set: { isDefault: true, defaultUpdatedAt: new Date() } },
    );
    memberships = await Membership.find({ userId: req.user.id }).sort({ createdAt: 1, _id: 1 });
  }
  const workspaces = await Workspace.find({ _id: { $in: memberships.map((m) => m.workspaceId) } }).sort("name");
  const membershipByWorkspace = new Map(memberships.map((membership) => [String(membership.workspaceId), membership]));
  res.json(workspaces.map((workspace) => {
    const membership = membershipByWorkspace.get(String(workspace._id));
    return {
      ...workspace.toJSON(),
      role: membership?.role,
      isDefault: Boolean(membership?.isDefault),
      defaultUpdatedAt: membership?.defaultUpdatedAt || null,
    };
  }));
});

export const create = asyncHandler(async (req, res) => {
  const data = workspaceSchema.parse(req.body);
  const firmCount = await Membership.countDocuments({ userId: req.user.id, role: "owner" });
  if (firmCount >= 10) throw conflict("You can create up to 10 firms.");
  const existingDefault = await Membership.findOne({ userId: req.user.id, isDefault: true });
  const defaultUpdatedAt = existingDefault?.defaultUpdatedAt || new Date();
  const isDefault = firmCount === 0 || !existingDefault;
  const workspace = await Workspace.create({ ...data, ownerId: req.user.id });
  const membership = await Membership.create({
    workspaceId: workspace._id,
    userId: req.user.id,
    role: "owner",
    isDefault,
    defaultUpdatedAt,
  });
  res.status(201).json({
    ...workspace.toJSON(),
    role: "owner",
    isDefault: membership.isDefault,
    defaultUpdatedAt: membership.defaultUpdatedAt,
  });
});

export const setDefault = asyncHandler(async (req, res) => {
  const membership = await memberOf(req);
  const defaultUpdatedAt = new Date();
  await Membership.updateMany(
    { userId: req.user.id },
    { $set: { isDefault: false, defaultUpdatedAt } },
  );
  await Membership.updateOne(
    { _id: membership._id },
    { $set: { isDefault: true } },
  );
  res.json({ businessId: req.params.id, defaultUpdatedAt });
});

export const getOne = asyncHandler(async (req, res) => {
  const membership = await memberOf(req);
  const workspace = await Workspace.findById(req.params.id);
  if (!workspace) throw notFound();
  res.json({ ...workspace.toJSON(), role: membership.role });
});

export const update = asyncHandler(async (req, res) => {
  const membership = await memberOf(req);
  if (!["owner", "admin"].includes(membership.role)) throw forbidden();
  const data = workspaceSchema.partial().parse(req.body);
  const workspace = await Workspace.findByIdAndUpdate(req.params.id, data, { new: true, omitUndefined: true });
  res.json(workspace.toJSON());
});

export const listMembers = asyncHandler(async (req, res) => {
  await memberOf(req);
  res.json(await Membership.find({ workspaceId: req.params.id }));
});

export const addMember = asyncHandler(async (req, res) => {
  const membership = await memberOf(req);
  if (!["owner", "admin"].includes(membership.role)) throw forbidden();
  const data = memberSchema.parse(req.body);
  const user = await internalRequest(config.urls.auth, `/auth/internal/user-by-email?email=${encodeURIComponent(data.email)}`);
  if (await Membership.exists({ workspaceId: req.params.id, userId: user.id })) throw conflict("This user is already a member.");
  res.status(201).json(await Membership.create({ workspaceId: req.params.id, userId: user.id, role: data.role }));
});

export const removeMember = asyncHandler(async (req, res) => {
  const membership = await memberOf(req);
  if (!["owner", "admin"].includes(membership.role)) throw forbidden();
  const target = await Membership.findOne({ workspaceId: req.params.id, userId: req.params.userId });
  if (!target) throw notFound();
  if (target.role === "owner") throw badRequest("The owner cannot be removed.");
  await target.deleteOne();
  res.status(204).end();
});

// ---------- internal ----------
export const internalMembership = asyncHandler(async (req, res) => {
  const { userId, workspaceId } = req.query;
  if (!mongoose.isValidObjectId(userId) || !mongoose.isValidObjectId(workspaceId)) throw badRequest("userId and workspaceId are required.");
  const membership = await Membership.findOne({ userId, workspaceId });
  if (!membership) throw notFound("Not a member.");
  res.json({ role: membership.role });
});
