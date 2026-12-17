import nodemailer from "nodemailer";
import { HttpError, config } from "@vyapar/shared";

const env = process.env;
let transporter;

function mailer() {
  if (!env.SMTP_HOST) return null;
  transporter ||= nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: Number(env.SMTP_PORT) || 587,
    secure: env.SMTP_SECURE === "true",
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
  return transporter;
}

async function sendSmsTwilio(to, body) {
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token, TWILIO_FROM: from } = env;
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ To: to, From: from, Body: body }),
  });
  if (!response.ok) throw new Error(`Twilio responded with ${response.status}`);
}

/**
 * Delivers the OTP. Email -> SMTP, phone -> Twilio (when configured).
 * Outside production, falls back to the console so local development works with no setup.
 */
export async function deliverOtp({ phone, email, code, ttlMinutes }) {
  const message = `Your Vyapar verification code is ${code}. It expires in ${ttlMinutes} minutes.`;
  try {
    if (email && mailer()) {
      await mailer().sendMail({ from: env.MAIL_FROM || env.SMTP_USER, to: email, subject: "Your Vyapar verification code", text: message });
      return { delivered: true };
    }
    if (phone && env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM) {
      await sendSmsTwilio(phone, message);
      return { delivered: true };
    }
  } catch (error) {
    console.error("[auth] OTP delivery failed:", error.message);
    throw new HttpError(502, "We could not send the OTP right now. Please try again.");
  }
  if (config.isProd) throw new HttpError(503, "OTP delivery is not configured on the server.");
  console.log(`[auth] DEV OTP for ${phone || email}: ${code}`);
  return { delivered: false };
}
