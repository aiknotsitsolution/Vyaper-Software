import crypto from "node:crypto";
import express from "express";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import {
  HttpError, asyncHandler, config, requireAuth, requireInternal, safeEqual, signAccessToken, unauthorized, verifyAccessToken,
} from "@vyapar/shared";
import { Otp, Session, User } from "../models/index.js";
import { deliverOtp } from "../providers/otpProvider.js";

const OTP_TTL_MINUTES = Number(process.env.OTP_TTL_MINUTES) || 10;
const OTP_RESEND_SECONDS = Number(process.env.OTP_RESEND_SECONDS) || 30;
const OTP_MAX_ATTEMPTS = Number(process.env.OTP_MAX_ATTEMPTS) || 5;

const hashOtp = (identifier, code) => crypto.createHmac("sha256", config.jwtSecret).update(`${identifier}:${code}`).digest("hex");

const phoneField = z.string().nullish().transform((v) => (v ? v.replace(/[\s\-()]/g, "") : undefined));
const emailField = z.string().nullish().transform((v) => (v ? v.trim().toLowerCase() : undefined));

function checkContact(value, ctx) {
  const hasPhone = Boolean(value.phone);
  const hasEmail = Boolean(value.email);
  if (hasPhone === hasEmail) ctx.addIssue({ code: "custom", message: "Provide either a phone number or an email address." });
  if (hasPhone && !/^\+?\d{10,15}$/.test(value.phone)) ctx.addIssue({ code: "custom", message: "Enter a valid phone number (10-15 digits).", path: ["phone"] });
  if (hasEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) ctx.addIssue({ code: "custom", message: "Enter a valid email address.", path: ["email"] });
}
const contactSchema = z.object({ phone: phoneField, email: emailField }).superRefine(checkContact);
const verifySchema = z.object({
  phone: phoneField, email: emailField, otp: z.string().regex(/^\d{6}$/, "OTP must be 6 digits."),
}).superRefine(checkContact);

const identifierOf = (c) => (c.phone ? `phone:${c.phone}` : `email:${c.email}`);
const publicUser = (u) => ({ id: String(u._id), phone: u.phone || null, email: u.email || null, name: u.name || null });

const limiter = (max) => rateLimit({
  windowMs: 15 * 60 * 1000, max, standardHeaders: true, legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ message: "Too many requests. Please try again later." }),
});

export function authRoutes() {
  const router = express.Router();

  router.post("/otp/send", limiter(20), asyncHandler(async (req, res) => {
    const contact = contactSchema.parse(req.body);
    const identifier = identifierOf(contact);
    const existing = await Otp.findOne({ identifier });
    if (existing) {
      const waitMs = OTP_RESEND_SECONDS * 1000 - (Date.now() - existing.lastSentAt.getTime());
      if (waitMs > 0) throw new HttpError(429, `Please wait ${Math.ceil(waitMs / 1000)} seconds before requesting another OTP.`);
    }
    const code = String(crypto.randomInt(100000, 1000000));
    await Otp.findOneAndUpdate(
      { identifier },
      { codeHash: hashOtp(identifier, code), expiresAt: new Date(Date.now() + OTP_TTL_MINUTES * 60_000), attempts: 0, lastSentAt: new Date() },
      { upsert: true, setDefaultsOnInsert: true },
    );
    await deliverOtp({ ...contact, code, ttlMinutes: OTP_TTL_MINUTES });
    res.json({
      message: "OTP sent.",
      expiresInSeconds: OTP_TTL_MINUTES * 60,
      resendAfterSeconds: OTP_RESEND_SECONDS,
      ...(config.isProd ? {} : { developmentOtp: code }),
    });
  }));

  router.post("/otp/verify", limiter(60), asyncHandler(async (req, res) => {
    const { otp, ...contact } = verifySchema.parse(req.body);
    const identifier = identifierOf(contact);
    const record = await Otp.findOne({ identifier });
    if (!record || record.expiresAt < new Date()) throw new HttpError(400, "OTP expired or not requested. Please request a new OTP.");
    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      await record.deleteOne();
      throw new HttpError(429, "Too many incorrect attempts. Please request a new OTP.");
    }
    if (!safeEqual(record.codeHash, hashOtp(identifier, otp))) {
      await Otp.updateOne({ _id: record._id }, { $inc: { attempts: 1 } });
      throw new HttpError(400, "Incorrect OTP. Please check the code and try again.");
    }
    await record.deleteOne(); // one-time use

    const key = contact.phone ? { phone: contact.phone } : { email: contact.email };
    const user = await User.findOneAndUpdate(key, { $set: { lastLoginAt: new Date() }, $setOnInsert: key }, { upsert: true, new: true });

    const session = new Session({
      userId: user._id, expiresAt: new Date(), userAgent: String(req.headers["user-agent"] || "").slice(0, 300), ip: req.ip,
    });
    const accessToken = signAccessToken({ userId: user._id, sessionId: session._id });
    const { exp } = jwt.decode(accessToken);
    session.expiresAt = new Date(exp * 1000);
    await session.save();

    res.json({ accessToken, tokenType: "Bearer", expiresAt: session.expiresAt.toISOString(), user: publicUser(user) });
  }));

  const activeSession = async (userId, sessionId) => Session.findOne({
    _id: sessionId, userId, revokedAt: { $exists: false }, expiresAt: { $gt: new Date() },
  });

  router.get("/session", requireAuth, asyncHandler(async (req, res) => {
    const session = await activeSession(req.user.id, req.user.sessionId);
    const user = session && await User.findById(req.user.id);
    if (!session || !user) throw unauthorized("Your session has expired. Please sign in again.");
    res.json({ user: publicUser(user), session: { id: String(session._id), expiresAt: session.expiresAt.toISOString() } });
  }));

  router.post("/logout", requireAuth, asyncHandler(async (req, res) => {
    await Session.updateOne({ _id: req.user.sessionId, userId: req.user.id }, { $set: { revokedAt: new Date() } });
    res.status(204).end();
  }));

  // Used by the gateway to reject revoked tokens. Never exposed publicly.
  router.post("/internal/introspect", requireInternal, asyncHandler(async (req, res) => {
    try {
      const payload = verifyAccessToken(String(req.body?.token || ""));
      const session = await activeSession(payload.sub, payload.sid);
      res.json(session ? { active: true, userId: payload.sub, sessionId: payload.sid } : { active: false });
    } catch {
      res.json({ active: false });
    }
  }));

  return router;
}
