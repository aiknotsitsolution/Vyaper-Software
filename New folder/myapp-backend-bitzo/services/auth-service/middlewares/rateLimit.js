import rateLimit from "express-rate-limit";

// Brute-force protection for login/register (on top of the gateway's global limit).
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.AUTH_RATE_LIMIT) || 50,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ message: "Too many attempts. Try again later." }),
});
