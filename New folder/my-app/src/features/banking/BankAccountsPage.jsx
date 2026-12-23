import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  CircleCheck,
  CircleDollarSign,
  CreditCard,
  Info,
  Landmark,
  Plus,
  Printer,
  QrCode,
  Search,
  Smartphone,
  X,
} from "lucide-react";
import { notify } from "@/shared/notifications/toastQueue";
import { createFinanceRecord, listFinanceRecords } from "@/features/finance/financeApi";
import { LoadingIndicator } from "@/shared/components/LoadingIndicator";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";
import { BankNameSelect } from "@/shared/components/BankNameSelect";

const BANK_INTEGRATIONS_KEY = "vyapar-bank-integrations";

function localDateValue(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function readIntegrations() {
  const stored = window.localStorage.getItem(BANK_INTEGRATIONS_KEY);
  if (!stored) return [];
  const integrations = JSON.parse(stored);
  if (!Array.isArray(integrations)) throw new Error("Saved integration data is invalid.");
  return integrations;
}

function storeIntegration(integration) {
  const saved = readIntegrations().filter((entry) => entry.type !== integration.type);
  window.localStorage.setItem(BANK_INTEGRATIONS_KEY, JSON.stringify([...saved, integration]));
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function BankIllustration() {
  return (
    <div className="bank-accounts-illustration" aria-hidden="true">
      <span className="bank-accounts-coin bank-accounts-coin-one">₹</span>
      <span className="bank-accounts-coin bank-accounts-coin-two">₹</span>
      <span className="bank-accounts-coin bank-accounts-coin-three">₹</span>
      <Landmark size={178} strokeWidth={1.4} />
    </div>
  );
}

function BankFeature({ icon: Icon, title, description }) {
  return (
    <article className="bank-accounts-feature">
      <span className="bank-accounts-feature-icon"><Icon size={20} /></span>
      <div>
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
    </article>
  );
}

function PhonePeLogo({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" role="img" aria-label="PhonePe logo">
      <path
        fill="#5f259f"
        d="M10.206 9.941h2.949v4.692c-.402.201-.938.268-1.34.268-1.072 0-1.609-.536-1.609-1.743V9.941zm13.47 4.816c-1.523 6.449-7.985 10.442-14.433 8.919C2.794 22.154-1.199 15.691.324 9.243 1.847 2.794 8.309-1.199 14.757.324c6.449 1.523 10.442 7.985 8.919 14.433zm-6.231-5.888a.887.887 0 0 0-.871-.871h-1.609l-3.686-4.222c-.335-.402-.871-.536-1.407-.402l-1.274.401c-.201.067-.268.335-.134.469l4.021 3.82H6.386c-.201 0-.335.134-.335.335v.67c0 .469.402.871.871.871h.938v3.217c0 2.413 1.273 3.82 3.418 3.82.67 0 1.206-.067 1.877-.335v2.145c0 .603.469 1.072 1.072 1.072h.938a.432.432 0 0 0 .402-.402V9.874h1.542c.201 0 .335-.134.335-.335v-.67z"
      />
    </svg>
  );
}

function RazorpayLogo({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" role="img" aria-label="Razorpay logo">
      <path
        fill="#0c2451"
        d="M22.436 0l-11.91 7.773-1.174 4.276 6.625-4.297L11.65 24h4.391l6.395-24zM14.26 10.098L3.389 17.166 1.564 24h9.008l3.688-13.902Z"
      />
    </svg>
  );
}

export default function BankAccountsPage() {
  const navigate = useNavigate();
  const [stored, setStored] = useState({ accounts: [], error: "" });
  useEffect(() => {
    const controller = new AbortController();
    listFinanceRecords("bank-accounts", { limit: 200 }, controller.signal)
      .then((result) => setStored({ accounts: result.data, error: "" }))
      .catch((error) => {
        if (error.name !== "AbortError") setStored((previous) => ({ ...previous, error: error.message }));
      });
    return () => controller.abort();
  }, []);

  return (
    <section className="bank-accounts-page">
      <header className="bank-accounts-heading">
        <h1>Banks</h1>
        <button type="button" aria-label="More bank options" onClick={() => notify("Bank accounts", "Use Add Bank Account to add another account.")}>
          <span aria-hidden="true">⋮</span>
        </button>
      </header>
      <div className="bank-accounts-panel">
        {stored.error && <p className="bank-accounts-error" role="alert">{stored.error}</p>}
        {stored.accounts.length === 0 ? (
          <div className="bank-accounts-empty">
            <h2>Manage Multiple Bank Accounts</h2>
            <p className="bank-accounts-subtitle">
              With Vyapar you can manage multiple banks and payment types like UPI, Net Banking and Credit Card
            </p>
            <BankIllustration />
            <div className="bank-accounts-features">
              <BankFeature
                icon={Printer}
                title="Print Bank Details on Invoices"
                description="Print account details on invoices and get payments via NEFT/RTGS/IMPS."
              />
              <BankFeature
                icon={Landmark}
                title="Unlimited Payment Types"
                description="Record transactions by methods like Banks, UPI, Net Banking and Cards."
              />
              <BankFeature
                icon={CreditCard}
                title="Print UPI QR Code on Invoices"
                description="Print QR code on your invoices or send payment links to your customers."
              />
            </div>
            <button type="button" className="bank-accounts-primary" onClick={() => navigate("/bank-accounts/add")}>
              <Plus size={17} /> Add Bank Account
            </button>
          </div>
        ) : (
          <div className="bank-accounts-list">
            <header>
              <div>
                <h2>Bank Accounts</h2>
                <p>Manage your business bank accounts and payment options.</p>
              </div>
              <button type="button" className="bank-accounts-primary" onClick={() => navigate("/bank-accounts/add")}>
                <Plus size={17} /> Add Bank Account
              </button>
            </header>
            {stored.accounts.map((account) => (
              <article className="bank-accounts-row" key={account.id}>
                <span className="bank-accounts-row-icon"><Landmark size={21} /></span>
                <div>
                  <strong>{account.name}</strong>
                  <span>{[account.bankName, account.accountNumber && `A/C ${account.accountNumber}`].filter(Boolean).join(" · ") || "Bank account"}</span>
                </div>
                <strong>{formatCurrency(account.currentBalance)}</strong>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

const emptyBankForm = () => ({
  name: "",
  openingBalance: "",
  asOfDate: localDateValue(),
  accountNumber: "",
  ifscCode: "",
  upiId: "",
  bankName: "",
  accountHolderName: "",
  printOfflineUpiQr: false,
  printBankDetails: false,
});

export function BankAccountForm() {
  const { confirm, dialog } = useConfirmDialog();
  const navigate = useNavigate();
  const [form, setForm] = useState(emptyBankForm);
  const [showMoreFields, setShowMoreFields] = useState(false);
  const [error, setError] = useState("");
  const [phonePeOpen, setPhonePeOpen] = useState(false);
  const [cardMachineOpen, setCardMachineOpen] = useState(false);
  const [gatewayOpen, setGatewayOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const requestClose = async () => {
    if (saving) return;
    if (await confirm({
      title: "Close Bank Account Form?",
      message: "Your unsaved bank account details will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) navigate("/bank-accounts");
  };

  const updateForm = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setError("");
  };

  const saveAccount = async (event) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Enter an account display name to continue.");
      return;
    }

    setSaving(true);
    try {
      const account = await createFinanceRecord("bank-accounts", {
        ...form,
        name: form.name.trim(),
      });
      notify("Bank account saved", `${account.name} was added to your bank accounts.`);
      navigate("/bank-accounts");
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  if (phonePeOpen) {
    return <PhonePeSetup onBack={() => setPhonePeOpen(false)} />;
  }

  return (
    <section className="bank-account-form-page">
      {dialog}
      <header className="bank-account-form-heading">
        <h1>Add Bank Account</h1>
      </header>
      <form className="bank-account-form-content" onSubmit={saveAccount}>
        <div className="bank-account-form-fields">
          <label>
            <span>Account Display Name <b>*</b></span>
            <input autoFocus value={form.name} onChange={(event) => updateForm("name", event.target.value)} placeholder="Enter Account Display Name" />
          </label>
          <label>
            <span>Opening Balance</span>
            <input type="number" step="0.01" value={form.openingBalance} onChange={(event) => updateForm("openingBalance", event.target.value)} placeholder="Enter Opening Balance" />
          </label>
          <label>
            <span>As of Date</span>
            <input type="date" value={form.asOfDate} onChange={(event) => updateForm("asOfDate", event.target.value)} />
          </label>
          {showMoreFields && (
            <>
              <label>
                <span>Account Number</span>
                <input value={form.accountNumber} onChange={(event) => updateForm("accountNumber", event.target.value)} placeholder="Enter Account Number" />
              </label>
              <label className="bank-account-ifsc-field">
                <span>IFSC Code</span>
                <input value={form.ifscCode} onChange={(event) => updateForm("ifscCode", event.target.value)} placeholder="Enter IFSC" />
                <Search size={17} aria-hidden="true" />
              </label>
              <label>
                <span>UPI ID for QR Code</span>
                <input value={form.upiId} onChange={(event) => updateForm("upiId", event.target.value)} placeholder="Enter UPI ID" />
              </label>
              <label>
                <span>Bank Name</span>
                <BankNameSelect value={form.bankName} onChange={(event) => updateForm("bankName", event.target.value)} />
              </label>
              <label>
                <span>Account Holder Name</span>
                <input value={form.accountHolderName} onChange={(event) => updateForm("accountHolderName", event.target.value)} placeholder="Enter Account Holder Name" />
              </label>
            </>
          )}
        </div>
        <button type="button" className="bank-account-more-fields" onClick={() => setShowMoreFields((visible) => !visible)}>
          <Plus size={17} /> {showMoreFields ? "Show fewer fields" : "Add more fields"}
        </button>
        <div className="bank-account-form-checks">
          <label>
            <input type="checkbox" checked={form.printOfflineUpiQr} onChange={(event) => updateForm("printOfflineUpiQr", event.target.checked)} />
            Print offline UPI QR on Invoices (Only UPI, No automatic reconciliation)
            <Info size={15} aria-label="Offline UPI QR information" />
          </label>
          <label>
            <input type="checkbox" checked={form.printBankDetails} onChange={(event) => updateForm("printBankDetails", event.target.checked)} />
            Print Bank Details on Invoices
            <Info size={15} aria-label="Bank details printing information" />
          </label>
        </div>
        {error && <p className="bank-account-form-error" role="alert">{error}</p>}
        <div className="bank-account-services">
          <button type="button" className="bank-account-service-card" onClick={() => setPhonePeOpen(true)}>
            <span>
              <strong>PhonePe SQR</strong>
              <small>Scan, pay, auto-reconcile</small>
              <span className="bank-account-service-action">Link PhonePe QR <ChevronRight size={16} /></span>
            </span>
            <span className="bank-account-qr-art"><span><PhonePeLogo /> PhonePe</span><QrCode size={39} /></span>
          </button>
          <button type="button" className="bank-account-service-card" onClick={() => setCardMachineOpen(true)}>
            <span>
              <strong>Card Machine (EDC)</strong>
              <small>Card payments at your counter</small>
              <span className="bank-account-service-action">Add Card Machine <ChevronRight size={16} /></span>
            </span>
            <span className="bank-account-machine-art"><Smartphone size={48} /></span>
          </button>
          <button type="button" className="bank-account-service-card" onClick={() => setGatewayOpen(true)}>
            <span>
              <strong>Payment Gateway (Razorpay)</strong>
              <small>Collect payments online &amp; via links</small>
              <span className="bank-account-service-action">Add Payment Gateway <ChevronRight size={16} /></span>
            </span>
            <span className="bank-account-gateway-art"><RazorpayLogo /><small>Razorpay</small></span>
          </button>
        </div>
        <footer className="bank-account-form-footer">
          <button type="button" onClick={requestClose}>Cancel</button>
          <button type="submit" className="bank-account-save-button" disabled={saving}>
            {saving && <LoadingIndicator label="Saving bank account" />} {saving ? "Saving..." : "Save Details"}
          </button>
        </footer>
      </form>

      {cardMachineOpen && <CardMachineDialog onClose={() => setCardMachineOpen(false)} />}
      {gatewayOpen && <GatewayDialog onClose={() => setGatewayOpen(false)} />}
    </section>
  );
}

function PhonePeSetup({ onBack }) {
  const [qrId, setQrId] = useState("");
  const [mobile, setMobile] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [message, setMessage] = useState("");

  const requestOtp = (event) => {
    event.preventDefault();
    if (!qrId.trim() || !/^\d{10}$/.test(mobile)) {
      setMessage("Enter your QR ID and a valid 10-digit registered mobile number.");
      return;
    }
    if (!agreed) {
      setMessage("Please accept the Terms & Conditions to continue.");
      return;
    }
    setMessage("PhonePe OTP service is not connected yet. No OTP was sent.");
  };

  return (
    <section className="bank-phonepe-page">
      <header className="bank-phonepe-heading">
        <button type="button" aria-label="Back to Add Bank Account" onClick={onBack}><ArrowLeft size={20} /></button>
        <h1>Add PhonePe SQR</h1>
        <span>PhonePe QR Display Name: <strong>VYP PhonePe QR</strong> <button type="button" aria-label="Edit PhonePe QR display name" onClick={() => notify("PhonePe QR name", "Display-name editing will be available after PhonePe is connected.")}>✎</button></span>
      </header>
      <div className="bank-phonepe-brand">PhonePe</div>
      <div className="bank-phonepe-content">
        <p className="bank-phonepe-instruction">Please provide below information to enable PhonePe integrated solution for your existing PhonePe account</p>
        <h2>Your PhonePe account information</h2>
        <div className="bank-phonepe-fields">
          <form onSubmit={requestOtp}>
            <label>
              <span>QR ID <Info size={15} /></span>
              <input value={qrId} onChange={(event) => setQrId(event.target.value)} placeholder="Enter QR ID" />
            </label>
            <label>
              <span><b>*</b> Registered Mobile No</span>
              <input inputMode="numeric" maxLength={10} value={mobile} onChange={(event) => setMobile(event.target.value.replace(/\D/g, ""))} placeholder="Enter Registered Mobile No" />
            </label>
            <label className="bank-phonepe-terms">
              <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
              I agree to the <button type="button" onClick={() => notify("Terms & Conditions", "PhonePe terms are available in your PhonePe merchant account.")}>Terms &amp; Conditions.</button>
            </label>
            {message && <p className="bank-phonepe-message" role="status">{message}</p>}
            <button className="bank-phonepe-otp" type="submit">Send OTP</button>
          </form>
          <div className="bank-phonepe-example">
            <div className="bank-phonepe-device">
              <span>ABC <i>•••</i></span>
              <strong>MY QR</strong>
              <QrCode size={76} />
              <small>Download / Share</small>
            </div>
            <span>PhonePe Business App Screen</span>
          </div>
        </div>
      </div>
      <footer className="bank-phonepe-footer">
        <CircleCheck size={18} /> You will receive a confirmation within the next 3-5 days after your details are verified by PhonePe.
      </footer>
    </section>
  );
}

function CardMachineDialog({ onClose }) {
  const { confirm, dialog } = useConfirmDialog();
  const [provider, setProvider] = useState("PineLabs");
  const [machine, setMachine] = useState("Android Smart POS");
  const [form, setForm] = useState({ name: "", storeId: "", merchantId: "", securityToken: "", clientId: "" });
  const [error, setError] = useState("");
  const requestClose = async () => {
    if (await confirm({
      title: "Close Card Machine Setup?",
      message: "Your unsaved card machine details will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) onClose();
  };

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const save = () => {
    if (!form.name.trim()) {
      setError("Enter a machine display name to continue.");
      return;
    }
    try {
      const { securityToken, ...nonSecretForm } = form;
      storeIntegration({ type: "card-machine", provider, machine, ...nonSecretForm, hasSecurityToken: Boolean(securityToken) });
      notify("Card machine draft saved", "The setup draft is on this device. Credentials were not sent to a payment provider.");
      onClose();
    } catch {
      setError("Card machine details could not be saved in this browser.");
    }
  };

  return (
    <div className="bank-integration-backdrop" onMouseDown={(event) => event.target === event.currentTarget && requestClose()}>
      {dialog}
      <section className="bank-machine-dialog" role="dialog" aria-modal="true" aria-labelledby="bank-machine-title">
        <header>
          <h2 id="bank-machine-title">Add Card Machine</h2>
          <button type="button" aria-label="Close card machine dialog" onClick={requestClose}><X size={21} /></button>
        </header>
        <div className="bank-machine-content">
          <span className="bank-machine-label">Payment Provider</span>
          <div className="bank-machine-providers">
            {["PineLabs", "PhonePe", "Razorpay"].map((item) => (
              <button type="button" className={provider === item ? "selected" : ""} key={item} onClick={() => setProvider(item)}>
                <span className={`bank-provider-mark bank-provider-${item.toLowerCase()}`}>
                  {item === "PhonePe" ? <PhonePeLogo /> : item === "Razorpay" ? <RazorpayLogo /> : <CircleDollarSign size={20} />}
                </span>{item}
                {provider === item && <Check size={14} />}
              </button>
            ))}
          </div>
          <button type="button" className={`bank-machine-model ${machine ? "selected" : ""}`} onClick={() => setMachine((current) => current ? "" : "Android Smart POS")}>
            <Smartphone size={45} />
            <span>Android<br />Smart POS</span>
            {machine && <CircleCheck size={18} />}
          </button>
          <p className="bank-machine-note">Currently POS payments are accepted only in Vyapar POS.</p>
          <div className="bank-machine-fields">
            <label className="bank-machine-name">
              <span>Machine Display Name <b>*</b> <Info size={14} /></span>
              <input value={form.name} onChange={(event) => update("name", event.target.value)} />
            </label>
            <label><span>Store ID <b>*</b></span><input value={form.storeId} onChange={(event) => update("storeId", event.target.value)} placeholder="Enter Store ID ..." /></label>
            <label><span>Merchant ID <b>*</b></span><input value={form.merchantId} onChange={(event) => update("merchantId", event.target.value)} placeholder="Enter Merchant ID ..." /></label>
            <label><span>Security Token <b>*</b></span><input value={form.securityToken} onChange={(event) => update("securityToken", event.target.value)} placeholder="Enter Security token ..." /></label>
            <label><span>Client ID/POS ID <b>*</b></span><input value={form.clientId} onChange={(event) => update("clientId", event.target.value)} placeholder="Enter Client ID/POS ID ..." /></label>
          </div>
          {error && <p className="bank-integration-error" role="alert">{error}</p>}
        </div>
        <footer>
          <button type="button" onClick={() => notify("Setup video", "Setup videos are not available in this demo.")}>Watch a Setup Video</button>
          <button type="button" onClick={() => notify("Certified POS machine", "POS ordering is not available in this demo.")}>Get Vyapar Certified POS Machine</button>
          <button type="button" className="bank-integration-save" onClick={save}>Save</button>
        </footer>
      </section>
    </div>
  );
}

function GatewayDialog({ onClose }) {
  const { confirm, dialog } = useConfirmDialog();
  const [displayName, setDisplayName] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState("");
  const requestClose = async () => {
    if (await confirm({
      title: "Close Gateway Setup?",
      message: "Your unsaved gateway details will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) onClose();
  };

  const save = () => {
    if (!displayName.trim()) {
      setError("Enter a display name to save this gateway setup.");
      return;
    }
    try {
      storeIntegration({ type: "payment-gateway", provider: "Razorpay", displayName: displayName.trim(), website: website.trim() });
      notify("Gateway setup saved", "The Razorpay setup draft was saved on this device. No account was connected.");
      onClose();
    } catch {
      setError("Gateway setup could not be saved in this browser.");
    }
  };

  return (
    <div className="bank-integration-backdrop" onMouseDown={(event) => event.target === event.currentTarget && requestClose()}>
      {dialog}
      <section className="bank-gateway-dialog" role="dialog" aria-modal="true" aria-labelledby="bank-gateway-title">
        <header>
          <div className="bank-gateway-mark">R</div>
          <div><h2 id="bank-gateway-title">Payment Gateway (Razorpay)</h2><p>Collect payments online &amp; via links</p></div>
          <button type="button" aria-label="Close payment gateway dialog" onClick={requestClose}><X size={20} /></button>
        </header>
        <p className="bank-gateway-notice"><Info size={17} /> This saves a local setup draft only. A secure Razorpay connection requires provider credentials and backend integration.</p>
        <label><span>Gateway Display Name <b>*</b></span><input value={displayName} onChange={(event) => { setDisplayName(event.target.value); setError(""); }} placeholder="e.g. Online Payments" /></label>
        <label><span>Business Website</span><input value={website} onChange={(event) => setWebsite(event.target.value)} placeholder="https://" /></label>
        {error && <p className="bank-integration-error" role="alert">{error}</p>}
        <footer><button type="button" onClick={requestClose}>Cancel</button><button type="button" className="bank-integration-save" onClick={save}>Save Setup</button></footer>
      </section>
    </div>
  );
}

