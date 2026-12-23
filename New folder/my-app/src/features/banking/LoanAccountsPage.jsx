import { useEffect, useState } from "react";
import { Calculator, LayoutDashboard, ListChecks, Plus, X } from "lucide-react";
import { notify } from "@/shared/notifications/toastQueue";
import { createFinanceRecord, listFinanceRecords } from "@/features/finance/financeApi";
import { LoadingIndicator } from "@/shared/components/LoadingIndicator";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";

function localDateValue(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function emptyLoanAccount() {
  return {
    accountName: "",
    lenderBank: "",
    accountNumber: "",
    description: "",
    currentBalance: "",
    balanceAsOf: localDateValue(),
    receivedIn: "Cash",
    interestRate: "",
    termDuration: "",
    processingFee: "",
    processingFeePaidFrom: "Cash",
  };
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function LoanBankIllustration() {
  return (
    <svg className="loan-bank-illustration" viewBox="0 0 360 280" aria-hidden="true">
      <g stroke="#fff1d2" strokeWidth="1.5">
        <path d="M180 144 180 24M144 145 115 33M216 145 245 33M110 160 49 67M250 160 311 67M92 187 26 145M268 187 334 145M111 220 34 245M249 220 326 245" />
      </g>
      <g fill="#f3c64e" stroke="#d7a82b" strokeWidth="4">
        <ellipse cx="93" cy="69" rx="19" ry="15" transform="rotate(-35 93 69)" />
        <ellipse cx="270" cy="68" rx="19" ry="15" transform="rotate(35 270 68)" />
        <ellipse cx="47" cy="207" rx="18" ry="14" transform="rotate(35 47 207)" />
        <ellipse cx="315" cy="168" rx="18" ry="14" transform="rotate(-28 315 168)" />
      </g>
      <g fill="#b88716" fontFamily="Arial, sans-serif" fontSize="18" fontWeight="700" textAnchor="middle">
        <text x="93" y="75">₹</text>
        <text x="270" y="74">₹</text>
        <text x="47" y="213">₹</text>
        <text x="315" y="174">₹</text>
      </g>
      <path d="m51 137 129-69 129 69v10H51z" fill="#ddd" stroke="#a9a9a9" strokeWidth="5" />
      <path d="m79 133 101-53 101 53z" fill="#f4f4f4" stroke="#aaa" strokeWidth="3" />
      <path d="m169 105 11-9 11 9-11 17z" fill="#f41945" />
      <path d="m180 96 11 9-11 4z" fill="#ffc739" />
      <path d="M65 149h230v137H65z" fill="#d7d7d7" stroke="#aaa" strokeWidth="5" />
      <path d="M76 157h208v120H76z" fill="#f3f3f3" />
      <g fill="#ddd" stroke="#aaa" strokeWidth="3">
        <path d="M81 157h36v120H81zM132 157h36v120h-36zM192 157h36v120h-36zM243 157h36v120h-36z" />
      </g>
      <g stroke="#fff" strokeWidth="3">
        <path d="M91 166v101M101 166v101M142 166v101M152 166v101M202 166v101M212 166v101M253 166v101M263 166v101" />
      </g>
      <path d="M164 213h32v64h-32z" fill="#303030" />
      <path d="M52 279h256v10H52z" fill="#c6c6c6" />
    </svg>
  );
}

function LoanFeature({ icon: Icon, title, description }) {
  return (
    <article className="loan-account-feature">
      <span className="loan-account-feature-icon"><Icon size={20} /></span>
      <div>
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
    </article>
  );
}

function LoanAccountField({
  label,
  value,
  onChange,
  className = "",
  type = "text",
  min,
  step,
  required = false,
}) {
  return (
    <label className={`loan-account-field ${className}`.trim()}>
      <span className="visually-hidden">{label}</span>
      <input
        aria-label={label}
        type={type}
        min={min}
        step={step}
        required={required}
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

export default function LoanAccountsPage() {
  const { confirm, dialog } = useConfirmDialog();
  const [stored, setStored] = useState({ accounts: [], error: "" });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(emptyLoanAccount);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    listFinanceRecords("loans", { limit: 200 }, controller.signal)
      .then((result) => setStored({ accounts: result.data, error: "" }))
      .catch((loadError) => {
        if (loadError.name !== "AbortError") setStored((previous) => ({ ...previous, error: loadError.message }));
      });
    return () => controller.abort();
  }, []);

  const updateForm = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setError("");
  };

  const openDialog = () => {
    setForm(emptyLoanAccount());
    setError("");
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setError("");
  };
  const requestClose = async () => {
    if (saving) return;
    if (await confirm({
      title: "Close Loan Account Form?",
      message: "Your unsaved loan account details will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) closeDialog();
  };

  const saveAccount = async (event) => {
    event.preventDefault();
    const accountName = form.accountName.trim();
    const currentBalance = Number(form.currentBalance);

    if (!accountName) {
      setError("Enter an account name.");
      return;
    }
    if (form.currentBalance === "" || !Number.isFinite(currentBalance) || currentBalance < 0) {
      setError("Enter a valid current balance.");
      return;
    }

    setSaving(true);
    try {
      const account = await createFinanceRecord("loans", {
        accountName,
        lenderBank: form.lenderBank,
        accountNumber: form.accountNumber,
        description: form.description,
        loanAmount: currentBalance,
        currentBalance,
        balanceAsOf: form.balanceAsOf,
        receivedIn: form.receivedIn,
        interestRate: Number(form.interestRate) || 0,
        termMonths: Number(form.termDuration) || 0,
        processingFee: Number(form.processingFee) || 0,
      });
      setStored((current) => ({ accounts: [account, ...current.accounts], error: "" }));
      setDialogOpen(false);
      notify("Loan account saved", `${accountName} was added successfully.`);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="loan-accounts-page">
      {dialog}
      <div className="loan-accounts-panel">
        {stored.accounts.length === 0 ? (
          <div className="loan-accounts-empty">
            <header>
              <h1>Manage Your Loan Accounts</h1>
              <p>Add your loan accounts and check all loan transactions at one place</p>
            </header>
            <LoanBankIllustration />
            <div className="loan-account-features">
              <LoanFeature
                icon={LayoutDashboard}
                title="All Loans, One Dashboard"
                description="Easily track business loans kept separate from the daily transactions"
              />
              <LoanFeature
                icon={Calculator}
                title="Auto EMI Calculation with Every Entry"
                description="Add loan details and the system instantly breaks it down into EMIs"
              />
              <LoanFeature
                icon={ListChecks}
                title="Manual Flexibility"
                description="Add notes, interest details etc. Keeps it flexible for varied use cases"
              />
            </div>
            {stored.error && <p className="loan-account-error" role="alert">{stored.error}</p>}
            <button type="button" className="loan-account-add-button" onClick={openDialog}>
              <Plus size={16} /> Add Loan Account
            </button>
          </div>
        ) : (
          <div className="loan-account-list">
            <header>
              <div>
                <h1>Loan Accounts</h1>
                <p>Manage your loan accounts and review current balances.</p>
              </div>
              <button type="button" className="loan-account-add-button" onClick={openDialog}>
                <Plus size={16} /> Add Loan Account
              </button>
            </header>
            {stored.error && <p className="loan-account-error" role="alert">{stored.error}</p>}
            {stored.accounts.map((account) => (
              <article className="loan-account-row" key={account.id}>
                <span className="loan-account-row-icon"><Calculator size={20} /></span>
                <div>
                  <strong>{account.accountName}</strong>
                  <span>{[account.lenderBank, account.accountNumber].filter(Boolean).join(" · ") || "Loan account"}</span>
                </div>
                <strong>{formatCurrency(account.currentBalance)}</strong>
              </article>
            ))}
          </div>
        )}
      </div>

      {dialogOpen && (
        <div
          className="loan-account-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) requestClose();
          }}
        >
          <section className="loan-account-dialog" role="dialog" aria-modal="true" aria-labelledby="loan-account-title">
            <header>
              <h2 id="loan-account-title">Add Loan Account</h2>
              <button type="button" aria-label="Close Add Loan Account dialog" onClick={requestClose} disabled={saving}>
                <X size={20} />
              </button>
            </header>
            <form onSubmit={saveAccount}>
              <div className="loan-account-fields">
                <LoanAccountField
                  label="Account Name *"
                  className="loan-account-name-field"
                  value={form.accountName}
                  onChange={(value) => updateForm("accountName", value)}
                  required
                />
                <LoanAccountField
                  label="Lender Bank"
                  className="loan-account-lender-field"
                  value={form.lenderBank}
                  onChange={(value) => updateForm("lenderBank", value)}
                />
                <LoanAccountField
                  label="Account Number"
                  className="loan-account-number-field"
                  value={form.accountNumber}
                  onChange={(value) => updateForm("accountNumber", value)}
                />
                <LoanAccountField
                  label="Description"
                  className="loan-account-description-field"
                  value={form.description}
                  onChange={(value) => updateForm("description", value)}
                />
                <LoanAccountField
                  label="Current Balance *"
                  className="loan-account-balance-field"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.currentBalance}
                  onChange={(value) => updateForm("currentBalance", value)}
                  required
                />
                <label className="loan-account-field loan-account-select-field loan-account-balance-date-field">
                  <span>Balance as of</span>
                  <input
                    aria-label="Balance as of"
                    type="date"
                    value={form.balanceAsOf}
                    onChange={(event) => updateForm("balanceAsOf", event.target.value)}
                  />
                </label>
                <label className="loan-account-field loan-account-select-field loan-account-received-field">
                  <span>Loan received in</span>
                  <select
                    aria-label="Loan received in"
                    value={form.receivedIn}
                    onChange={(event) => updateForm("receivedIn", event.target.value)}
                  >
                    <option>Cash</option>
                    <option>Bank</option>
                    <option>Other</option>
                  </select>
                </label>
                <LoanAccountField
                  label="Interest Rate (% per annum)"
                  className="loan-account-interest-field"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.interestRate}
                  onChange={(value) => updateForm("interestRate", value)}
                />
                <LoanAccountField
                  label="Term Duration (in Months)"
                  className="loan-account-term-field"
                  type="number"
                  min="0"
                  step="1"
                  value={form.termDuration}
                  onChange={(value) => updateForm("termDuration", value)}
                />
                <LoanAccountField
                  label="Processing Fee"
                  className="loan-account-fee-field"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.processingFee}
                  onChange={(value) => updateForm("processingFee", value)}
                />
                <label className="loan-account-field loan-account-select-field loan-account-fee-source-field">
                  <span>Processing Fee Paid from</span>
                  <select
                    aria-label="Processing Fee Paid from"
                    value={form.processingFeePaidFrom}
                    onChange={(event) => updateForm("processingFeePaidFrom", event.target.value)}
                  >
                    <option>Cash</option>
                    <option>Bank</option>
                    <option>Other</option>
                  </select>
                </label>
              </div>
              {error && <p className="loan-account-error" role="alert">{error}</p>}
              <footer>
                <button type="submit" disabled={saving}>
                  {saving && <LoadingIndicator label="Saving loan account" />} {saving ? "SAVING..." : "SAVE"}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
