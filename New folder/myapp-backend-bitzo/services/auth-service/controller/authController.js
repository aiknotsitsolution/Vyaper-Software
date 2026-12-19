import crypto from "node:crypto";
import { z } from "zod";
import {
  asyncHandler, badRequest, conflict, email, HttpError, notFound, reqText, unauthorized, verifyAccessToken,
} from "@myapp/shared";
import { OtpChallenge, Session, User } from "../models/index.js";
import { hashPassword, verifyPassword } from "../utils/passwords.js";
import { issueToken } from "../services/sessionService.js";
import { sendOtpEmail } from "../services/otpMailer.js";

const registerSchema = z.object({
  name: reqText("Name", 100),
  email,
  password: z.string().min(8, "Password must be at least 8 characters.").max(128),
});
const loginSchema = z.object({ email, password: z.string().min(1, "Password is required.") });
const otpInputSchema = z.object({
  email: z.preprocess((value) => value === "" ? null : value, email.nullable().optional()),
  phone: z.preprocess((value) => value === "" ? null : value, z.string().trim().nullable().optional()),
});
const otpSchema = otpInputSchema.refine((value) => Boolean(value.email) !== Boolean(value.phone), "Provide either an email address or a phone number.");
const verifyOtpSchema = otpInputSchema.extend({
  otp: z.string().regex(/^\d{6}$/, "Enter the 6-digit OTP."),
}).refine((value) => Boolean(value.email) !== Boolean(value.phone), "Provide either an email address or a phone number.");
const OTP_TTL_MS = 5 * 60_000;
const OTP_RESEND_MS = 60_000;
const OTP_MAX_ATTEMPTS = 5;

function normalizeDestination(input) {
  const parsed = otpSchema.parse(input);
  if (parsed.email) return { destination: parsed.email.toLowerCase(), channel: "email" };
  const phone = parsed.phone.replace(/[^\d+]/g, "");
  if (!/^\+?\d{7,15}$/.test(phone)) throw badRequest("Enter a valid phone number.");
  return { destination: phone.startsWith("+") ? phone : `+${phone}`, channel: "phone" };
}

function hashOtp(destination, code) {
  return crypto.createHmac("sha256", process.env.JWT_SECRET || "dev-only-jwt-secret-change-me")
    .update(`${destination}:${code}`).digest("hex");
}

async function deliverOtp(destination, channel, code) {
  if (channel === "email") {
    const hasEmailCredentials = process.env.OTP_EMAIL_USER || process.env.OTP_EMAIL_PASSWORD;
    if (process.env.NODE_ENV !== "production" && !hasEmailCredentials) return;
    try {
      await sendOtpEmail(destination, code);
    } catch (error) {
      console.error("[OTP email delivery] SMTP send failed:", error.code || error.message);
      throw new HttpError(503, "Email delivery is unavailable. Check SMTP settings and network access.");
    }
    return;
  }
  if (process.env.NODE_ENV !== "production") return;
  const endpoint = process.env.OTP_DELIVERY_URL;
  if (!endpoint) throw new Error("OTP_DELIVERY_URL must be configured for phone OTP delivery in production.");
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(process.env.OTP_DELIVERY_TOKEN ? { authorization: `Bearer ${process.env.OTP_DELIVERY_TOKEN}` } : {}),
    },
    body: JSON.stringify({ destination, channel, code }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`OTP provider returned HTTP ${response.status}.`);
}

export const sendOtp = asyncHandler(async (req, res) => {
  const { destination, channel } = normalizeDestination(req.body);
  const now = new Date();
  const previous = await OtpChallenge.findOne({ destination });
  if (previous && now.getTime() - previous.lastSentAt.getTime() < OTP_RESEND_MS) {
    throw badRequest("Please wait before requesting another OTP.");
  }
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  await deliverOtp(destination, channel, code);
  await OtpChallenge.findOneAndUpdate(
    { destination },
    {
      destination, channel, codeHash: hashOtp(destination, code),
      expiresAt: new Date(now.getTime() + OTP_TTL_MS), lastSentAt: now, attempts: 0,
    },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  );
  res.json({
    message: "OTP sent.",
    expiresIn: OTP_TTL_MS / 1000,
    ...(process.env.NODE_ENV !== "production" ? { developmentOtp: code } : {}),
  });
});

export const verifyOtp = asyncHandler(async (req, res) => {
  const { otp, ...contact } = verifyOtpSchema.parse(req.body);
  const { destination, channel } = normalizeDestination(contact);
  const challenge = await OtpChallenge.findOne({ destination });
  if (!challenge || challenge.channel !== channel || challenge.expiresAt <= new Date()) {
    throw unauthorized("The OTP is invalid or has expired. Request a new one.");
  }
  if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
    throw unauthorized("Too many incorrect attempts. Request a new OTP.");
  }
  const expected = Buffer.from(challenge.codeHash, "hex");
  const actual = Buffer.from(hashOtp(destination, otp), "hex");
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
    challenge.attempts += 1;
    await challenge.save();
    throw unauthorized("The OTP is incorrect.");
  }
  await challenge.deleteOne();

  const contactFilter = channel === "email" ? { email: destination } : { phone: destination };
  const user = await User.findOneAndUpdate(
    contactFilter,
    { $setOnInsert: { ...contactFilter, name: "My Account" } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
  res.json({ accessToken: await issueToken(user, req), user: user.toJSON() });
});

export const register = asyncHandler(async (req, res) => {
  const data = registerSchema.parse(req.body);
  if (await User.exists({ email: data.email })) throw conflict("An account with this email already exists.");
  const user = await User.create({ name: data.name, email: data.email, passwordHash: await hashPassword(data.password) });
  res.status(201).json({ token: await issueToken(user, req), user: user.toJSON() });
});

export const login = asyncHandler(async (req, res) => {
  const data = loginSchema.parse(req.body);
  const user = await User.findOne({ email: data.email }).select("+passwordHash");
  if (!user || !(await verifyPassword(data.password, user.passwordHash))) throw unauthorized("Invalid email or password.");
  res.json({ token: await issueToken(user, req), user: user.toJSON() });
});

export const me = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) throw notFound("User not found.");
  res.json(user.toJSON());
});

export const logout = asyncHandler(async (req, res) => {
  await Session.updateOne({ _id: req.user.sessionId }, { revokedAt: new Date() });
  res.status(204).end();
});

// ---------- internal ----------
export const introspect = asyncHandler(async (req, res) => {
  try {
    const payload = verifyAccessToken(String(req.body?.token || ""));
    const session = await Session.findById(payload.sid);
    const active = !!session && !session.revokedAt && session.expiresAt > new Date();
    res.json({ active, userId: active ? payload.sub : undefined });
  } catch {
    res.json({ active: false });
  }
});

export const userByEmail = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: String(req.query.email || "").toLowerCase() });
  if (!user) throw notFound("No user with this email.");
  res.json(user.toJSON());
});
