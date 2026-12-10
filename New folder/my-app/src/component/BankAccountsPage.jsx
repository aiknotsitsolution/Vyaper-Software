import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  CircleCheck,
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
import { notify } from "./toastQueue";

const BANK_ACCOUNTS_KEY = "vyapar-bank-accounts";
const BANK_INTEGRATIONS_KEY = "vyapar-bank-integrations";

function localDateValue(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function readBankAccounts() {
  try {
    const stored = window.localStorage.getItem(BANK_ACCOUNTS_KEY);
    if (!stored) return { accounts: [], error: "" };
    const accounts = JSON.parse(stored);
    if (!Array.isArray(accounts)) throw new Error("Saved bank account data is invalid.");
    return { accounts, error: "" };
  } catch {
    return { accounts: [], error: "Bank accounts could not be loaded from this browser." };
  }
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

export default function BankAccountsPage() {
  const navigate = useNavigate();
  const [stored] = useState(readBankAccounts);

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
                <strong>{formatCurrency(account.openingBalance)}</strong>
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
  const navigate = useNavigate();
  const [form, setForm] = useState(emptyBankForm);
  const [showMoreFields, setShowMoreFields] = useState(false);
  const [error, setError] = useState("");
  const [phonePeOpen, setPhonePeOpen] = useState(false);
  const [cardMachineOpen, setCardMachineOpen] = useState(false);
  const [gatewayOpen, setGatewayOpen] = useState(false);

  const updateForm = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setError("");
  };

  const saveAccount = (event) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Enter an account display name to continue.");
      return;
    }

    const saved = readBankAccounts();
    if (saved.error) {
      setError(saved.error);
      return;
    }

    const account = { ...form, name: form.name.trim(), id: `${Date.now()}` };
    try {
      window.localStorage.setItem(BANK_ACCOUNTS_KEY, JSON.stringify([account, ...saved.accounts]));
      notify("Bank account saved", `${account.name} was added to your bank accounts.`);
      navigate("/bank-accounts");
    } catch {
      setError("Bank account could not be saved in this browser.");
    }
  };

  if (phonePeOpen) {
    return <PhonePeSetup onBack={() => setPhonePeOpen(false)} />;
  }

  return (
    <section className="bank-account-form-page">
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
                <input value={form.bankName} onChange={(event) => updateForm("bankName", event.target.value)} placeholder="Enter Bank Name" />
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
            <span className="bank-account-qr-art"><QrCode size={45} /><small>PhonePe</small></span>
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
            <span className="bank-account-gateway-art">R</span>
          </button>
        </div>
        <footer className="bank-account-form-footer">
          <button type="button" onClick={() => navigate("/bank-accounts")}>Cancel</button>
          <button type="submit" className="bank-account-save-button">Save Details</button>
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
              <small>Download　 Share</small>
            </div>
            <span>PhonePe Business App Screen</span>
          </div>
        </div>
      </div>
      <footer className="bank-phonepe-footer">
        <CircleCheck size={18} /> You’ll receive a confirmation within the next 3–5 days after your details are verified by PhonePe.
      </footer>
    </section>
  );
}

function CardMachineDialog({ onClose }) {
  const [provider, setProvider] = useState("PineLabs");
  const [machine, setMachine] = useState("Android Smart POS");
  const [form, setForm] = useState({ name: "", storeId: "", merchantId: "", securityToken: "", clientId: "" });
  const [error, setError] = useState("");

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const save = () => {
    if (!form.name.trim()) {
      setError("Enter a machine display name to continue.");
      return;
    }
    try {
      storeIntegration({ type: "card-machine", provider, machine, ...form });
      notify("Card machine saved", `${form.name} was saved on this device.`);
      onClose();
    } catch {
      setError("Card machine details could not be saved in this browser.");
    }
  };

  return (
    <div className="bank-integration-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="bank-machine-dialog" role="dialog" aria-modal="true" aria-labelledby="bank-machine-title">
        <header>
          <h2 id="bank-machine-title">Add Card Machine</h2>
          <button type="button" aria-label="Close card machine dialog" onClick={onClose}><X size={21} /></button>
        </header>
        <div className="bank-machine-content">
          <span className="bank-machine-label">Payment Provider</span>
          <div className="bank-machine-providers">
            {["PineLabs", "PhonePe", "Razorpay"].map((item) => (
              <button type="button" className={provider === item ? "selected" : ""} key={item} onClick={() => setProvider(item)}>
                <span className={`bank-provider-mark bank-provider-${item.toLowerCase()}`}>{item === "PineLabs" ? "P" : item === "PhonePe" ? "पे" : "R"}</span>{item}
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
  const [displayName, setDisplayName] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState("");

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
    <div className="bank-integration-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="bank-gateway-dialog" role="dialog" aria-modal="true" aria-labelledby="bank-gateway-title">
        <header>
          <div className="bank-gateway-mark">R</div>
          <div><h2 id="bank-gateway-title">Payment Gateway (Razorpay)</h2><p>Collect payments online &amp; via links</p></div>
          <button type="button" aria-label="Close payment gateway dialog" onClick={onClose}><X size={20} /></button>
        </header>
        <p className="bank-gateway-notice"><Info size={17} /> This saves a local setup draft only. A secure Razorpay connection requires provider credentials and backend integration.</p>
        <label><span>Gateway Display Name <b>*</b></span><input value={displayName} onChange={(event) => { setDisplayName(event.target.value); setError(""); }} placeholder="e.g. Online Payments" /></label>
        <label><span>Business Website</span><input value={website} onChange={(event) => setWebsite(event.target.value)} placeholder="https://" /></label>
        {error && <p className="bank-integration-error" role="alert">{error}</p>}
        <footer><button type="button" onClick={onClose}>Cancel</button><button type="button" className="bank-integration-save" onClick={save}>Save Setup</button></footer>
      </section>
    </div>
  );
}

