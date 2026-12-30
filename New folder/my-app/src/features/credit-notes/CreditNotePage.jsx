import { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  CalendarDays,
  ChevronDown,
  FileText,
  Filter,
  Image,
  Plus,
  Printer,
  Search,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import SystemCalculatorButton from "@/shared/components/SystemCalculatorButton";
import { PartyModal } from "@/features/parties/PartiesPage";
import { loadParties, saveParty } from "@/features/parties/partyStorage";
import { useItemCategories } from "@/features/items/useItemCategories";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";
import { notify } from "@/shared/notifications/toastQueue";
import { shareViaDevice, shareViaEmail, shareViaWhatsApp } from "@/shared/utils/sharing";
import { getActiveBusinessId } from "@/features/businesses/businessStorage";

const STORAGE_KEY = "vyapar-credit-notes";
const DEBIT_NOTE_STORAGE_KEY = "vyapar-debit-notes";
const transactionTypes = [
  "All Transaction",
  "Sale",
  "Purchase",
  "Payment-In",
  "Payment-Out",
  "Credit Note",
  "Debit Note",
  "Sale Order",
  "Purchase Order",
  "Estimate",
  "Proforma Invoice",
  "Delivery Challan",
  "Expense",
  "Party to Party [Received]",
  "Party to Party [Paid]",
  "Manufacture",
  "Sale FA",
  "Purchase FA",
  "Sale[Cancelled]",
  "Journal Entry",
];

function readCreditNotes(storageKey = STORAGE_KEY, noteType = "Credit Note") {
  try {
    const stored = window.localStorage.getItem(storageKey);
    if (!stored) return { notes: [], error: "" };
    const notes = JSON.parse(stored);
    if (!Array.isArray(notes)) throw new Error(`Saved ${noteType.toLowerCase()} data is invalid.`);
    return { notes, error: "" };
  } catch {
    return {
      notes: [],
      error: `${noteType}s could not be loaded. Please check this browser's storage.`,
    };
  }
}

function dateInputValue(date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

function localDate(value) {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function getDateRange(period, now = new Date()) {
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
    return { start: new Date(year, quarterStart, 1), end: new Date(year, quarterStart + 3, 0) };
  }
  if (period === "This Year") return { start: new Date(year, 0, 1), end: new Date(year, 11, 31) };
  if (period === "This Financial Year") {
    const startYear = month >= 3 ? year : year - 1;
    return { start: new Date(startYear, 3, 1), end: new Date(startYear + 1, 2, 31) };
  }
  return { start: new Date(year, month, 1), end: new Date(year, month + 1, 0) };
}

function createRows() {
  return [
    { category: "ALL", item: "", hsn: "", expiry: "", qty: "", unit: "NONE", price: "", tax: "0" },
    { category: "ALL", item: "", hsn: "", expiry: "", qty: "", unit: "NONE", price: "", tax: "0" },
  ];
}

export default function CreditNotePage({ kind = "credit" }) {
  const isDebitNote = kind === "debit";
  const noteType = isDebitNote ? "Debit Note" : "Credit Note";
  const storageKey = isDebitNote ? DEBIT_NOTE_STORAGE_KEY : STORAGE_KEY;
  const listRoute = isDebitNote ? "/purchase-return-dr-note" : "/credit-note";
  const formRoute = `${listRoute}/add`;
  const navigate = useNavigate();
  const businesses = useSelector((state) => state.businesses || []);
  const [stored] = useState(() => readCreditNotes(storageKey, noteType));
  const [period, setPeriod] = useState("This Month");
  const [firm, setFirm] = useState("ALL FIRMS");
  const [type, setType] = useState(noteType);
  const [search, setSearch] = useState("");
  const [customStart, setCustomStart] = useState(dateInputValue(getDateRange("This Month").start));
  const [customEnd, setCustomEnd] = useState(dateInputValue(getDateRange("This Month").end));
  const firms = useMemo(() => {
    const companyOptions = businesses.map((business) => ({
      value: business.id,
      label: business.name,
    }));
    const legacyOptions = stored.notes
      .map((note) => note.firm)
      .filter(Boolean)
      .filter((name) => !businesses.some((business) => business.name === name))
      .map((name) => ({ value: name, label: name }));
    return [
      { value: "ALL FIRMS", label: "ALL FIRMS" },
      ...companyOptions,
      ...legacyOptions.filter((option, index, options) =>
        options.findIndex((entry) => entry.value === option.value) === index,
      ),
    ];
  }, [businesses, stored.notes]);
  const filteredNotes = useMemo(() => {
    let start;
    let end;
    if (period === "Custom") {
      start = localDate(customStart);
      end = localDate(customEnd);
    } else if (period !== "All") {
      ({ start, end } = getDateRange(period));
    }

    return stored.notes.filter((note) => {
      const date = localDate(note.date);
      const matchesSearch = `${note.number} ${note.party} ${note.category || ""}`
        .toLowerCase()
        .includes(search.trim().toLowerCase());
      return (
        (firm === "ALL FIRMS"
          || (businesses.find((business) => business.id === firm)?.name === note.firm)
          || note.businessId === firm
          || note.firm === firm) &&
        (type === noteType || type === "All Transaction") &&
        (!start || (date && date >= start)) &&
        (!end || (date && date <= end)) &&
        matchesSearch
      );
    });
  }, [businesses, customEnd, customStart, firm, noteType, period, search, stored.notes, type]);
  const totalAmount = filteredNotes.reduce((sum, note) => sum + (Number(note.total) || 0), 0);
  const balance = filteredNotes.reduce((sum, note) => sum + (Number(note.balance) || 0), 0);
  const openNewNote = () => navigate(formRoute);

  const periodRangeText = () => {
    const range = period === "Custom"
      ? { start: localDate(customStart), end: localDate(customEnd) }
      : period === "All" ? null : getDateRange(period);
    if (!range?.start || !range?.end) return "All dates";
    const formatDate = (date) => dateInputValue(date).split("-").reverse().join("/");
    return `${formatDate(range.start)} To ${formatDate(range.end)}`;
  };

  const exportCsv = () => {
    const headings = ["Date", "Ref No.", "Party Name", "Category Name", "Type", "Total", "Received/Paid", "Balance"];
    const rows = filteredNotes.map((note) => [
      note.date,
      note.number,
      note.party,
      note.category || "",
      noteType,
      note.total,
      note.received || 0,
      note.balance || 0,
    ]);
    const csvCell = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const csv = [headings, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
    const link = document.createElement("a");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    link.href = url;
    link.download = isDebitNote ? "debit-notes.csv" : "credit-notes.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="credit-note-page">
      <div className="credit-note-filter-panel">
        <div className="credit-note-filter-top">
          <label className="credit-period-select">
            <span className="visually-hidden">Date range</span>
            <select value={period} onChange={(event) => setPeriod(event.target.value)}>
              {["Today", "All", "This Month", "Last Month", "This Quarter", "This Year", "This Financial Year", "Custom"].map((option) => (
                <option key={option} value={option}>{option === "All" ? "All Transactions" : option}</option>
              ))}
            </select>
            <ChevronDown size={16} />
          </label>
          <div className="credit-date-range">
            {period === "Custom" ? (
              <>
                <span>Between</span>
                <input type="date" aria-label="Start date" value={customStart} onChange={(event) => setCustomStart(event.target.value)} />
                <span>To</span>
                <input type="date" aria-label="End date" value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} />
              </>
            ) : (
              <>
                <span className="credit-between-label">Between</span>
                <span>{periodRangeText()}</span>
                <button
                  type="button"
                  className="credit-date-calendar-button"
                  aria-label="Choose custom date range"
                  onClick={() => setPeriod("Custom")}
                >
                  <CalendarDays size={15} />
                </button>
              </>
            )}
          </div>
          <label className="credit-firm-select">
            <span className="visually-hidden">Firm</span>
            <select value={firm} onChange={(event) => setFirm(event.target.value)}>
              {firms.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <ChevronDown size={15} />
          </label>
          <div className="credit-report-actions">
            <button type="button" onClick={exportCsv} aria-label="Export Excel report">
              <span className="credit-excel-icon">X</span><small>Excel Report</small>
            </button>
            <button type="button" onClick={() => window.print()} aria-label="Print">
              <Printer size={20} /><small>Print</small>
            </button>
          </div>
        </div>
        <label className="credit-type-select">
          <span className="visually-hidden">Transaction type</span>
          <select value={type} onChange={(event) => setType(event.target.value)}>
            {transactionTypes.map((option) => <option key={option}>{option}</option>)}
          </select>
          <ChevronDown size={15} />
        </label>
      </div>

      <section className="credit-note-table-panel">
        <div className="credit-note-toolbar">
          <label className="credit-search">
            <Search size={16} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} aria-label={`Search ${noteType.toLowerCase()}s`} />
          </label>
          <button type="button" className="credit-add-button" onClick={openNewNote}>
            <Plus size={16} /> Add {noteType}
          </button>
        </div>
        <div className="credit-note-table-scroll">
          <table className="credit-note-table">
            <thead>
              <tr>
                <th>#</th><th>Date <Filter size={13} /></th><th>Ref No. <Filter size={13} /></th>
                <th>Party Name <Filter size={13} /></th><th>Category Name <Filter size={13} /></th>
                <th>Type <Filter size={13} /></th><th>Total <Filter size={13} /></th>
                <th>Received/Paid <Filter size={13} /></th><th>Balance <Filter size={13} /></th>
                <th>Print / Share</th>
              </tr>
            </thead>
            {filteredNotes.length > 0 && (
              <tbody>
                {filteredNotes.map((note, index) => (
                  <tr key={note.id}>
                    <td>{index + 1}</td><td>{note.date}</td><td>{note.number}</td>
                    <td>{note.party}</td><td>{note.category || "ALL"}</td><td>{noteType}</td>
                    <td>{formatCurrency(note.total)}</td><td>{formatCurrency(note.received)}</td>
                    <td>{formatCurrency(note.balance)}</td><td><button type="button" onClick={() => window.print()}><Printer size={15} /></button></td>
                  </tr>
                ))}
              </tbody>
            )}
          </table>
          {stored.error && <p className="sales-storage-error" role="alert">{stored.error}</p>}
          {filteredNotes.length === 0 && (
            <div className="credit-note-empty">
              <span aria-hidden="true"><FileText size={76} strokeWidth={1.2} /></span>
              <p>No data is available for {type === "All Transaction" ? "transactions" : type}.<br />Please try again after making relevant changes.</p>
            </div>
          )}
        </div>
        <footer className="credit-note-totals">
          <span>Total Amount: <strong>{formatCurrency(totalAmount)}</strong></span>
          <span>Balance: <strong>{formatCurrency(balance)}</strong></span>
        </footer>
      </section>
    </section>
  );
}

export function CreditNoteForm({ kind = "credit" }) {
  const isDebitNote = kind === "debit";
  const noteType = isDebitNote ? "Debit Note" : "Credit Note";
  const storageKey = isDebitNote ? DEBIT_NOTE_STORAGE_KEY : STORAGE_KEY;
  const listRoute = isDebitNote ? "/purchase-return-dr-note" : "/credit-note";
  const navigate = useNavigate();
  const businesses = useSelector((state) => state.businesses || []);
  const activeBusinessId = getActiveBusinessId();
  const activeBusiness = businesses.find((entry) => entry.id === activeBusinessId) || businesses[0];
  const [party, setParty] = useState("");
  const [phone, setPhone] = useState("");
  const [partyData, setPartyData] = useState(() => {
    try {
      return { parties: loadParties(), error: "" };
    } catch (loadError) {
      return { parties: [], error: loadError.message };
    }
  });
  const parties = partyData.parties;
  const [partyQuery, setPartyQuery] = useState("");
  const [partyDropdownOpen, setPartyDropdownOpen] = useState(false);
  const [partyModalOpen, setPartyModalOpen] = useState(false);
  const [partyModalError, setPartyModalError] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState("");
  const [date, setDate] = useState(dateInputValue(new Date()));
  const [stateOfSupply, setStateOfSupply] = useState("");
  const [paymentType, setPaymentType] = useState("Cash");
  const [paymentTypes, setPaymentTypes] = useState(["Cash", "Bank Transfer", "UPI"]);
  const [debitPayments, setDebitPayments] = useState([{ type: "Cash", amount: "" }, { type: "", amount: "" }]);
  const [paymentDetailsOpen, setPaymentDetailsOpen] = useState(false);
  const [referenceNumber, setReferenceNumber] = useState("");
  const [newPaymentType, setNewPaymentType] = useState("");
  const [addTypeOpen, setAddTypeOpen] = useState(false);
  const [rows, setRows] = useState(createRows);
  const [roundOff, setRoundOff] = useState(true);
  const [roundOffValue, setRoundOffValue] = useState("");
  const [description, setDescription] = useState("");
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const [terms, setTerms] = useState("");
  const [termsOpen, setTermsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [error, setError] = useState("");
  const { confirm, dialog } = useConfirmDialog();
  const requestClose = async () => {
    if (await confirm({
      title: `Close ${noteType}?`,
      message: `Your unsaved ${noteType.toLowerCase()} changes will be lost.`,
      confirmLabel: "Discard changes",
      destructive: true,
    })) {
      navigate(listRoute);
    }
  };
  const itemCategoryNames = useItemCategories(rows, setError);
  const stored = readCreditNotes(storageKey, noteType);
  const returnNumber = stored.notes.reduce(
    (largest, note) => Math.max(largest, Number(note.number) || 0),
    0,
  ) + 1;
  const rowAmounts = rows.map((row) => {
    const subtotal = (Number(row.qty) || 0) * (Number(row.price) || 0);
    return subtotal + subtotal * ((Number(row.tax) || 0) / 100);
  });
  const rowTaxAmounts = rows.map((row) =>
    (Number(row.qty) || 0) * (Number(row.price) || 0) * ((Number(row.tax) || 0) / 100),
  );
  const subtotal = rowAmounts.reduce((total, amount) => total + amount, 0);
  const total = roundOff ? Math.round(subtotal + (Number(roundOffValue) || 0)) : subtotal;
  const paymentTotal = debitPayments.reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0);
  const shareTitle = `${noteType} #${returnNumber}`;
  const shareMessage = `${shareTitle}\nParty: ${party.trim() || "Not selected"}\nTotal: ${formatCurrency(total)}`;
  const shareNote = async () => {
    setShareOpen(false);
    try {
      await shareViaDevice(shareTitle, shareMessage);
    } catch (error) {
      if (error.name !== "AbortError") notify("Could not share", error.message);
    }
  };

  const updateRow = (rowIndex, field, value) => {
    setRows((current) => current.map((row, index) =>
      index === rowIndex ? { ...row, [field]: value } : row,
    ));
  };

  const addPaymentType = () => {
    const value = newPaymentType.trim();
    if (!value) return;
    if (!paymentTypes.some((typeName) => typeName.toLowerCase() === value.toLowerCase())) {
      setPaymentTypes((current) => [...current, value]);
    }
    setPaymentType(value);
    setNewPaymentType("");
    setAddTypeOpen(false);
  };

  const addParty = (partyDetails, keepOpen = false) => {
    try {
      const result = saveParty(partyDetails);
      setPartyData({ parties: result.parties, error: "" });
      setParty(result.newParty.name);
      setPartyQuery("");
      setPhone(result.newParty.phone || "");
      if (!keepOpen) setPartyModalOpen(false);
      setPartyModalError("");
      return true;
    } catch (saveError) {
      setPartyModalError(saveError.message);
      return false;
    }
  };

  const selectParty = (selectedParty) => {
    setParty(selectedParty.name);
    setPartyQuery("");
    setPhone(selectedParty.phone || "");
    setPartyDropdownOpen(false);
  };

  const saveCreditNote = () => {
    if (stored.error) {
      setError(stored.error);
      return;
    }
    if (!party.trim()) {
      setError(`Enter a party name before saving the ${noteType.toLowerCase()}.`);
      return;
    }
    if (isDebitNote && paymentTotal > total) {
      setError("Total payment cannot be greater than the debit note total.");
      return;
    }
    const items = rows.filter((row) => row.item.trim() && Number(row.qty) > 0);
    if (items.length === 0) {
      setError("Add at least one item with a quantity greater than zero.");
      return;
    }

    const note = {
      id: `${isDebitNote ? "debit" : "credit"}-note-${returnNumber}`,
      number: returnNumber,
      party: party.trim(),
      phone: phone.trim(),
      ...(isDebitNote
        ? { billNumber: invoiceNumber.trim(), billDate: invoiceDate }
        : { invoiceNumber: invoiceNumber.trim(), invoiceDate }),
      date,
      stateOfSupply,
      paymentType: isDebitNote
        ? paymentDetailsOpen
          ? debitPayments.map((payment) => payment.type).filter(Boolean).join(", ")
          : paymentType
        : paymentType,
      payments: isDebitNote && paymentDetailsOpen
        ? debitPayments.filter((payment) => payment.type || payment.amount)
        : undefined,
      referenceNumber: isDebitNote && paymentDetailsOpen ? referenceNumber.trim() : undefined,
      description: description.trim(),
      terms: terms.trim(),
      total,
      received: isDebitNote ? paymentTotal : 0,
      balance: Math.max(0, total - (isDebitNote ? paymentTotal : 0)),
      category: items[0].category,
      items: items.map((row) => ({ ...row })),
      businessId: activeBusiness?.id || activeBusinessId || "",
      firm: activeBusiness?.name || "My Firm",
    };
    try {
      window.localStorage.setItem(storageKey, JSON.stringify([note, ...stored.notes]));
      navigate(listRoute);
    } catch {
      setError(`The ${noteType.toLowerCase()} could not be saved to this browser. Check available storage and try again.`);
    }
  };

  return (
    <section className="sale-entry-page">
      {dialog}
      <header className="sale-entry-tabs">
        <button type="button" className="sale-entry-tab" onClick={requestClose}>
          {noteType} #{returnNumber} <X size={15} />
        </button>
        <span className="sale-entry-new-tab" aria-hidden="true"><Plus size={16} /></span>
        <div className="sale-entry-tools">
          <SystemCalculatorButton label="Open calculator" />
          <button type="button" aria-label={`${noteType} settings`} title={`${noteType} settings`}><Settings size={18} /></button>
          <button type="button" aria-label={`Close ${noteType.toLowerCase()}`} title={`Close ${noteType.toLowerCase()}`} onClick={requestClose}><X size={19} /></button>
        </div>
      </header>

      <header className="sale-entry-heading">
        <h1>{noteType}</h1>
      </header>

      <div className="sale-entry-details credit-note-details">
        <div className="sale-entry-customer">
          <div className="credit-note-party-picker">
            <label className="sale-customer-name">
              <span className="visually-hidden">Party</span>
              <input
                value={partyQuery || party}
                onChange={(event) => {
                  setPartyQuery(event.target.value);
                  setPartyDropdownOpen(true);
                  if (party && event.target.value !== party) setParty("");
                }}
                onFocus={() => setPartyDropdownOpen(true)}
                placeholder="Search by Name/Phone *"
                aria-label="Party"
                aria-expanded={partyDropdownOpen}
              />
              <button type="button" aria-label="Show parties" onClick={() => setPartyDropdownOpen((open) => !open)}>
                <ChevronDown size={17} />
              </button>
            </label>
            {partyDropdownOpen && (
              <div className="credit-note-party-menu" role="listbox" aria-label="Parties">
                <button
                  type="button"
                  className="credit-note-add-party"
                  onClick={() => {
                    setPartyDropdownOpen(false);
                    setPartyModalError("");
                    setPartyModalOpen(true);
                  }}
                >
                  <Plus size={15} /> Add Party
                </button>
                {parties
                  .filter((partyOption) => `${partyOption.name} ${partyOption.phone || ""}`.toLowerCase().includes(partyQuery.toLowerCase()))
                  .map((partyOption) => (
                    <button
                      type="button"
                      role="option"
                      aria-selected={party === partyOption.name}
                      key={partyOption.id}
                      onClick={() => selectParty(partyOption)}
                    >
                      <span>{partyOption.name}</span><small>{partyOption.phone || "No phone"}</small>
                    </button>
                  ))}
              </div>
            )}
          </div>
          <input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Phone No." aria-label="Phone number" />
          {partyData.error && <p className="sale-entry-error" role="alert">{partyData.error}</p>}
        </div>
        <div className="sale-entry-bill-fields">
          <label>
            <span>Return No.</span>
            <input value={returnNumber} aria-label="Return number" readOnly />
          </label>
          <label>
            <span>{isDebitNote ? "Bill Number" : "Invoice Number"}</span>
            <input value={invoiceNumber} onChange={(event) => setInvoiceNumber(event.target.value)} aria-label={isDebitNote ? "Bill number" : "Invoice number"} />
          </label>
          <label>
            <span>{isDebitNote ? "Bill Date" : "Invoice Date"}</span>
            <input type="date" value={invoiceDate} onChange={(event) => setInvoiceDate(event.target.value)} aria-label={isDebitNote ? "Bill date" : "Invoice date"} />
            <CalendarDays
              size={15}
              role="button"
              tabIndex={0}
              aria-label="Open invoice date calendar"
              onClick={(event) => {
                const input = event.currentTarget.previousElementSibling;
                input?.focus();
                input?.showPicker?.();
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                const input = event.currentTarget.previousElementSibling;
                input?.focus();
                input?.showPicker?.();
              }}
            />
          </label>
          <label>
            <span>Date</span>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} aria-label={`${noteType} date`} />
            <CalendarDays
              size={15}
              role="button"
              tabIndex={0}
              aria-label={`Open ${noteType.toLowerCase()} date calendar`}
              onClick={(event) => {
                const input = event.currentTarget.previousElementSibling;
                input?.focus();
                input?.showPicker?.();
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                const input = event.currentTarget.previousElementSibling;
                input?.focus();
                input?.showPicker?.();
              }}
            />
          </label>
          <label>
            <span>State of supply</span>
            <select value={stateOfSupply} onChange={(event) => setStateOfSupply(event.target.value)} aria-label="State of supply">
              <option value="">Select</option>
              <option>Delhi</option><option>Maharashtra</option><option>Karnataka</option><option>Other</option>
            </select>
            <ChevronDown size={15} />
          </label>
        </div>
      </div>

      <div className="sale-entry-table-scroll">
        <table className="sale-entry-table">
          <thead>
            <tr>
              <th className="sale-row-number">#</th>
              <th>Category</th>
              <th className="sale-item-heading">Item</th>
              <th>HSN Code</th>
              <th>Exp. Date</th>
              <th>Qty</th>
              <th>Unit</th>
              <th>Price/Unit<small>Without Tax</small></th>
              <th>Tax<small>%</small></th>
              {isDebitNote && <th>Tax Amount</th>}
              <th>Amount</th>
              <th className="sale-row-actions">
                <button type="button" aria-label="Add item row" onClick={() => setRows((current) => [...current, createRows()[0]])}>
                  <Plus size={19} />
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                <td>{index + 1}</td>
                <td>
                  <select value={row.category} onChange={(event) => updateRow(index, "category", event.target.value)} aria-label={`Category for row ${index + 1}`}>
                    <option value="ALL">ALL</option>
                    {itemCategoryNames.map((category) => <option key={category} value={category}>{category}</option>)}
                  </select>
                </td>
                <td><input value={row.item} onChange={(event) => updateRow(index, "item", event.target.value)} aria-label={`Item for row ${index + 1}`} /></td>
                <td><input value={row.hsn} onChange={(event) => updateRow(index, "hsn", event.target.value)} aria-label={`HSN code for row ${index + 1}`} /></td>
                <td><input type="date" value={row.expiry} onChange={(event) => updateRow(index, "expiry", event.target.value)} aria-label={`Expiry date for row ${index + 1}`} /></td>
                <td><input type="number" min="0" value={row.qty} onChange={(event) => updateRow(index, "qty", event.target.value)} aria-label={`Quantity for row ${index + 1}`} /></td>
                <td>
                  <select value={row.unit} onChange={(event) => updateRow(index, "unit", event.target.value)} aria-label={`Unit for row ${index + 1}`}>
                    <option>NONE</option><option>PCS</option><option>KG</option><option>LTR</option>
                  </select>
                </td>
                <td><input type="number" min="0" value={row.price} onChange={(event) => updateRow(index, "price", event.target.value)} aria-label={`Price per unit for row ${index + 1}`} /></td>
                <td>
                  <select value={row.tax} onChange={(event) => updateRow(index, "tax", event.target.value)} aria-label={`Tax for row ${index + 1}`}>
                    <option value="0">Select</option><option value="5">5%</option><option value="12">12%</option><option value="18">18%</option><option value="28">28%</option>
                  </select>
                </td>
                {isDebitNote && <td>{formatCurrency(rowTaxAmounts[index])}</td>}
                <td>{formatCurrency(rowAmounts[index])}</td>
                <td>
                  {rows.length > 1 && (
                    <button type="button" className="sale-remove-row" aria-label={`Remove row ${index + 1}`} onClick={() => setRows((current) => current.filter((_, rowIndex) => rowIndex !== index))}>
                      <X size={15} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
            <tr className="sale-entry-total-row">
              <td colSpan="5"><button type="button" onClick={() => setRows((current) => [...current, createRows()[0]])}>ADD ROW</button></td>
              <td>{rows.reduce((count, row) => count + (Number(row.qty) || 0), 0)}</td>
              <td colSpan="3">TOTAL</td>
              {isDebitNote && <td>{formatCurrency(rowTaxAmounts.reduce((sum, amount) => sum + amount, 0))}</td>}
              <td>{formatCurrency(subtotal)}</td>
              <td />
            </tr>
          </tbody>
        </table>
      </div>

      <div className={`sale-entry-summary credit-note-summary${isDebitNote ? " debit-note-summary" : ""}`}>
        <div className="sale-entry-extra-actions">
          <button type="button" className="sale-extra-button" onClick={() => setTermsOpen((open) => !open)}>
            <FileText size={17} /> {termsOpen ? "HIDE TERMS & CONDITIONS" : "ADD TERMS & CONDITIONS"}
          </button>
          {termsOpen && <textarea value={terms} onChange={(event) => setTerms(event.target.value)} placeholder="Enter terms and conditions" aria-label="Terms and conditions" />}
        </div>
        <div className={`sale-entry-attachments credit-note-payment${isDebitNote ? ` debit-note-payment${paymentDetailsOpen ? " debit-note-payment--expanded" : " debit-note-payment--collapsed"}` : ""}`}>
          {isDebitNote ? (
            paymentDetailsOpen ? (
              <section className="debit-note-payment-card" aria-label="Payment details">
                {debitPayments.map((payment, index) => (
                  <div className="debit-note-payment-row" key={index}>
                    <label className="debit-note-payment-type">
                      <span>Payment Type</span>
                      <select
                        value={payment.type}
                        onChange={(event) => setDebitPayments((current) => current.map((entry, paymentIndex) =>
                          paymentIndex === index ? { ...entry, type: event.target.value } : entry,
                        ))}
                        aria-label={`Payment type ${index + 1}`}
                      >
                        <option value="">Select Type</option>
                        {paymentTypes.map((typeName) => <option key={typeName}>{typeName}</option>)}
                      </select>
                    </label>
                    <label>
                      <span className="visually-hidden">Amount for payment {index + 1}</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={payment.amount}
                        onChange={(event) => setDebitPayments((current) => current.map((entry, paymentIndex) =>
                          paymentIndex === index ? { ...entry, amount: event.target.value } : entry,
                        ))}
                        placeholder="Amount"
                        aria-label={`Amount for payment ${index + 1}`}
                      />
                    </label>
                    {debitPayments.length > 1 && (
                      <button
                        type="button"
                        className="debit-note-remove-payment"
                        aria-label={`Remove payment ${index + 1}`}
                        onClick={() => setDebitPayments((current) => current.filter((_, paymentIndex) => paymentIndex !== index))}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                ))}
                <label className="debit-note-reference">
                  <span className="visually-hidden">Reference number</span>
                  <input value={referenceNumber} onChange={(event) => setReferenceNumber(event.target.value)} placeholder="Reference No." aria-label="Reference number" />
                </label>
                <div className="debit-note-payment-footer">
                  <button type="button" className="credit-note-add-type" onClick={() => setDebitPayments((current) => [...current, { type: "", amount: "" }])}>
                    <Plus size={15} /> Add Payment type
                  </button>
                  <span>Total payment: <strong>{paymentTotal.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</strong></span>
                </div>
              </section>
            ) : (
              <>
                <label className="credit-note-payment-type">
                  <span>Payment Type</span>
                  <select value={paymentType} onChange={(event) => {
                    setPaymentType(event.target.value);
                    setDebitPayments((current) => current.map((entry, index) =>
                      index === 0 ? { ...entry, type: event.target.value } : entry,
                    ));
                  }} aria-label="Payment type">
                    {paymentTypes.map((typeName) => <option key={typeName}>{typeName}</option>)}
                  </select>
                </label>
                <button type="button" className="credit-note-add-type" onClick={() => setPaymentDetailsOpen(true)}>
                  <Plus size={15} /> Add Payment type
                </button>
              </>
            )
          ) : (
            <>
              <label className="credit-note-payment-type">
                <span>Payment Type</span>
                <select value={paymentType} onChange={(event) => setPaymentType(event.target.value)} aria-label="Payment type">
                  {paymentTypes.map((typeName) => <option key={typeName}>{typeName}</option>)}
                </select>
              </label>
              <button type="button" className="credit-note-add-type" onClick={() => setAddTypeOpen((open) => !open)}>
                <Plus size={15} /> Add Payment type
              </button>
              {addTypeOpen && (
                <div className="credit-note-new-type">
                  <input value={newPaymentType} onChange={(event) => setNewPaymentType(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") addPaymentType(); }} aria-label="New payment type" />
                  <button type="button" onClick={addPaymentType}>Add</button>
                </div>
              )}
            </>
          )}
          <button
            type="button"
            className="sale-extra-button credit-note-description-toggle"
            aria-expanded={descriptionOpen}
            onClick={() => setDescriptionOpen((open) => !open)}
          >
            <FileText size={16} /> ADD DESCRIPTION
          </button>
          {descriptionOpen && (
            <label className="credit-note-description-field">
              <span>Description</span>
              <textarea value={description} onChange={(event) => setDescription(event.target.value)} aria-label="Description" />
            </label>
          )}
          <label className="sale-extra-button sale-file-button">
            <Image size={16} /> ADD IMAGE
            <input type="file" accept="image/*" aria-label="Add image" />
          </label>
          {isDebitNote && (
            <label className="sale-extra-button sale-file-button">
              <FileText size={16} /> ADD DOCUMENT
              <input type="file" accept=".pdf,.doc,.docx" aria-label="Add document" />
            </label>
          )}
        </div>
        <div className="sale-entry-grand-total">
          <label><input type="checkbox" checked={roundOff} onChange={(event) => setRoundOff(event.target.checked)} /> Round Off</label>
          <input type="number" value={roundOffValue} onChange={(event) => setRoundOffValue(event.target.value)} aria-label="Round off adjustment" />
          <strong>Total</strong>
          <output>{formatCurrency(total)}</output>
        </div>
      </div>

      {error && <p className="sale-entry-error" role="alert">{error}</p>}
      <footer className="sale-entry-footer">
        <span />
        <div className="sale-entry-footer-actions">
          <div className="sale-share-wrap">
            <button type="button" className="sale-share-button" aria-expanded={shareOpen} onClick={() => setShareOpen((open) => !open)}>
              Share <ChevronDown size={15} />
            </button>
            {shareOpen && (
              <div className="sale-share-menu">
                <button type="button" onClick={shareNote}>Share via device</button>
                <button type="button" onClick={() => { shareViaWhatsApp(shareMessage); setShareOpen(false); }}>Share by WhatsApp</button>
                <button type="button" onClick={() => { shareViaEmail(shareTitle, shareMessage); setShareOpen(false); }}>Share by email</button>
              </div>
            )}
          </div>
          <button type="button" className="sale-save-button" onClick={saveCreditNote}>Save</button>
        </div>
      </footer>
      {partyModalOpen && (
        <PartyModal
          onClose={() => setPartyModalOpen(false)}
          onSave={addParty}
          error={partyModalError}
        />
      )}
    </section>
  );
}
