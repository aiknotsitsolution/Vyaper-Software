import dns from "node:dns";
import net from "node:net";
import nodemailer from "nodemailer";

const DNS_LOOKUP_TIMEOUT_MS = 4_000;
const OTP_EMAIL_TIMEOUT_MS = 18_000;

export function getOtpSmtpConfig(env = process.env) {
  const missing = ["OTP_EMAIL_USER", "OTP_EMAIL_PASSWORD"].filter((name) => !env[name]);
  if (missing.length) {
    throw new Error(`Missing email OTP configuration: ${missing.join(", ")}.`);
  }

  const port = Number(env.OTP_EMAIL_PORT || 465);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("OTP_EMAIL_PORT must be a valid port number.");
  }

  const secureValue = env.OTP_EMAIL_SECURE;
  if (secureValue && !["true", "false"].includes(secureValue.toLowerCase())) {
    throw new Error("OTP_EMAIL_SECURE must be true or false.");
  }

  const host = env.OTP_EMAIL_HOST || "smtp.gmail.com";
  const password = host.toLowerCase() === "smtp.gmail.com"
    ? env.OTP_EMAIL_PASSWORD.replace(/\s/g, "")
    : env.OTP_EMAIL_PASSWORD;

  return {
    host,
    port,
    secure: secureValue ? secureValue.toLowerCase() === "true" : port === 465,
    connectionTimeout: 7_000,
    greetingTimeout: 7_000,
    socketTimeout: 7_000,
    auth: { user: env.OTP_EMAIL_USER, pass: password },
  };
}

export function createOtpEmailMessage(destination, code, env = process.env) {
  const from = env.OTP_EMAIL_FROM || env.OTP_EMAIL_USER;
  if (!from) throw new Error("OTP_EMAIL_USER must be configured to send email OTPs.");

  return {
    from,
    to: destination,
    subject: "Your verification code",
    text: `Your verification code is ${code}. It expires in 5 minutes. Do not share this code with anyone.`,
    html: `<p>Your verification code is <strong>${code}</strong>.</p><p>It expires in 5 minutes. Do not share this code with anyone.</p>`,
  };
}

export async function getOtpTransportConfig(env = process.env, resolve4 = dns.promises.resolve4) {
  const config = getOtpSmtpConfig(env);
  if (net.isIP(config.host)) return config;

  let timeout;
  const addresses = await Promise.race([
    resolve4(config.host),
    new Promise((_, reject) => {
      timeout = setTimeout(() => reject(new Error("Timed out resolving the SMTP hostname.")), DNS_LOOKUP_TIMEOUT_MS);
    }),
  ]).finally(() => clearTimeout(timeout));

  if (!addresses.length) throw new Error("The SMTP hostname did not resolve to an IPv4 address.");
  return { ...config, host: addresses[0], servername: config.host };
}

export async function sendOtpEmail(
  destination,
  code,
  env = process.env,
  transporter,
  timeoutMs = OTP_EMAIL_TIMEOUT_MS,
) {
  let timeout;
  let activeTransporter = transporter;
  try {
    await Promise.race([
      (async () => {
        if (!activeTransporter) {
          activeTransporter = nodemailer.createTransport(await getOtpTransportConfig(env));
        }
        await activeTransporter.sendMail(createOtpEmailMessage(destination, code, env));
      })(),
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error("Timed out sending the OTP email.")), timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timeout);
    activeTransporter?.close?.();
  }
}
