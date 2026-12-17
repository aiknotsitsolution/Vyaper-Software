import express from "express";
import rateLimit from "express-rate-limit";
import { requireAuth, requireInternal } from "@vyapar/shared";
import { getSession, introspect, logout, sendOtp, verifyOtp } from "../controllers/index.js";

const limiter = (max) => rateLimit({
  windowMs: 15 * 60 * 1000, max, standardHeaders: true, legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ message: "Too many requests. Please try again later." }),
});

export function authRoutes() {
  const router = express.Router();

  router.post("/otp/send", limiter(20), sendOtp);
  router.post("/otp/verify", limiter(60), verifyOtp);
  router.get("/session", requireAuth, getSession);
  router.post("/logout", requireAuth, logout);
  router.post("/internal/introspect", requireInternal, introspect);

  return router;
}
