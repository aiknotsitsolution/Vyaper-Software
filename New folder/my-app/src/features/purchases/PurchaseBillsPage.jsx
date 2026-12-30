import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  CalendarDays,
  ChevronDown,
  FileUp,
  Filter,
  MoreVertical,
  Plus,
  Printer,
  ReceiptText,
  Search,
  Settings,
  Share2,
  ShoppingCart,
  X,
} from "lucide-react";
import SystemCalculatorButton from "@/shared/components/SystemCalculatorButton";
import { notify } from "@/shared/notifications/toastQueue";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";
import { LoadingIndicator } from "@/shared/components/LoadingIndicator";
import { shareViaDevice, shareViaEmail, shareViaWhatsApp } from "@/shared/utils/sharing";
import { createFinanceRecord, listFinanceRecords } from "@/features/finance/financeApi";
import { createPurchaseDocument, deletePurchaseDocument, listPurchaseDocuments } from "./purchasesApi";
import { getActiveBusinessId } from "@/features/businesses/businessStorage";

function localDateValue(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

function formatDate(value) {
  if (!value) return "";
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function dateRangeForPeriod(period, customStart, customEnd) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  let start;
  let end;

  if (period === "Today") {
    start = new Date(year, month, now.getDate());
    end = start;
  } else if (period === "This Month") {
    start = new Date(year, month, 1);
    end = new Date(year, month + 1, 0);
  } else if (period === "Last Month") {
    start = new Date(year, month - 1, 1);
    end = new Date(year, month, 0);
  } else if (period === "This Quarter") {
    const firstMonth = Math.floor(month / 3) * 3;
    start = new Date(year, firstMonth, 1);
    end = new Date(year, firstMonth + 3, 0);
  } else if (period === "This Year") {
    start = new Date(year, 0, 1);
    end = new Date(year, 11, 31);
  } else if (period === "Financial Year") {
    const financialYearStart = month < 3 ? year - 1 : year;
    start = new Date(financialYearStart, 3, 1);
    end = new Date(financialYearStart + 1, 2, 31);
  } else if (period === "Custom") {
    return { start: customStart, end: customEnd };
  } else {
    return null;
  }
  return { start: localDateValue(start), end: localDateValue(end) };
}

function PaymentOutModal({ bill, onClose, onSave }) {
  const { confirm, dialog } = useConfirmDialog();
  const [paymentType, setPaymentType] = useState("Cash");
  const [paymentTypes, setPaymentTypes] = useState(["Cash", "Bank Transfer", "UPI"]);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [bankAccountId, setBankAccountId] = useState("");
  const [newPaymentType, setNewPaymentType] = useState("");
  const [addTypeOpen, setAddTypeOpen] = useState(false);
  const [amount, setAmount] = useState(String(bill.balance || ""));
  const [date, setDate] = useState(localDateValue());
  const [description, setDescription] = useState("");
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const receiptNumber = (bill.payments || []).reduce(
    (largest, payment) => Math.max(largest, Number(payment.number) || 0),
    0,
  ) + 1;
  const remainingBalance = Math.max(0, (Number(bill.balance) || 0) - (Number(amount) || 0));
  const shareTitle = `Payment-Out for Purchase Bill #${bill.number}`;
  const shareMessage = `${shareTitle}\nParty: ${bill.partyName || bill.party || "Not selected"}\nDate: ${date}\nAmount: ${formatCurrency(amount)}`;
  const sharePayment = async () => {
    setShareOpen(false);
    try {
      await shareViaDevice(shareTitle, shareMessage);
    } catch (error) {
      if (error.name !== "AbortError") notify("Could not share payment", error.message);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    listFinanceRecords("bank-accounts", { limit: 200 }, controller.signal)
      .then((result) => setBankAccounts(result.data))
      .catch((loadError) => {
        if (loadError.name !== "AbortError") setError(loadError.message);
      });
    return () => controller.abort();
  }, []);

  const requestClose = async () => {
    if (saving) return;
    if (await confirm({
      title: "Discard Payment?",
      message: "Your unsaved payment details will be lost.",
      confirmLabel: "Discard payment",
      destructive: true,
    })) onClose();
  };

  const addPaymentTypeOption = () => {
    const type = newPaymentType.trim();
    if (!type) return;
    if (!paymentTypes.some((existing) => existing.toLowerCase() === type.toLowerCase())) {
      setPaymentTypes((current) => [...current, type]);
    }
    setPaymentType(type);
    setNewPaymentType("");
    setAddTypeOpen(false);
  };

  const save = async () => {
    if (!(Number(amount) > 0)) {
      setError("Enter an amount greater than zero.");
      return;
    }
    if (Number(amount) > (Number(bill.balance) || 0)) {
      setError("Payment cannot exceed the balance due.");
      return;
    }
    if (paymentType !== "Cash" && !bankAccountId) {
      setError("Select a bank account for this payment type.");
      return;
    }
    setSaving(true);
    try {
      const saved = await onSave({
        amount: Number(amount),
        date,
        description: description.trim(),
        number: receiptNumber,
        paymentType,
        bankAccountId: paymentType === "Cash" ? undefined : bankAccountId,
      });
      if (saved === false) return;
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="purchase-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) requestClose();
    }}>
      {dialog}
      <section className="purchase-payment-modal" role="dialog" aria-modal="true" aria-labelledby="purchase-payment-title">
        <header className="purchase-payment-heading">
          <h2 id="purchase-payment-title">Payment-Out</h2>
          <div className="purchase-payment-tools">
            <SystemCalculatorButton label="Open calculator" />
            <button type="button" aria-label="Payment settings"><Settings size={19} /></button>
            <button type="button" onClick={requestClose} aria-label="Close payment" disabled={saving}><X size={20} /></button>
          </div>
          {paymentType !== "Cash" && (
            <label className="purchase-payment-type">
              <span>Bank account</span>
              <select value={bankAccountId} onChange={(event) => setBankAccountId(event.target.value)}>
                <option value="">Select bank account</option>
                {bankAccounts.map((account) => (
                  <option key={account.id} value={account.id}>{account.name}</option>
                ))}
              </select>
            </label>
          )}
        </header>

        <div className="purchase-payment-body">
          <label className="purchase-payment-party">
            <span>Party <b>*</b></span>
            <input value={bill.party} readOnly aria-label="Party" />
            <small>BAL: {formatCurrency(bill.balance)}</small>
          </label>

          <div className="purchase-payment-receipt-fields">
            <label>
              <span>Receipt No</span>
              <input value={receiptNumber} readOnly aria-label="Receipt number" />
            </label>
            <label>
              <span>Date</span>
              <input type="date" value={date} onChange={(event) => setDate(event.target.value)} aria-label="Payment date" />
              <CalendarDays size={15} />
            </label>
          </div>

          <div className="purchase-payment-type">
            <label htmlFor="purchase-payment-type">Payment Type</label>
            <select id="purchase-payment-type" value={paymentType} onChange={(event) => setPaymentType(event.target.value)}>
              {paymentTypes.map((type) => <option key={type}>{type}</option>)}
            </select>
            <button type="button" onClick={() => setAddTypeOpen((open) => !open)}>
              <Plus size={15} /> Add Payment type
            </button>
            {addTypeOpen && (
              <div className="purchase-new-payment-type">
                <input
                  value={newPaymentType}
                  onChange={(event) => setNewPaymentType(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") addPaymentTypeOption();
                  }}
                  aria-label="New payment type"
                  placeholder="Payment type"
                />
                <button type="button" onClick={addPaymentTypeOption}>Add</button>
              </div>
            )}
          </div>

          <div className="purchase-payment-extra">
            <button type="button" onClick={() => setDescriptionOpen((open) => !open)}>
              <FileUp size={15} /> ADD DESCRIPTION
            </button>
            {descriptionOpen && (
              <textarea value={description} onChange={(event) => setDescription(event.target.value)} aria-label="Payment description" />
            )}
            <label title="Add image">
              <input type="file" accept="image/*" aria-label="Add payment image" />
              <Plus size={20} />
            </label>
          </div>

          <label className="purchase-payment-paid">
            <span>Paid</span>
            <input type="number" min="0" max={bill.balance} step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} aria-label="Paid amount" />
          </label>
          <div className="purchase-payment-balance">
            <strong>Balance</strong>
            <strong>{formatCurrency(remainingBalance)}</strong>
          </div>
        </div>

        {error && <p className="purchase-payment-error" role="alert">{error}</p>}
        <footer className="purchase-payment-footer">
          <button type="button" className="purchase-link-payment" onClick={() => setError("There are no other payments to link to this bill.")}>
            LINK PAYMENT <span aria-hidden="true">ⓘ</span>
          </button>
          <div className="purchase-payment-footer-actions">
            <div className="purchase-payment-share-wrap">
              <button type="button" onClick={() => setShareOpen((open) => !open)} aria-expanded={shareOpen}>
                Share <ChevronDown size={15} />
              </button>
              {shareOpen && (
                <div className="purchase-payment-share-menu">
                  <button type="button" onClick={sharePayment}>Share via device</button>
                  <button type="button" onClick={() => { shareViaWhatsApp(shareMessage); setShareOpen(false); }}>Share by WhatsApp</button>
                  <button type="button" onClick={() => { shareViaEmail(shareTitle, shareMessage); setShareOpen(false); }}>Share by email</button>
                </div>
              )}
            </div>
            <button className="purchase-payment-save" type="button" onClick={save} disabled={saving}>
              {saving && <LoadingIndicator label="Saving payment" />} {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}

function PurchasePreview({ bill, business, onClose }) {
  const subtotal = (bill.items || []).reduce(
    (sum, item) => sum + (Number(item.qty) || 0) * (Number(item.price) || 0),
    0,
  );
  const tax = (bill.items || []).reduce((sum, item) => {
    const base = (Number(item.qty) || 0) * (Number(item.price) || 0);
    return sum + base * ((Number(item.tax) || 0) / 100);
  }, 0);

  return (
    <div className="purchase-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="purchase-preview-modal" role="dialog" aria-modal="true" aria-labelledby="purchase-preview-title">
        <header>
          <h2 id="purchase-preview-title">Preview</h2>
          <button type="button" onClick={onClose} aria-label="Close preview"><X size={19} /></button>
        </header>
        <div className="purchase-preview-scroll">
          <h3>Bill</h3>
          <article className="purchase-preview-paper">
            <div className="purchase-preview-company">
              <strong>{business?.name || "Your Business"}</strong>
              {business?.address && (
                <span>{[business.address.line1, business.address.line2, business.address.city, business.address.state, business.address.pincode].filter(Boolean).join(", ")}</span>
              )}
              {business?.phone && <span>Phone: {business.phone}</span>}
              {business?.email && <span>Email: {business.email}</span>}
            </div>
            <div className="purchase-preview-info">
              <div><strong>Bill From:</strong><span>{bill.party}</span><span>Contact No: {bill.phone || "—"}</span></div>
              <div><strong>Bill Details:</strong><span>Bill No.: {bill.number}</span><span>Date: {formatDate(bill.date)}</span><span>Place Of Supply: {bill.stateOfSupply || "—"}</span></div>
            </div>
            <table>
              <thead>
                <tr><th>#</th><th>Item name</th><th>HSN/SAC</th><th>Quantity</th><th>Unit</th><th>Price/Unit (₹)</th><th>GST (₹)</th><th>Amount (₹)</th></tr>
              </thead>
              <tbody>
                {(bill.items || []).map((item, index) => {
                  const base = (Number(item.qty) || 0) * (Number(item.price) || 0);
                  const itemTax = base * ((Number(item.tax) || 0) / 100);
                  return (
                    <tr key={`${item.item}-${index}`}>
                      <td>{index + 1}</td><td>{item.item}</td><td>{item.hsn || ""}</td>
                      <td>{item.qty}</td><td>{item.unit}</td><td>{formatCurrency(item.price)}</td>
                      <td>{formatCurrency(itemTax)} ({item.tax || 0}%)</td><td>{formatCurrency(base + itemTax)}</td>
                    </tr>
                  );
                })}
                <tr><th colSpan="3">Total</th><th>{(bill.items || []).reduce((sum, item) => sum + (Number(item.qty) || 0), 0)}</th><th colSpan="3">Total</th><th>{formatCurrency(bill.total)}</th></tr>
              </tbody>
            </table>
            <div className="purchase-preview-totals">
              <p><span>Sub Total</span><strong>{formatCurrency(subtotal)}</strong></p>
              <p><span>Total Tax</span><strong>{formatCurrency(tax)}</strong></p>
              <p><span>Total</span><strong>{formatCurrency(bill.total)}</strong></p>
              <p><span>Paid</span><strong>{formatCurrency(bill.paid)}</strong></p>
              <p><span>Balance</span><strong>{formatCurrency(bill.balance)}</strong></p>
            </div>
          </article>
        </div>
        <footer className="purchase-preview-actions">
          <button type="button" onClick={() => window.print()}>Open PDF</button>
          <button type="button" onClick={() => window.print()}>Print</button>
          <button type="button" onClick={() => window.print()}>Save PDF</button>
          <button type="button" onClick={() => { window.location.href = `mailto:?subject=Purchase%20Bill%20${bill.number}`; }}>Email PDF</button>
          <button type="button" className="purchase-preview-close" onClick={onClose}>Close</button>
        </footer>
      </section>
    </div>
  );
}

function PurchaseHistory({ bill, onClose }) {
  const history = bill.history?.length
    ? bill.history
    : [{ action: "Purchase bill created", date: bill.date }];
  return (
    <div className="purchase-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="purchase-history-modal" role="dialog" aria-modal="true" aria-labelledby="purchase-history-title">
        <header><h2 id="purchase-history-title">View History</h2><button type="button" onClick={onClose} aria-label="Close history"><X size={19} /></button></header>
        <p>Purchase Bill #{bill.number} · {bill.party}</p>
        <ul>{history.map((entry, index) => <li key={`${entry.action}-${index}`}><strong>{entry.action}</strong><span>{formatDate(entry.date)}</span></li>)}</ul>
        <button type="button" onClick={onClose}>Close</button>
      </section>
    </div>
  );
}

export default function PurchaseBillsPage() {
  const activeBusiness = useSelector((state) => {
    const activeId = getActiveBusinessId();
    return (state.businesses || []).find((entry) => entry.id === activeId)
      || (state.businesses || [])[0]
      || null;
  });
  const { confirm, dialog } = useConfirmDialog();
  const navigate = useNavigate();
  const [billState, setBillState] = useState({ bills: [], error: "" });
  const [loadingBills, setLoadingBills] = useState(true);
  const [period, setPeriod] = useState("This Month");
  const [customStart, setCustomStart] = useState(localDateValue(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [customEnd, setCustomEnd] = useState(localDateValue(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0)));
  const [firm, setFirm] = useState("ALL FIRMS");
  const [search, setSearch] = useState("");
  const [menuBillId, setMenuBillId] = useState("");
  const [paymentBill, setPaymentBill] = useState(null);
  const [previewBill, setPreviewBill] = useState(null);
  const [historyBill, setHistoryBill] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoadingBills(true);
    listPurchaseDocuments("purchase-bill", { limit: 200 }, controller.signal)
      .then((result) => setBillState({
        bills: result.data.map((bill) => ({
          ...bill,
          party: bill.partyName || "",
          paymentType: bill.paymentMode || "",
          date: String(bill.date || "").slice(0, 10),
        })),
        error: "",
      }))
      .catch((error) => {
        if (error.name !== "AbortError") setBillState((previous) => ({ ...previous, error: error.message }));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingBills(false);
      });
    return () => controller.abort();
  }, []);

  const firms = useMemo(
    () => [...new Set(["ALL FIRMS", ...billState.bills.map((bill) => bill.firm).filter(Boolean)])],
    [billState.bills],
  );
  const visibleBills = useMemo(() => billState.bills.filter((bill) => {
    const matchesText = `${bill.number} ${bill.party} ${bill.paymentType}`
      .toLowerCase()
      .includes(search.trim().toLowerCase());
    const matchesFirm = firm === "ALL FIRMS" || bill.firm === firm;
    const range = dateRangeForPeriod(period, customStart, customEnd);
    const matchesPeriod = !range || (bill.date >= range.start && bill.date <= range.end);
    return matchesText && matchesFirm && matchesPeriod;
  }), [billState.bills, customEnd, customStart, firm, period, search]);
  const paidTotal = visibleBills.reduce((sum, bill) => sum + (Number(bill.paid) || 0), 0);
  const unpaidTotal = visibleBills.reduce((sum, bill) => sum + (Number(bill.balance) || 0), 0);
  const totalAmount = visibleBills.reduce((sum, bill) => sum + (Number(bill.total) || 0), 0);
  const selectedDateRange = dateRangeForPeriod(period, customStart, customEnd);

  const handleAction = async (action, bill) => {
    setMenuBillId("");
    if (action === "View/Edit") {
      navigate("/purchase", { state: { bill } });
    } else if (action === "Make Payment") {
      setPaymentBill(bill);
    } else if (action === "Preview" || action === "Open PDF") {
      setPreviewBill(bill);
    } else if (action === "View History") {
      setHistoryBill(bill);
    } else if (action === "Delete") {
      if (await confirm({
        title: "Delete Purchase Bill?",
        message: `Delete purchase bill #${bill.number}?`,
        confirmLabel: "Delete bill",
        destructive: true,
      })) {
        try {
          await deletePurchaseDocument("purchase-bill", bill.id);
          setBillState((current) => ({
            bills: current.bills.filter((entry) => entry.id !== bill.id),
            error: "",
          }));
        } catch (error) {
          setBillState((current) => ({ ...current, error: error.message }));
        }
      }
    } else if (action === "Duplicate") {
      try {
        const duplicate = await createPurchaseDocument("purchase-bill", {
          partyId: bill.partyId,
          partyName: bill.party,
          phone: bill.phone,
          date: localDateValue(),
          stateOfSupply: bill.stateOfSupply,
          paymentMode: bill.paymentMode,
          roundOff: bill.roundOff,
          items: bill.items.map((item) => ({
            itemId: item.itemId,
            name: item.name,
            qty: item.qty,
            price: item.price,
            taxPct: item.taxPct,
            hsn: item.hsn,
            unit: item.unit,
          })),
        });
        setBillState((current) => ({
          bills: [{ ...duplicate, party: duplicate.partyName || "", paymentType: duplicate.paymentMode || "", date: String(duplicate.date || "").slice(0, 10) }, ...current.bills],
          error: "",
        }));
        notify("Purchase bill duplicated", `A copy was created as bill #${duplicate.number}.`);
      } catch (error) {
        setBillState((current) => ({ ...current, error: error.message }));
      }
    } else if (action === "Print") {
      setPreviewBill(bill);
    } else if (action === "Convert To Return") {
      notify("Purchase return unavailable", `Return creation for bill #${bill.number} is not available yet.`);
    }
  };

  const savePayment = async (payment) => {
    try {
      await createFinanceRecord("payment-out", {
        partyId: paymentBill.partyId,
        partyName: paymentBill.party,
        amount: payment.amount,
        date: payment.date,
        paymentType: payment.paymentType,
        bankAccountId: payment.bankAccountId,
        description: payment.description,
        allocations: [{ slug: "purchase-bill", docId: paymentBill.id, amount: payment.amount }],
      });
      const result = await listPurchaseDocuments("purchase-bill", { limit: 200 });
      setBillState({
        bills: result.data.map((bill) => ({
          ...bill,
          party: bill.partyName || "",
          paymentType: bill.paymentMode || "",
          date: String(bill.date || "").slice(0, 10),
        })),
        error: "",
      });
      setPaymentBill(null);
      notify("Payment saved", `Payment for bill #${paymentBill.number} was recorded.`);
      return true;
    } catch (error) {
      setBillState((current) => ({ ...current, error: error.message }));
      return false;
    }
  };

  const exportCsv = () => {
    const headings = ["Date", "Invoice No.", "Party Name", "Payment Type", "Amount", "Balance Due"];
    const rows = visibleBills.map((bill) => [
      formatDate(bill.date),
      bill.number,
      bill.party,
      bill.paymentType,
      bill.total,
      bill.balance,
    ]);
    const csvCell = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const csv = [headings, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
    const link = document.createElement("a");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    link.href = url;
    link.download = "purchase-bills.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="purchase-bills-page">
      {dialog}
      {loadingBills && <LoadingIndicator label="Loading purchase bills..." overlay />}
      <header className="purchase-bills-heading">
        <h1>Purchase Bills</h1>
        <div>
          <button type="button" className="purchase-upload-bills" onClick={() => notify("Upload Purchase Bills", "File import is not available yet.")}>
            <FileUp size={16} /> Upload Purchase Bills <ChevronDown size={15} />
          </button>
          <button type="button" className="purchase-add-bill" onClick={() => navigate("/purchase")}>
            <Plus size={16} /> Add Purchase
          </button>
        </div>
      </header>

      {billState.bills.length === 0 && !billState.error && !loadingBills ? (
        <div className="purchase-bills-empty-state">
          <span className="purchase-bills-empty-art" aria-hidden="true">
            <ShoppingCart size={112} strokeWidth={2.2} />
            <ReceiptText size={53} strokeWidth={1.5} />
          </span>
          <p>Make purchase bills &amp; print or share them with your parties directly via WhatsApp or Email.</p>
          <button type="button" onClick={() => navigate("/purchase")}>
            Add Your First Purchase Bill
          </button>
        </div>
      ) : (
        <>
      <div className="purchase-bills-filter-panel">
        <div className="purchase-bills-filter-row">
          <label>
            <span className="visually-hidden">Purchase date range</span>
            <select value={period} onChange={(event) => setPeriod(event.target.value)}>
              {["Today", "All Purchase Invoices", "This Month", "Last Month", "This Quarter", "This Year", "Financial Year", "Custom"].map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
            <ChevronDown size={16} />
          </label>
          <div className="purchase-bills-date-range">
            <span>Between</span>
            {period === "Custom" ? (
              <>
                <input type="date" value={customStart} onChange={(event) => setCustomStart(event.target.value)} aria-label="Start date" />
                <span>To</span>
                <input type="date" value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} aria-label="End date" />
              </>
            ) : (
              <>
                <span>{formatDate(selectedDateRange?.start || localDateValue(new Date(new Date().getFullYear(), 0, 1)))}</span>
                <span>To</span>
                <span>{formatDate(selectedDateRange?.end || localDateValue())}</span>
              </>
            )}
          </div>
          <label className="purchase-bills-firm">
            <span className="visually-hidden">Filter by firm</span>
            <select value={firm} onChange={(event) => setFirm(event.target.value)}>
              {firms.map((name) => <option key={name}>{name}</option>)}
            </select>
            <ChevronDown size={15} />
          </label>
          <div className="purchase-bills-report-actions">
            <button type="button" onClick={exportCsv} aria-label="Export Excel report"><span>X</span><small>Excel Report</small></button>
            <button type="button" onClick={() => window.print()} aria-label="Print purchase bills"><Printer size={20} /><small>Print</small></button>
          </div>
        </div>
        <div className="purchase-bills-totals">
          <div className="paid"><span>Paid</span><strong>{formatCurrency(paidTotal)}</strong></div>
          <b>+</b>
          <div className="unpaid"><span>Unpaid</span><strong>{formatCurrency(unpaidTotal)}</strong></div>
          <b>=</b>
          <div className="total"><span>Total</span><strong>{formatCurrency(totalAmount)}</strong></div>
        </div>
      </div>

      <section className="purchase-bills-table-panel">
        <h2>TRANSACTIONS</h2>
        <label className="purchase-bills-search">
          <Search size={16} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search purchase bills" />
        </label>
        <div className="purchase-bills-table-scroll">
          <table className="purchase-bills-table">
            <thead>
              <tr>
                <th>Date <Filter size={13} /></th><th>Invoice No. <Filter size={13} /></th>
                <th>Party Name <Filter size={13} /></th><th>Payment Type <Filter size={13} /></th>
                <th>Amount <Filter size={13} /></th><th>Balance Due <Filter size={13} /></th>
                <th>Print / Share</th><th aria-label="More actions" />
              </tr>
            </thead>
            <tbody>
              {visibleBills.map((bill) => (
                <tr key={bill.id}>
                  <td>{formatDate(bill.date)}</td><td>{bill.number}</td><td>{bill.party}</td>
                  <td>{bill.paymentType}</td><td>{Number(bill.total) || 0}</td><td>{Number(bill.balance) || 0}</td>
                  <td>
                    <button type="button" aria-label={`Print bill ${bill.number}`} onClick={() => handleAction("Print", bill)}><Printer size={17} /></button>
                    <button type="button" aria-label={`Share bill ${bill.number}`} onClick={() => notify("Purchase bill ready to share", `Bill #${bill.number} is ready to share.`)}><Share2 size={17} /></button>
                  </td>
                  <td className="purchase-bills-menu-cell">
                    <button type="button" aria-label={`More actions for bill ${bill.number}`} aria-expanded={menuBillId === bill.id} onClick={() => setMenuBillId((current) => current === bill.id ? "" : bill.id)}>
                      <MoreVertical size={18} />
                    </button>
                    {menuBillId === bill.id && (
                      <div className="purchase-bills-menu">
                        {["View/Edit", "Make Payment", "Convert To Return", "Delete", "Duplicate", "Open PDF", "Preview", "Print", "View History"].map((action) => (
                          <button key={action} type="button" onClick={() => handleAction(action, bill)}>{action}</button>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {billState.error && <p className="purchase-bills-error" role="alert">{billState.error}</p>}
          {visibleBills.length === 0 && <p className="purchase-bills-empty">No purchase bills found.</p>}
        </div>
      </section>
        </>
      )}

      {paymentBill && <PaymentOutModal bill={paymentBill} onClose={() => setPaymentBill(null)} onSave={savePayment} />}
      {previewBill && <PurchasePreview bill={previewBill} business={activeBusiness} onClose={() => setPreviewBill(null)} />}
      {historyBill && <PurchaseHistory bill={historyBill} onClose={() => setHistoryBill(null)} />}
    </section>
  );
}
