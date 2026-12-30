import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import SystemCalculatorButton from "@/shared/components/SystemCalculatorButton";
import { shareViaDevice, shareViaEmail, shareViaWhatsApp } from "@/shared/utils/sharing";
import { createFinanceRecord, listFinanceRecords } from "@/features/finance/financeApi";
import { listParties } from "@/features/parties/partiesApi";
import { LoadingIndicator } from "@/shared/components/LoadingIndicator";
import { notify } from "@/shared/notifications/toastQueue";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";
import {
  getActiveBusinessId,
  getBusinessDefaultVersion,
  saveActiveBusinessOverride,
} from "@/features/businesses/businessStorage";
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

const periodOptions = [
  "Today",
  "All Payment-In",
  "This Month",
  "Last Month",
  "This Quarter",
  "This Year",
  "This Financial Year",
  "Custom",
];

function getLocalDateValue(date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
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

export default function PaymentInPage() {
  const [stored, setStored] = useState({ payments: [], error: "" });
  const [period, setPeriod] = useState("This Month");
  const [firm, setFirm] = useState("All Firms");
  const [customStart, setCustomStart] = useState(getLocalDateValue(getPeriodRange("This Month").start));
  const [customEnd, setCustomEnd] = useState(getLocalDateValue(getPeriodRange("This Month").end));
  const [periodOpen, setPeriodOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const allPaymentsLabel = "All Payment-In";
  useEffect(() => {
    const controller = new AbortController();
    listFinanceRecords("payment-in", { limit: 200 }, controller.signal)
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
    const formatDate = (date) => getLocalDateValue(date).split("-").reverse().join("/");
    return `${formatDate(start)} To ${formatDate(end)}`;
  };

  return (
    <section className="sales-list-page">
      <header className="sales-list-heading">
        <div className="sales-title-wrap">
          <h1>Payment-In</h1>
          <ChevronDown size={18} aria-hidden="true" />
        </div>
        <button type="button" className="sales-add-button" onClick={() => setFormOpen(true)}>
          <Plus size={16} /> Add Payment-In
        </button>
        <button type="button" className="sales-settings-button" aria-label="Payment-In settings">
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
            <div className="sales-period-menu" role="listbox" aria-label="Payment date range">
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

      <section className="sales-summary-panel" aria-label="Payment totals">
        <div className="sales-total-card payment-total-card">
          <div className="sales-total-heading">
            <span>Total Amount</span>
            <span className="sales-change">0% ↗<small>vs last month</small></span>
          </div>
          <strong>{formatAmount(totalAmount)}</strong>
          <p>Received: <b>{formatAmount(totalAmount)}</b></p>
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
              <Plus size={16} /> Add Payment-In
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
        <PaymentForm
          onClose={() => setFormOpen(false)}
          onSaved={(payment) => {
            setStored((current) => ({
              ...current,
              payments: [{ ...payment, party: payment.partyName || "", date: String(payment.date || "").slice(0, 10) }, ...current.payments],
            }));
            setFormOpen(false);
          }}
          nextNumber={stored.payments.reduce(
            (largest, payment) => Math.max(largest, Number(payment.number) || 0),
            0,
          ) + 1}
        />
      )}
    </section>
  );
}

function PaymentForm({ onClose, onSaved, nextNumber }) {
  const { confirm, dialog } = useConfirmDialog();
  const businesses = useSelector((state) => state.businesses || []);
  const activeBusinessId = getActiveBusinessId();
  const activeBusiness = businesses.find((entry) => entry.id === activeBusinessId) || businesses[0];
  const [party, setParty] = useState("");
  const [partyId, setPartyId] = useState("");
  const [parties, setParties] = useState([]);
  const [paymentType, setPaymentType] = useState("Cash");
  const [paymentTypes, setPaymentTypes] = useState(["Cash", "Bank Transfer", "UPI"]);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [bankAccountId, setBankAccountId] = useState("");
  const [newPaymentType, setNewPaymentType] = useState("");
  const [addTypeOpen, setAddTypeOpen] = useState(false);
  const [receiptDate, setReceiptDate] = useState(getLocalDateValue(new Date()));
  const [description, setDescription] = useState("");
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const requestClose = async () => {
    if (saving) return;
    if (await confirm({
      title: "Close Payment-In?",
      message: "Your unsaved payment details will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) onClose();
  };
  const receiptNumber = nextNumber;
  const shareTitle = `Payment-In Receipt #${receiptNumber}`;
  const shareMessage = `${shareTitle}\nCompany: ${activeBusiness?.name || "Not selected"}\nParty: ${party.trim() || "Not selected"}\nDate: ${receiptDate}\nAmount: ${formatAmount(amount)}`;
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
        setParties(partyResult.data);
        setBankAccounts(bankResult.data);
      })
      .catch((loadError) => {
        if (loadError.name !== "AbortError") setError(loadError.message);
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

  const savePayment = async () => {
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
      const payment = await createFinanceRecord("payment-in", {
        partyId,
        partyName: party.trim(),
        date: receiptDate,
        paymentType,
        bankAccountId: paymentType === "Cash" ? undefined : bankAccountId,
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
    <div
      className="payment-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      {dialog}
      <section className="payment-modal" role="dialog" aria-modal="true" aria-labelledby="payment-modal-title">
        <header className="payment-modal-heading">
          <h2 id="payment-modal-title">Payment-In</h2>
          <label className="payment-company-picker">
            <span>Company</span>
            <select
              value={activeBusinessId || ""}
              onChange={(event) => {
                const businessId = event.target.value;
                if (!businessId || businessId === activeBusinessId) return;
                try {
                  saveActiveBusinessOverride(businessId, getBusinessDefaultVersion(businesses));
                  window.location.reload();
                } catch (switchError) {
                  setError(switchError.message);
                }
              }}
            >
              {businesses.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
            </select>
          </label>
          <div className="payment-modal-tools">
            <SystemCalculatorButton label="Open calculator" />
            <button type="button" aria-label="Payment settings" title="Payment settings"><Settings size={19} /></button>
            <button type="button" aria-label="Close payment" title="Close payment" onClick={requestClose} disabled={saving}><X size={20} /></button>
          </div>
        </header>

        <div className="payment-modal-body">
          <label className="payment-party-field">
            <span>Party <b>*</b></span>
            <input
              value={party}
              onChange={(event) => {
                const value = event.target.value;
                setParty(value);
                setPartyId(parties.find((savedParty) => savedParty.name === value)?.id || "");
              }}
              aria-label="Party"
              autoFocus
              list="payment-in-parties"
            />
            <datalist id="payment-in-parties">
              {parties.map((savedParty) => <option key={savedParty.id} value={savedParty.name} />)}
            </datalist>
            <ChevronDown size={17} aria-hidden="true" />
          </label>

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
            <label htmlFor="payment-type-select">Payment Type</label>
            <select
              id="payment-type-select"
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
            <span>Received</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              aria-label="Received amount"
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
  );
}
