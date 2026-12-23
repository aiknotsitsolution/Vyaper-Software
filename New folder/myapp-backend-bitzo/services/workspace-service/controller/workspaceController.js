import mongoose from "mongoose";
import crypto from "node:crypto";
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

export const googleProfileSetupSchema = z.object({
  businessName: text(120),
  category: text(80),
  businessType: z.array(text(80)).max(10).optional(),
  address: z.object({
    country: text(80), street: text(300), city: text(120), pincode: text(20), state: text(120),
  }).partial().optional(),
  match: text(160).optional(),
  pin: z.object({ x: z.coerce.number().finite(), y: z.coerce.number().finite() }).optional(),
  phone: text(30).optional(),
  website: text(300).optional(),
  chat: text(80).optional(),
  contactPhone: text(30).optional(),
  consent: z.object({ news: z.boolean(), surveys: z.boolean() }).partial().optional(),
  verifyMethod: z.enum(["phone", "photo"]).optional(),
  status: z.enum(["in-progress", "verification-selected"]).optional(),
}).passthrough();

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

export const getGoogleProfileSetup = asyncHandler(async (req, res) => {
  await memberOf(req);
  const workspace = await Workspace.findById(req.params.id);
  if (!workspace) throw notFound();
  res.json({
    setup: workspace.settings?.googleProfileSetup || null,
    connection: workspace.settings?.googleProfileConnection || null,
  });
});

export const saveGoogleProfileSetup = asyncHandler(async (req, res) => {
  const membership = await memberOf(req);
  if (!["owner", "admin"].includes(membership.role)) throw forbidden();
  const setup = googleProfileSetupSchema.parse(req.body);
  const workspace = await Workspace.findById(req.params.id);
  if (!workspace) throw notFound();
  workspace.name = setup.businessName || workspace.name;
  workspace.category = setup.category || workspace.category;
  workspace.businessType = (setup.businessType || []).join(", ") || workspace.businessType;
  workspace.phone = setup.phone || workspace.phone;
  const existingAddress = workspace.address && typeof workspace.address === "object"
    && !Array.isArray(workspace.address)
    ? workspace.address
    : {};
  workspace.address = {
    ...existingAddress,
    line1: setup.address?.street || existingAddress.line1,
    city: setup.address?.city || existingAddress.city,
    pincode: setup.address?.pincode || existingAddress.pincode,
    state: setup.address?.state || existingAddress.state,
    country: setup.address?.country || existingAddress.country || "India",
  };
  workspace.settings = {
    ...(workspace.settings || {}),
    googleProfileSetup: setup,
  };
  await workspace.save();
  res.json({ setup: workspace.settings.googleProfileSetup });
});

function googleOAuthSecret() {
  return process.env.GOOGLE_OAUTH_STATE_SECRET || process.env.JWT_SECRET || "dev-only-google-oauth-state-secret";
}

export function createGoogleOAuthState(businessId) {
  const payload = Buffer.from(JSON.stringify({
    businessId: String(businessId),
    expiresAt: Date.now() + 10 * 60 * 1000,
  })).toString("base64url");
  const signature = crypto.createHmac("sha256", googleOAuthSecret()).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyGoogleOAuthState(state, businessId) {
  const [payload, signature] = String(state || "").split(".");
  if (!payload || !signature) throw badRequest("Invalid Google OAuth state.");
  const expected = crypto.createHmac("sha256", googleOAuthSecret()).update(payload).digest("base64url");
  if (signature.length !== expected.length
    || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    throw badRequest("Invalid Google OAuth state.");
  }
  let data;
  try {
    data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    throw badRequest("Invalid Google OAuth state.");
  }
  if (data.businessId !== String(businessId) || data.expiresAt < Date.now()) {
    throw badRequest("Google OAuth state has expired.");
  }
  return data;
}

export const startGoogleOAuth = asyncHandler(async (req, res) => {
  await memberOf(req);
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI;
  if (!clientId || !redirectUri) {
    throw badRequest("Google OAuth is not configured on the backend.");
  }
  const state = createGoogleOAuthState(req.params.id);
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile https://www.googleapis.com/auth/business.manage");
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("state", state);
  res.json({ url: url.toString() });
});

export const completeGoogleOAuth = asyncHandler(async (req, res) => {
  const membership = await memberOf(req);
  if (!["owner", "admin"].includes(membership.role)) throw forbidden();
  const { code, state } = z.object({
    code: z.string().min(1),
    state: z.string().min(1),
  }).parse(req.body);
  verifyGoogleOAuthState(state, req.params.id);
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri) {
    throw badRequest("Google OAuth is not configured on the backend.");
  }
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code, client_id: clientId, client_secret: clientSecret,
      redirect_uri: redirectUri, grant_type: "authorization_code",
    }),
  });
  if (!tokenResponse.ok) throw badRequest("Google authorization could not be completed.");
  const token = await tokenResponse.json();
  const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${token.access_token}` },
  });
  if (!profileResponse.ok) throw badRequest("Google account details could not be loaded.");
  const profile = await profileResponse.json();
  const workspace = await Workspace.findById(req.params.id);
  if (!workspace) throw notFound();
  workspace.settings = {
    ...(workspace.settings || {}),
    googleProfileConnection: {
      email: profile.email || "",
      name: profile.name || "",
      picture: profile.picture || "",
      connectedAt: new Date(),
    },
  };
  await workspace.save();
  res.json({ connection: workspace.settings.googleProfileConnection });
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
