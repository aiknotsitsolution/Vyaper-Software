import express from "express";
import { requireAuth } from "../middlewares/isAuthenticated.js";
import { requireInternal } from "../middlewares/requireInternal.js";
import { authLimiter } from "../middlewares/rateLimit.js";
import { introspect, login, logout, me, register, sendOtp, userByEmail, verifyOtp } from "../controller/authController.js";

export function authRoutes() {
  const router = express.Router();
  const internal = express.Router();
  router.use("/internal", internal);

  internal.use(requireInternal);
  internal.post("/introspect", introspect);
  internal.get("/user-by-email", userByEmail);

  router.post("/register", authLimiter, register);
  router.post("/login", authLimiter, login);
  router.post("/otp/send", authLimiter, sendOtp);
  router.post("/otp/verify", authLimiter, verifyOtp);
  router.get("/me", requireAuth, me);
  router.get("/session", requireAuth, me);
  router.post("/logout", requireAuth, logout);
  return router;
}
