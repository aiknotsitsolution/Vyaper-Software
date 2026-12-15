import { useEffect, useRef, useState } from "react";
import { ArrowLeft, X } from "lucide-react";

export default function LoginModal({ onAuthenticated, onClose }) {
  const [method, setMethod] = useState("phone");
  const [countryCode, setCountryCode] = useState("+91");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [step, setStep] = useState("details");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const otpRefs = useRef([]);

  useEffect(() => {
    if (step === "otp") otpRefs.current[0]?.focus();
  }, [step]);

  const sendOtp = async (event) => {
    if (event) event.preventDefault();
    setError("");

    if (method === "phone" && phone.replace(/\D/g, "").length < 10) {
      setError("Please enter a valid 10-digit phone number.");
      return;
    }

    if (method === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    try {
      const baseUrl = import.meta.env.VITE_API_BASE_URL || "http://localhost:5165/api/v1";
      const response = await fetch(`${baseUrl}/auth/otp/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: method === "phone" ? `${countryCode}${phone}` : null,
          email: method === "email" ? email.trim() : null,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to send OTP.");

      setOtp(["", "", "", "", "", ""]);
      setStep("otp");
      if (import.meta.env.DEV && data.developmentOtp) {
        setError(`Development OTP: ${data.developmentOtp}`);
      }
    } catch (requestError) {
      setError(requestError.message || "Unable to connect to the authentication service.");
    } finally {
      setLoading(false);
    }
  };

  const updateOtp = (index, value) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    setOtp((current) => current.map((item, itemIndex) => itemIndex === index ? digit : item));
    setError("");
    if (digit && index < 5) otpRefs.current[index + 1]?.focus();
  };

  const verifyOtp = async (event) => {
    event.preventDefault();
    if (otp.some((digit) => !digit)) {
      setError("Please enter the complete 6-digit OTP.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const baseUrl = import.meta.env.VITE_API_BASE_URL || "http://localhost:5165/api/v1";
      const response = await fetch(`${baseUrl}/auth/otp/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: method === "phone" ? `${countryCode}${phone}` : null,
          email: method === "email" ? email.trim() : null,
          otp: otp.join(""),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to verify OTP.");
      onAuthenticated(data.accessToken);
    } catch (requestError) {
      setError(requestError.message || "Unable to connect to the authentication service.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="login-modal" role="dialog" aria-modal="true" aria-labelledby="login-modal-title">
        <header className="login-modal-header">
          {step === "otp" ? (
            <button type="button" className="login-icon-button" aria-label="Back" onClick={() => setStep("details")}>
              <ArrowLeft size={20} />
            </button>
          ) : (
            <span className="login-header-spacer" />
          )}
          <button type="button" className="login-icon-button" aria-label="Close" onClick={onClose}>
            <X size={21} />
          </button>
        </header>

        <div className="login-brand" aria-label="Vyapar">
          <span className="login-brand-mark">V</span>
          <strong>Vyapar</strong>
        </div>

        {step === "details" ? (
          <form className="login-details-form" onSubmit={sendOtp}>
            <h2 id="login-modal-title">Add New Account</h2>

            <div className="login-methods" role="tablist" aria-label="Login method">
              <button
                type="button"
                role="tab"
                aria-selected={method === "phone"}
                className={method === "phone" ? "active" : ""}
                onClick={() => {
                  setMethod("phone");
                  setError("");
                }}
              >
                <span className="login-radio" />
                Phone Number
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={method === "email"}
                className={method === "email" ? "active" : ""}
                onClick={() => {
                  setMethod("email");
                  setError("");
                }}
              >
                <span className="login-radio" />
                Email
              </button>
            </div>

            {method === "phone" ? (
              <label className="login-field">
                <span>Phone Number</span>
                <div className="login-phone-input">
                  <select
                    aria-label="Country code"
                    value={countryCode}
                    onChange={(event) => setCountryCode(event.target.value)}
                  >
                    <option value="+91">IN +91</option>
                    <option value="+1">US +1</option>
                    <option value="+44">UK +44</option>
                    <option value="+971">UAE +971</option>
                  </select>
                  <input
                    type="tel"
                    inputMode="numeric"
                    placeholder=""
                    value={phone}
                    onChange={(event) => setPhone(event.target.value.replace(/\D/g, "").slice(0, 10))}
                    aria-label="Phone number"
                  />
                </div>
              </label>
            ) : (
              <label className="login-field">
                <span>Email</span>
                <input
                  className="login-email-input"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@example.com"
                />
              </label>
            )}

            {error && <p className="login-error" role="alert">{error}</p>}
            <button className="login-primary-button" type="submit" disabled={loading}>
              {loading ? "Sending..." : "Send OTP"}
            </button>
          </form>
        ) : (
          <form className="login-details-form login-otp-form" onSubmit={verifyOtp}>
            <h2 id="login-modal-title">Enter OTP</h2>
            <p className="login-otp-copy">
              OTP sent to {method === "phone" ? `${countryCode} ${phone}` : email}
            </p>
            <div className="login-otp-inputs" aria-label="6-digit OTP">
              {otp.map((digit, index) => (
                <input
                  key={index}
                  ref={(element) => { otpRefs.current[index] = element; }}
                  value={digit}
                  inputMode="numeric"
                  maxLength={1}
                  aria-label={`OTP digit ${index + 1}`}
                  onChange={(event) => updateOtp(index, event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Backspace" && !digit && index > 0) {
                      otpRefs.current[index - 1]?.focus();
                    }
                  }}
                  onPaste={(event) => {
                    const digits = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
                    if (digits) {
                      event.preventDefault();
                      setOtp(Array.from({ length: 6 }, (_, otpIndex) => digits[otpIndex] || ""));
                      otpRefs.current[Math.min(digits.length, 6) - 1]?.focus();
                    }
                  }}
                />
              ))}
            </div>
            {error && <p className="login-error" role="alert">{error}</p>}
            <button className="login-primary-button" type="submit" disabled={loading}>
              {loading ? "Verifying..." : "Verify OTP"}
            </button>
            <button
              type="button"
              className="login-resend-button"
              disabled={loading}
              onClick={sendOtp}
            >
              Resend OTP
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
