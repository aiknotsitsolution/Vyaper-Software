import test from "node:test";
import assert from "node:assert/strict";
import {
  createOtpEmailMessage, getOtpSmtpConfig, getOtpTransportConfig, sendOtpEmail,
} from "../services/otpMailer.js";

test("OTP SMTP config requires credentials and defaults to Gmail TLS", () => {
  assert.throws(
    () => getOtpSmtpConfig({}),
    /OTP_EMAIL_USER, OTP_EMAIL_PASSWORD/,
  );
  assert.deepEqual(
    getOtpSmtpConfig({ OTP_EMAIL_USER: "sender@example.com", OTP_EMAIL_PASSWORD: "app-password" }),
    {
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      connectionTimeout: 7_000,
      greetingTimeout: 7_000,
      socketTimeout: 7_000,
      auth: { user: "sender@example.com", pass: "app-password" },
    },
  );
});

test("Gmail SMTP config removes formatting spaces from App Passwords", () => {
  const config = getOtpSmtpConfig({
    OTP_EMAIL_USER: "sender@example.com",
    OTP_EMAIL_PASSWORD: "abcd efgh ijkl mnop",
  });
  assert.equal(config.auth.pass, "abcdefghijklmnop");

  const customSmtpConfig = getOtpSmtpConfig({
    OTP_EMAIL_HOST: "smtp.example.com",
    OTP_EMAIL_USER: "sender@example.com",
    OTP_EMAIL_PASSWORD: "pass with spaces",
  });
  assert.equal(customSmtpConfig.auth.pass, "pass with spaces");
});

test("SMTP transport resolves the hostname and retains it for TLS verification", async () => {
  const config = await getOtpTransportConfig({
    OTP_EMAIL_HOST: "smtp.gmail.com",
    OTP_EMAIL_USER: "sender@example.com",
    OTP_EMAIL_PASSWORD: "app-password",
  }, async (hostname) => {
    assert.equal(hostname, "smtp.gmail.com");
    return ["172.217.194.109"];
  });
  assert.equal(config.host, "172.217.194.109");
  assert.equal(config.servername, "smtp.gmail.com");
});

test("OTP email contains recipient, code, and expiry guidance", () => {
  const message = createOtpEmailMessage("recipient@example.com", "012345", {
    OTP_EMAIL_USER: "sender@example.com",
  });
  assert.equal(message.to, "recipient@example.com");
  assert.equal(message.from, "sender@example.com");
  assert.match(message.text, /012345/);
  assert.match(message.text, /5 minutes/);
});

test("sendOtpEmail submits the generated message to Nodemailer", async () => {
  let submitted;
  await sendOtpEmail(
    "recipient@example.com",
    "012345",
    { OTP_EMAIL_USER: "sender@example.com" },
    { sendMail: async (message) => { submitted = message; } },
  );
  assert.equal(submitted.to, "recipient@example.com");
  assert.match(submitted.text, /012345/);
});

test("sendOtpEmail times out and closes a stalled SMTP transport", async () => {
  let closed = false;
  await assert.rejects(
    sendOtpEmail(
      "recipient@example.com",
      "012345",
      { OTP_EMAIL_USER: "sender@example.com" },
      {
        sendMail: () => new Promise(() => {}),
        close: () => { closed = true; },
      },
      10,
    ),
    /Timed out sending the OTP email/,
  );
  assert.equal(closed, true);
});
