import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardList,
  FileText,
  Image,
  Plus,
  Settings,
  X,
} from "lucide-react";
import SystemCalculatorButton from "@/shared/components/SystemCalculatorButton";
import { PartyModal } from "@/features/parties/PartiesPage";
import { createParty, listParties } from "@/features/parties/partiesApi";
import { createFinanceRecord, listFinanceRecords } from "@/features/finance/financeApi";
import { notify } from "@/shared/notifications/toastQueue";
import { shareViaDevice, shareViaEmail, shareViaWhatsApp } from "@/shared/utils/sharing";
import { LoadingIndicator } from "@/shared/components/LoadingIndicator";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";

const periodOptions = [
  "Today",
  "All Payment-Out",
  "This Month",
  "Last Month",
  "This Quarter",
  "This Year",
  "This Financial Year",
  "Custom",
];

function localDateValue(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

function parseLocalDate(value) {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function getPeriodRange(period, now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();
  if (period === "Today") {
    const today = new Date(year, month, now.getDate());
    return { start: today, end: today };
  }
  if (period === "Last Month") {
    return { start: new Date(year, month - 1, 1), end: new Date(year, month, 0) };
  }
  if (period === "This Quarter") {
    const quarterStart = Math.floor(month / 3) * 3;
    return {
      start: new Date(year, quarterStart, 1),
      end: new Date(year, quarterStart + 3, 0),
    };
  }
  if (period === "This Year") {
    return { start: new Date(year, 0, 1), end: new Date(year, 11, 31) };
  }
  if (period === "This Financial Year") {
    const financialYear = month >= 3 ? year : year - 1;
    return {
      start: new Date(financialYear, 3, 1),
      end: new Date(financialYear + 1, 2, 31),
    };
  }
  return { start: new Date(year, month, 1), end: new Date(year, month + 1, 0) };
}

function formatAmount(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

export default function PaymentOutPage() {
  const [stored, setStored] = useState({ payments: [], error: "" });
  const [period, setPeriod] = useState("This Month");
  const [firm, setFirm] = useState("All Firms");
  const [customStart, setCustomStart] = useState(localDateValue(getPeriodRange("This Month").start));
  const [customEnd, setCustomEnd] = useState(localDateValue(getPeriodRange("This Month").end));
  const [periodOpen, setPeriodOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const allPaymentsLabel = "All Payment-Out";
  useEffect(() => {
    const controller = new AbortController();
    listFinanceRecords("payment-out", { limit: 200 }, controller.signal)
      .then((result) => setStored({
        payments: result.data.map((payment) => ({
          ...payment,
          party: payment.partyName || "",
          date: String(payment.date || "").slice(0, 10),
        })),
        error: "",
      }))
      .catch((error) => {
        if (error.name !== "AbortError") setStored((previous) => ({ ...previous, error: error.message }));
      });
    return () => controller.abort();
  }, []);

  const firms = useMemo(
    () => ["All Firms", ...new Set(stored.payments.map((payment) => payment.firm).filter(Boolean))],
    [stored.payments],
  );
  const filteredPayments = useMemo(() => {
    let start;
    let end;
    if (period === "Custom") {
      start = parseLocalDate(customStart);
      end = parseLocalDate(customEnd);
    } else if (period !== allPaymentsLabel) {
      ({ start, end } = getPeriodRange(period));
    }

    return stored.payments.filter((payment) => {
      const date = parseLocalDate(payment.date);
      return (
        (firm === "All Firms" || payment.firm === firm) &&
        (!start || (date && date >= start)) &&
        (!end || (date && date <= end))
      );
    });
  }, [allPaymentsLabel, customEnd, customStart, firm, period, stored.payments]);
  const totalAmount = filteredPayments.reduce((total, payment) => total + (Number(payment.amount) || 0), 0);

  const formatRange = (selectedPeriod) => {
    if (selectedPeriod === allPaymentsLabel) return "All dates";
    const { start, end } = getPeriodRange(selectedPeriod);
    const formatDate = (date) => localDateValue(date).split("-").reverse().join("/");
    return `${formatDate(start)} To ${formatDate(end)}`;
  };

  const savePayment = (payment) => {
    setStored((current) => ({
      ...current,
      payments: [{ ...payment, party: payment.partyName || "", date: String(payment.date || "").slice(0, 10) }, ...current.payments],
      error: "",
    }));
    setFormOpen(false);
    notify("Payment-Out saved", `Payment #${payment.number} was saved successfully.`);
  };

  return (
    <section className="sales-list-page payment-out-page">
      <header className="sales-list-heading">
        <div className="sales-title-wrap">
          <h1>Payment-Out</h1>
          <ChevronDown size={18} aria-hidden="true" />
        </div>
        <button type="button" className="sales-add-button" onClick={() => setFormOpen(true)}>
          <Plus size={16} /> Add Payment-Out
        </button>
        <button type="button" className="sales-settings-button" aria-label="Payment-Out settings">
          <Settings size={19} />
        </button>
      </header>

      <div className="sales-filter-bar">
        <span className="sales-filter-label">Filter by:</span>
        <div className="sales-period-wrap">
          <button
            type="button"
            className="sales-filter-pill"
            aria-haspopup="listbox"
            aria-expanded={periodOpen}
            onClick={() => setPeriodOpen((open) => !open)}
          >
            {period} <ChevronDown size={15} />
          </button>
          {periodOpen && (
            <div className="sales-period-menu" role="listbox" aria-label="Payment-Out date range">
              {periodOptions.map((option) => (
                <button
                  type="button"
                  key={option}
                  role="option"
                  aria-selected={period === option}
                  className={period === option ? "selected" : ""}
                  onClick={() => {
                    setPeriod(option);
                    setPeriodOpen(false);
                  }}
                >
                  {option}
                  {period === option && <Check size={15} />}
                </button>
              ))}
            </div>
          )}
        </div>
        {period === "Custom" ? (
          <div className="sales-date-range sales-custom-range">
            <CalendarDays size={15} />
            <input
              aria-label="Start date"
              type="date"
              value={customStart}
              onChange={(event) => setCustomStart(event.target.value)}
            />
            <span>to</span>
            <input
              aria-label="End date"
              type="date"
              value={customEnd}
              onChange={(event) => setCustomEnd(event.target.value)}
            />
          </div>
        ) : (
          <div className="sales-date-range">
            <CalendarDays size={15} />
            <span>{formatRange(period)}</span>
          </div>
        )}
        <label className="sales-firm-filter">
          <span className="visually-hidden">Filter by firm</span>
          <select value={firm} onChange={(event) => setFirm(event.target.value)}>
            {firms.map((name) => <option key={name}>{name}</option>)}
          </select>
          <ChevronDown size={15} aria-hidden="true" />
        </label>
      </div>

      <section className="sales-summary-panel" aria-label="Payment-Out totals">
        <div className="sales-total-card payment-total-card">
          <div className="sales-total-heading">
            <span>Total Amount</span>
            <span className="sales-change">0% ↗<small>vs last month</small></span>
          </div>
          <strong>{formatAmount(totalAmount)}</strong>
          <p>Paid: <b>{formatAmount(totalAmount)}</b></p>
        </div>
      </section>

      <section className="sales-transactions-panel">
        {stored.error && <p className="sales-storage-error" role="alert">{stored.error}</p>}
        {filteredPayments.length === 0 ? (
          <div className="sales-empty-state">
            <span className="sales-empty-illustration" aria-hidden="true">
              <ClipboardList size={58} strokeWidth={1.5} />
            </span>
            <h2>No Transactions to show</h2>
            <p>You haven&apos;t added any transactions yet.</p>
            <button type="button" className="sales-add-button" onClick={() => setFormOpen(true)}>
              <Plus size={16} /> Add Payment-Out
            </button>
          </div>
        ) : (
          <div className="payment-in-list">
            {filteredPayments.map((payment) => (
              <article className="payment-in-row" key={payment.id}>
                <div>
                  <strong>Receipt #{payment.number}</strong>
                  <span>{payment.party} · {payment.date} · {payment.paymentType}</span>
                </div>
                <strong>{formatAmount(payment.amount)}</strong>
              </article>
            ))}
          </div>
        )}
      </section>

      {formOpen && (
        <PaymentOutForm
          onClose={() => setFormOpen(false)}
          onSaved={savePayment}
          nextNumber={stored.payments.reduce(
            (largest, payment) => Math.max(largest, Number(payment.number) || 0),
            0,
          ) + 1}
        />
      )}
    </section>
  );
}

function PaymentOutForm({ onClose, onSaved, nextNumber }) {
  const { confirm, dialog } = useConfirmDialog();
  const [party, setParty] = useState("");
  const [partyId, setPartyId] = useState("");
  const [partyOpen, setPartyOpen] = useState(false);
  const [partyModalOpen, setPartyModalOpen] = useState(false);
  const [partyState, setPartyState] = useState({ parties: [], error: "" });
  const [bankAccounts, setBankAccounts] = useState([]);
  const [bankAccountId, setBankAccountId] = useState("");
  const [partyModalError, setPartyModalError] = useState("");
  const [paymentType, setPaymentType] = useState("Cash");
  const [paymentTypes, setPaymentTypes] = useState(["Cash", "Cheque", "Bank Transfer", "UPI"]);
  const [newPaymentType, setNewPaymentType] = useState("");
  const [addTypeOpen, setAddTypeOpen] = useState(false);
  const [receiptDate, setReceiptDate] = useState(localDateValue());
  const [description, setDescription] = useState("");
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const requestClose = async () => {
    if (saving) return;
    if (await confirm({
      title: "Close Payment-Out?",
      message: "Your unsaved payment details will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) onClose();
  };
  const receiptNumber = nextNumber;
  const shareTitle = `Payment-Out Receipt #${receiptNumber}`;
  const shareMessage = `${shareTitle}\nParty: ${party.trim() || "Not selected"}\nDate: ${receiptDate}\nAmount: ${formatAmount(amount)}`;
  const shareReceipt = async () => {
    setShareOpen(false);
    try {
      await shareViaDevice(shareTitle, shareMessage);
    } catch (error) {
      if (error.name !== "AbortError") notify("Could not share payment", error.message);
    }
  };
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      listParties({}, controller.signal),
      listFinanceRecords("bank-accounts", { limit: 200 }, controller.signal),
    ])
      .then(([partyResult, bankResult]) => {
        setPartyState({ parties: partyResult.data, error: "" });
        setBankAccounts(bankResult.data);
      })
      .catch((loadError) => {
        if (loadError.name !== "AbortError") setPartyState((previous) => ({ ...previous, error: loadError.message }));
      });
    return () => controller.abort();
  }, []);

  const addPaymentType = () => {
    const value = newPaymentType.trim();
    if (!value) return;
    if (!paymentTypes.some((type) => type.toLowerCase() === value.toLowerCase())) {
      setPaymentTypes((current) => [...current, value]);
    }
    setPaymentType(value);
    setNewPaymentType("");
    setAddTypeOpen(false);
  };

  const addBankAccount = async (newParty, keepOpen) => {
    try {
      const payload = {
        ...newParty,
        additionalFields: newParty.additionalFields
          .filter((field) => field.enabled && field.name.trim())
          .map(({ name }) => ({ name: name.trim(), value: "" })),
      };
      const savedParty = await createParty(payload);
      setPartyState((previous) => ({ ...previous, parties: [...previous.parties, savedParty], error: "" }));
      setPartyModalError("");
      setParty(savedParty.name);
      setPartyId(savedParty.id);
      if (!keepOpen) setPartyModalOpen(false);
      return true;
    } catch (saveError) {
      setPartyModalError(saveError.message);
      return false;
    }
  };

  const savePayment = async () => {
    if (partyState.error) {
      setError(partyState.error);
      return;
    }
    if (!partyId) {
      setError("Select a party from the list before saving the payment.");
      return;
    }
    if (!(Number(amount) > 0)) {
      setError("Enter an amount greater than zero.");
      return;
    }
    if (paymentType !== "Cash" && !bankAccountId) {
      setError("Select a bank account for this payment type.");
      return;
    }

    setSaving(true);
    try {
      const payment = await createFinanceRecord("payment-out", {
        partyId,
        partyName: party.trim(),
        date: receiptDate,
        paymentType,
        bankAccountId: bankAccountId || undefined,
        description: description.trim(),
        amount: Number(amount),
      });
      onSaved(payment);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div
        className="payment-modal-backdrop"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) requestClose();
        }}
      >
        {dialog}
        <section className="payment-modal" role="dialog" aria-modal="true" aria-labelledby="payment-out-modal-title">
          <header className="payment-modal-heading">
            <h2 id="payment-out-modal-title">Payment-Out</h2>
            <div className="payment-modal-tools">
              <SystemCalculatorButton label="Open calculator" />
              <button type="button" aria-label="Payment settings" title="Payment settings"><Settings size={19} /></button>
              <button type="button" aria-label="Close payment" title="Close payment" onClick={requestClose} disabled={saving}><X size={20} /></button>
            </div>
          </header>

          <div className="payment-modal-body">
            <div className="payment-out-party-picker">
              <label className="payment-party-field">
                <span>Party <b>*</b></span>
                <input
                  value={party}
                  onClick={() => setPartyOpen((open) => !open)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === "ArrowDown") {
                      event.preventDefault();
                      setPartyOpen(true);
                    }
                    if (event.key === "Escape") setPartyOpen(false);
                  }}
                  placeholder="Search by Name/Phone"
                  aria-label="Party"
                  aria-expanded={partyOpen}
                  aria-haspopup="listbox"
                  readOnly
                  autoFocus
                />
                <ChevronDown size={17} aria-hidden="true" />
              </label>
              {partyOpen && (
                <div className="payment-out-party-menu" role="listbox" aria-label="Select party">
                  <button
                    type="button"
                    role="option"
                    aria-label="Add party"
                    onClick={() => {
                      setPartyOpen(false);
                      setPartyModalError(partyState.error);
                      setPartyModalOpen(true);
                    }}
                  >
                    <Plus size={15} /> Add Party
                  </button>
                  {partyState.parties.map((savedParty) => (
                    <button
                      type="button"
                      role="option"
                      aria-selected={partyId === savedParty.id}
                      key={savedParty.id}
                      onClick={() => {
                        setParty(savedParty.name);
                        setPartyId(savedParty.id);
                        setPartyOpen(false);
                      }}
                    >
                      {savedParty.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="payment-receipt-fields">
              <label>
                <span>Receipt No</span>
                <input value={receiptNumber} aria-label="Receipt number" readOnly />
              </label>
              <label>
                <span>Date</span>
                <input
                  type="date"
                  value={receiptDate}
                  onChange={(event) => setReceiptDate(event.target.value)}
                  aria-label="Payment date"
                />
                <CalendarDays size={15} aria-hidden="true" />
              </label>
            </div>

            <div className="payment-type-field">
              <label htmlFor="payment-out-type-select">Payment Type</label>
              <select
                id="payment-out-type-select"
                value={paymentType}
                onChange={(event) => setPaymentType(event.target.value)}
              >
                {paymentTypes.map((type) => <option key={type}>{type}</option>)}
              </select>
              <button type="button" className="payment-add-type" onClick={() => setAddTypeOpen((open) => !open)}>
                <Plus size={15} /> Add Payment type
              </button>
              {addTypeOpen && (
                <div className="payment-new-type">
                  <input
                    value={newPaymentType}
                    onChange={(event) => setNewPaymentType(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") addPaymentType();
                    }}
                    aria-label="New payment type"
                    placeholder="Payment type"
                  />
                  <button type="button" onClick={addPaymentType}>Add</button>
                </div>
              )}
            </div>
            {paymentType !== "Cash" && (
              <label className="payment-type-field">
                <span>Bank account</span>
                <select value={bankAccountId} onChange={(event) => setBankAccountId(event.target.value)}>
                  <option value="">Select bank account</option>
                  {bankAccounts.map((account) => (
                    <option key={account.id} value={account.id}>{account.name}</option>
                  ))}
                </select>
              </label>
            )}

            <div className="payment-form-extra">
              <button
                type="button"
                className="payment-description-button"
                onClick={() => setDescriptionOpen((open) => !open)}
              >
                <FileText size={16} /> ADD DESCRIPTION
              </button>
              {descriptionOpen && (
                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  aria-label="Payment description"
                  placeholder="Add a description"
                />
              )}
              <label className="payment-image-button" title="Add image">
                <Image size={20} />
                <input type="file" accept="image/*" aria-label="Add image" />
              </label>
            </div>

            <label className="payment-received-field">
              <span>Paid</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                aria-label="Paid amount"
              />
            </label>
          </div>

          {error && <p className="payment-form-error" role="alert">{error}</p>}
          <footer className="payment-modal-footer">
            <div />
            <div className="payment-modal-footer-actions">
              <div className="payment-share-wrap">
                <button type="button" className="payment-share-button" aria-expanded={shareOpen} onClick={() => setShareOpen((open) => !open)}>
                  Share <ChevronDown size={15} />
                </button>
                {shareOpen && (
                  <div className="payment-share-menu">
                    <button type="button" onClick={shareReceipt}>Share via device</button>
                    <button type="button" onClick={() => { shareViaWhatsApp(shareMessage); setShareOpen(false); }}>Share by WhatsApp</button>
                    <button type="button" onClick={() => { shareViaEmail(shareTitle, shareMessage); setShareOpen(false); }}>Share by email</button>
                  </div>
                )}
              </div>
              <button type="button" className="payment-save-button" onClick={savePayment} disabled={saving}>
                {saving && <LoadingIndicator label="Saving payment" />} {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </footer>
        </section>
      </div>
      {partyModalOpen && (
        <PartyModal
          onClose={() => setPartyModalOpen(false)}
          onSave={addBankAccount}
          error={partyModalError}
        />
      )}
    </>
  );
}
