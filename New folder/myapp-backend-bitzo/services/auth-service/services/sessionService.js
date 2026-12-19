import { config, signAccessToken } from "@myapp/shared";
import { Session } from "../models/index.js";

const durationMs = (v) => {
  const m = /^(\d+)([smhd])$/.exec(String(v));
  return m ? Number(m[1]) * { s: 1e3, m: 6e4, h: 36e5, d: 864e5 }[m[2]] : 7 * 864e5;
};

export async function issueToken(user, req) {
  const session = await Session.create({
    userId: user._id, userAgent: String(req.headers["user-agent"] || "").slice(0, 200),
    expiresAt: new Date(Date.now() + durationMs(config.jwtExpiresIn)),
  });
  return signAccessToken({ userId: user._id, sessionId: session._id });
}
