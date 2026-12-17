import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import SystemCalculatorButton from "@/shared/components/SystemCalculatorButton";
import { PartyModal } from "@/features/parties/PartiesPage";
import { createParty, listParties } from "@/features/parties/partiesApi";
import { listItems } from "@/features/items/itemsApi";
import { createFinanceRecord } from "@/features/finance/financeApi";
import { createSalesDocument, listSalesDocuments } from "./salesApi";
import { notify } from "@/shared/notifications/toastQueue";
import { shareViaEmail, shareViaWhatsApp } from "@/shared/utils/sharing";
import {
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardList,
  FileText,
  Image,
  List,
  Plus,
  Settings,
  X,
} from "lucide-react";

const periodOptions = [
  "Today",
  "All Sale Invoices",
  "This Month",
  "Last Month",
  "This Quarter",
  "This Year",
  "This Financial Year",
  "Custom",
];

function formatCurrency(value, showPaise = false) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: showPaise ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function asDateInputValue(date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

function getRange(period, now = new Date()) {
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
    const startMonth = Math.floor(month / 3) * 3;
    return { start: new Date(year, startMonth, 1), end: new Date(year, startMonth + 3, 0) };
  }
  if (period === "This Year") return { start: new Date(year, 0, 1), end: new Date(year, 11, 31) };
  if (period === "This Financial Year") {
    const startYear = month >= 3 ? year : year - 1;
    return { start: new Date(startYear, 3, 1), end: new Date(startYear + 1, 2, 31) };
  }
  return { start: new Date(year, month, 1), end: new Date(year, month + 1, 0) };
}

function toLocalDate(value) {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export default function SalesPage({ kind = "sale" }) {
  const navigate = useNavigate();
  const isProforma = kind === "proforma";
  const isEstimate = kind === "estimate";
  const isQuotation = isProforma || isEstimate;
  const documentType = kind === "proforma" ? "proforma-invoice" : kind === "estimate" ? "estimate-quotation" : "sale-invoice";
  const [invoiceState, setInvoiceState] = useState({ invoices: [], error: "" });
  const [period, setPeriod] = useState("This Month");
  const [firm, setFirm] = useState("All Firms");
  const [customStart, setCustomStart] = useState(asDateInputValue(getRange("This Month").start));
  const [customEnd, setCustomEnd] = useState(asDateInputValue(getRange("This Month").end));
  const [periodOpen, setPeriodOpen] = useState(false);
  const allInvoicesLabel = isProforma
    ? "All Proforma Invoices"
    : isEstimate ? "All Estimates" : "All Sale Invoices";
  const addButtonLabel = isProforma ? "Add Proforma" : isEstimate ? "Add Estimate" : "Add Sale";
  const openNewSale = () => navigate(
    isProforma ? "/proforma/add" : isEstimate ? "/estimate/add" : "/sale/add",
  );

  useEffect(() => {
    const controller = new AbortController();
    listSalesDocuments(documentType, { limit: 200 }, controller.signal)
      .then((result) => {
        setInvoiceState({
          invoices: result.data.map((document) => ({
            ...document,
            customer: document.partyName || "",
            received: Number(document.paid) || 0,
            date: String(document.date || "").slice(0, 10),
            firm: "",
          })),
          error: "",
        });
      })
      .catch((error) => {
        if (error.name !== "AbortError") setInvoiceState((previous) => ({ ...previous, error: error.message }));
      });
    return () => controller.abort();
  }, [documentType]);

  const invoices = invoiceState.invoices;
  const firms = useMemo(
    () => ["All Firms", ...new Set(invoices.map((invoice) => invoice.firm).filter(Boolean))],
    [invoices],
  );
  const filteredInvoices = useMemo(() => {
    let start;
    let end;
    if (period === "Custom") {
      start = toLocalDate(customStart);
      end = toLocalDate(customEnd);
    } else if (period !== allInvoicesLabel) {
      ({ start, end } = getRange(period));
    }

    return invoices.filter((invoice) => {
      const date = toLocalDate(invoice.date);
      return (
        (firm === "All Firms" || invoice.firm === firm) &&
        (!start || (date && date >= start)) &&
        (!end || (date && date <= end))
      );
    });
  }, [allInvoicesLabel, customEnd, customStart, firm, invoices, period]);
  const totals = filteredInvoices.reduce(
    (result, invoice) => ({
      amount: result.amount + (Number(invoice.total) || 0),
      received: result.received + (Number(invoice.received) || 0),
    }),
    { amount: 0, received: 0 },
  );

  return (
    <section className="sales-list-page">
      <header className="sales-list-heading">
        <div className="sales-title-wrap">
          <h1>{isProforma ? "Proforma Invoice" : isEstimate ? "Estimate/Quotation" : "Sale Invoices"}</h1>
          <ChevronDown size={18} aria-hidden="true" />
        </div>
        <button type="button" className="sales-add-button" onClick={openNewSale}>
          <Plus size={16} /> {addButtonLabel}
        </button>
        {!isQuotation && (
          <button
            type="button"
            className="sales-settings-button"
            aria-label="Sales invoice settings"
            title="Sales invoice settings"
          >
            <Settings size={19} />
          </button>
        )}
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
            <div className="sales-period-menu" role="listbox" aria-label="Invoice date range">
              {periodOptions.map((option) => {
                const label = option === "All Sale Invoices" ? allInvoicesLabel : option;
                return (
                <button
                  type="button"
                  key={label}
                  role="option"
                  aria-selected={period === label}
                  className={period === label ? "selected" : ""}
                  onClick={() => {
                    setPeriod(label);
                    setPeriodOpen(false);
                  }}
                >
                  {label}
                  {period === label && <Check size={15} />}
                </button>
                );
              })}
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
            <span>
              {period === allInvoicesLabel
                ? "All dates"
                : `${asDateInputValue(getRange(period).start).split("-").reverse().join("/")} To ${asDateInputValue(getRange(period).end).split("-").reverse().join("/")}`}
            </span>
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

      <section className="sales-summary-panel" aria-label="Sales totals">
        <div className="sales-total-card">
          <div className="sales-total-heading">
            <span>{isQuotation ? "Total Quotations" : "Total Sales Amount"}</span>
            <span className="sales-change">0% ↗<small>vs last month</small></span>
          </div>
          <strong>{formatCurrency(totals.amount, isQuotation)}</strong>
          {isQuotation ? (
            <p>
              Converted: <b>{formatCurrency(0, true)}</b>
              <span aria-hidden="true"> | </span>
              Open: <b>{formatCurrency(totals.amount, true)}</b>
            </p>
          ) : (
            <p>
              Received: <b>{formatCurrency(totals.received)}</b>
              <span aria-hidden="true"> | </span>
              Balance: <b>{formatCurrency(totals.amount - totals.received)}</b>
            </p>
          )}
        </div>
      </section>

      <section className="sales-transactions-panel">
        {invoiceState.error && <p className="sales-storage-error" role="alert">{invoiceState.error}</p>}
        {filteredInvoices.length === 0 ? (
          <div className="sales-empty-state">
            <span className="sales-empty-illustration" aria-hidden="true">
              <ClipboardList size={58} strokeWidth={1.5} />
            </span>
            <h2>No Transactions to show</h2>
            <p>You haven&apos;t added any transactions yet.</p>
            <button type="button" className="sales-add-button" onClick={openNewSale}>
              <Plus size={16} /> {addButtonLabel}
            </button>
          </div>
        ) : (
          <div className="sales-invoice-list">
            {filteredInvoices.map((invoice) => (
              <article className="sales-invoice-row" key={invoice.id}>
                <div>
                  <strong>
                    {isProforma ? "Proforma Invoice" : isEstimate ? "Estimate" : "Sale"} #{invoice.number}
                  </strong>
                  <span>{invoice.customer} · {invoice.date}</span>
                </div>
                <span className={`sales-payment-status ${invoice.received ? "paid" : ""}`}>
                  {isQuotation ? "Open" : invoice.received >= invoice.total ? "Paid" : "Unpaid"}
                </span>
                <strong>{formatCurrency(invoice.total)}</strong>
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}

function createInvoiceRows() {
  return [
    { category: "ALL", item: "", hsn: "", expiry: "", qty: "", unit: "NONE", price: "", tax: "0" },
    { category: "ALL", item: "", hsn: "", expiry: "", qty: "", unit: "NONE", price: "", tax: "0" },
  ];
}

export function AddSalePage({ kind = "sale" }) {
  const navigate = useNavigate();
  const isProforma = kind === "proforma";
  const isEstimate = kind === "estimate";
  const isQuotation = isProforma || isEstimate;
  const documentType = kind === "proforma" ? "proforma-invoice" : kind === "estimate" ? "estimate-quotation" : "sale-invoice";
  const [paymentMode, setPaymentMode] = useState("Cash");
  const [customer, setCustomer] = useState("");
  const [partyId, setPartyId] = useState("");
  const [phone, setPhone] = useState("");
  const [partyState, setPartyState] = useState({ parties: [], storageError: "" });
  const { parties, storageError: partyStorageError } = partyState;
  const [availableItems, setAvailableItems] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [partyMenuOpen, setPartyMenuOpen] = useState(false);
  const [isAddPartyOpen, setIsAddPartyOpen] = useState(false);
  const [partyModalError, setPartyModalError] = useState("");
  const partyPickerRef = useRef(null);
  const [invoiceDate, setInvoiceDate] = useState(asDateInputValue(new Date()));
  const [stateOfSupply, setStateOfSupply] = useState("");
  const [rows, setRows] = useState(createInvoiceRows);
  const [roundOff, setRoundOff] = useState(true);
  const [roundOffValue, setRoundOffValue] = useState("");
  const [description, setDescription] = useState("");
  const [terms, setTerms] = useState("");
  const [termsOpen, setTermsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      listParties({}, controller.signal),
      listItems({ limit: 200 }, controller.signal),
      listSalesDocuments(documentType, { limit: 200 }, controller.signal),
    ])
      .then(([partyResult, itemResult, documentResult]) => {
        setPartyState({
          parties: partyResult.data.map((party) => ({
            ...party,
            amount: Number(party.balance || 0).toFixed(2),
          })),
          storageError: "",
        });
        setAvailableItems(itemResult.data);
        setDocuments(documentResult.data);
      })
      .catch((loadError) => {
        if (loadError.name !== "AbortError") {
          setPartyState((previous) => ({ ...previous, storageError: loadError.message }));
          setError(loadError.message);
        }
      });
    return () => controller.abort();
  }, [documentType]);

  useEffect(() => {
    const closePartyMenu = (event) => {
      if (!partyPickerRef.current?.contains(event.target)) setPartyMenuOpen(false);
    };
    document.addEventListener("mousedown", closePartyMenu);
    return () => document.removeEventListener("mousedown", closePartyMenu);
  }, []);

  const rowTotals = rows.map((row) => {
    const subtotal = (Number(row.qty) || 0) * (Number(row.price) || 0);
    return subtotal + subtotal * ((Number(row.tax) || 0) / 100);
  });
  const total = rowTotals.reduce((sum, amount) => sum + amount, 0);
  const roundedTotal = !isQuotation && roundOff
    ? Math.round(total + (Number(roundOffValue) || 0))
    : total;
  const nextNumber = documents.reduce(
    (largest, document) => Math.max(largest, Number(document.number) || 0),
    0,
  ) + 1;
  const shareTitle = isProforma ? "Proforma Invoice" : isEstimate ? "Estimate" : "Sale Invoice";
  const shareMessage = `${shareTitle} #${nextNumber}\nParty: ${customer.trim() || "Not selected"}\nTotal: ${formatCurrency(roundedTotal)}`;
  const visiblePartyOptions = parties.filter((party) =>
    party.name.toLowerCase().includes(customer.trim().toLowerCase()) ||
    (party.phone || "").includes(customer.trim()),
  );

  const updateRow = (index, key, value) => {
    setRows((current) => current.map((row, rowIndex) =>
      rowIndex === index ? { ...row, [key]: value } : row,
    ));
  };

  const saveNewParty = async (party, keepOpen) => {
    try {
      const payload = {
        ...party,
        additionalFields: party.additionalFields
          .filter((field) => field.enabled && field.name.trim())
          .map(({ name }) => ({ name: name.trim(), value: "" })),
      };
      const savedParty = await createParty(payload);
      setPartyState((previous) => ({
        parties: [...previous.parties, { ...savedParty, amount: Number(savedParty.balance || 0).toFixed(2) }],
        storageError: "",
      }));
      setCustomer(savedParty.name);
      setPartyId(savedParty.id);
      setPhone(savedParty.phone || "");
      setPartyModalError("");
      if (!keepOpen) setIsAddPartyOpen(false);
      return true;
    } catch (saveError) {
      setPartyState((previous) => ({ ...previous, storageError: saveError.message }));
      setPartyModalError(saveError.message);
      return false;
    }
  };

  const updateSaleItem = (index, value) => {
    const selectedItem = availableItems.find((item) => item.name.toLowerCase() === value.trim().toLowerCase());
    setRows((current) => current.map((row, rowIndex) => rowIndex === index
      ? {
        ...row,
        item: value,
        itemId: selectedItem?.id || "",
        hsn: selectedItem?.hsn || row.hsn,
        unit: selectedItem?.unit || row.unit,
        price: selectedItem ? String(selectedItem.salePrice || 0) : row.price,
        tax: selectedItem ? String(selectedItem.taxPct || 0) : row.tax,
      }
      : row));
  };

  const saveInvoice = async () => {
    if (!partyId) {
      setError(`Select a saved ${isQuotation ? "party" : "customer"} before saving.`);
      return;
    }
    const items = rows.filter((row) => row.item.trim() && Number(row.qty) > 0);
    if (items.length === 0) {
      setError("Add at least one item with a quantity greater than zero.");
      return;
    }

    try {
      const savedDocument = await createSalesDocument(documentType, {
        partyId,
        partyName: customer.trim(),
        phone: phone.trim(),
        date: invoiceDate,
        stateOfSupply,
        paymentMode,
        roundOff,
        items: items.map((row) => ({
          itemId: row.itemId || undefined,
          name: row.item.trim(),
          hsn: row.hsn,
          unit: row.unit === "NONE" ? "" : row.unit,
          qty: Number(row.qty),
          price: Number(row.price) || 0,
          taxPct: Number(row.tax) || 0,
        })),
        description: description.trim(),
        terms: terms.trim(),
      });
      if (!isQuotation && paymentMode === "Cash" && savedDocument.total > 0) {
        try {
          await createFinanceRecord("payment-in", {
            partyId,
            partyName: customer.trim(),
            amount: savedDocument.total,
            date: invoiceDate,
            paymentType: "Cash",
            allocations: [{ slug: documentType, docId: savedDocument.id, amount: savedDocument.total }],
          });
        } catch (paymentError) {
          notify("Invoice saved; payment not recorded", paymentError.message);
        }
      }
      navigate(isProforma ? "/proforma-invoice" : isEstimate ? "/estimate-quotation" : "/sale-invoice");
    } catch (saveError) {
      setError(saveError.message);
    }
  };

  return (
    <section className="sale-entry-page">
      <header className="sale-entry-tabs">
        <button
          type="button"
          className="sale-entry-tab"
          onClick={() => navigate(
            isProforma ? "/proforma-invoice" : isEstimate ? "/estimate-quotation" : "/sale-invoice",
          )}
        >
          {isProforma ? "Proforma Invoice" : isEstimate ? "Estimate/Quotation" : "Sale"} #{nextNumber} <X size={15} />
        </button>
        <span className="sale-entry-new-tab" aria-hidden="true"><Plus size={16} /></span>
        <div className="sale-entry-tools">
          <SystemCalculatorButton label="Open calculator" />
          <button type="button" aria-label="Invoice settings" title="Invoice settings"><Settings size={18} /></button>
          <button type="button" aria-label="Close sale" title="Close sale" onClick={() => navigate(isProforma ? "/proforma-invoice" : isEstimate ? "/estimate-quotation" : "/sale-invoice")}><X size={19} /></button>
        </div>
      </header>

      <header className="sale-entry-heading">
        <h1>{isProforma ? "Proforma Invoice" : isEstimate ? "Estimate/Quotation" : "Sale"}</h1>
        {!isQuotation && <div className="sale-payment-toggle" role="group" aria-label="Payment type">
          <button
            type="button"
            className={paymentMode === "Credit" ? "active" : ""}
            onClick={() => setPaymentMode("Credit")}
          >
            Credit
          </button>
          <button
            type="button"
            className={`sale-payment-switch${paymentMode === "Cash" ? " cash" : ""}`}
            aria-label={`Switch to ${paymentMode === "Cash" ? "Credit" : "Cash"}`}
            onClick={() => setPaymentMode(paymentMode === "Cash" ? "Credit" : "Cash")}
          >
            <span />
          </button>
          <button
            type="button"
            className={paymentMode === "Cash" ? "active" : ""}
            onClick={() => setPaymentMode("Cash")}
          >
            Cash
          </button>
        </div>}
      </header>

      <div className="sale-entry-details">
        <div className={`sale-entry-customer${isProforma ? " proforma-customer" : ""}`}>
          <div className="sale-party-picker" ref={partyPickerRef}>
            <label className="sale-customer-name">
              <span className="visually-hidden">{isQuotation ? "Party" : "Search by name or phone"}</span>
              <input
                value={customer}
                onFocus={() => setPartyMenuOpen(true)}
                onChange={(event) => {
                  setCustomer(event.target.value);
                  setPartyId("");
                  setPartyMenuOpen(true);
                }}
                placeholder={isQuotation ? "Party *" : "Search by Name/Phone *"}
                aria-label={isQuotation ? "Party" : "Customer name or phone"}
                aria-expanded={partyMenuOpen}
                aria-controls="sale-party-options"
              />
              <ChevronDown size={17} />
            </label>
            {partyMenuOpen && (
              <div className="sale-party-dropdown" id="sale-party-options">
                <div className="sale-party-dropdown-heading">
                  <button
                    type="button"
                    onClick={() => {
                      setPartyModalError("");
                      setIsAddPartyOpen(true);
                      setPartyMenuOpen(false);
                    }}
                  >
                    <Plus size={15} /> Add Party
                  </button>
                  <span>Party Balance</span>
                </div>
                {partyStorageError && <p className="sale-party-storage-error" role="alert">{partyStorageError}</p>}
                {visiblePartyOptions.map((party) => (
                  <button
                    className="sale-party-option"
                    key={party.id}
                    type="button"
                    role="option"
                    aria-selected={customer === party.name}
                    onClick={() => {
                      setCustomer(party.name);
                      setPartyId(party.id);
                      setPhone(party.phone || "");
                      setPartyMenuOpen(false);
                    }}
                  >
                    <span>{party.name}</span>
                    <span>{party.amount || "0.00"}</span>
                  </button>
                ))}
                {visiblePartyOptions.length === 0 && (
                  <p className="sale-party-empty">No parties found.</p>
                )}
              </div>
            )}
          </div>
          {!isQuotation && (
            <input
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="Phone No."
              aria-label="Phone number"
            />
          )}
        </div>
        <div className="sale-entry-bill-fields">
          <label>
            <span>{isProforma ? "Ref No." : isEstimate ? "Estimate No." : "Invoice Number"}</span>
            <input
              value={nextNumber}
              aria-label={isProforma ? "Reference number" : isEstimate ? "Estimate number" : "Invoice number"}
              readOnly
            />
          </label>
          <label>
            <span>Invoice Date</span>
            <input
              type="date"
              value={invoiceDate}
              onChange={(event) => setInvoiceDate(event.target.value)}
              aria-label="Invoice date"
            />
            <CalendarDays size={15} />
          </label>
          <label>
            <span>State of supply</span>
            <select value={stateOfSupply} onChange={(event) => setStateOfSupply(event.target.value)} aria-label="State of supply">
              <option value="">Select</option>
              <option>Delhi</option>
              <option>Maharashtra</option>
              <option>Karnataka</option>
              <option>Uttar Pradesh</option>
              <option>Other</option>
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
              <th>Amount</th>
              <th className="sale-row-actions">
                <button type="button" aria-label="Add item row" onClick={() => setRows((current) => [...current, createInvoiceRows()[0]])}>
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
                    <option>ALL</option><option>Goods</option><option>Services</option>
                  </select>
                </td>
                <td>
                  <input
                    list={`sale-items-${kind}`}
                    value={row.item}
                    onChange={(event) => updateSaleItem(index, event.target.value)}
                    aria-label={`Item for row ${index + 1}`}
                  />
                  <datalist id={`sale-items-${kind}`}>
                    {availableItems.map((item) => <option key={item.id} value={item.name} />)}
                  </datalist>
                </td>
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
                <td>{formatCurrency(rowTotals[index])}</td>
                <td>
                  {rows.length > 1 && (
                    <button
                      type="button"
                      className="sale-remove-row"
                      aria-label={`Remove row ${index + 1}`}
                      onClick={() => setRows((current) => current.filter((_, rowIndex) => rowIndex !== index))}
                    >
                      <X size={15} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
            <tr className="sale-entry-total-row">
              <td colSpan="5">
                <button type="button" onClick={() => setRows((current) => [...current, createInvoiceRows()[0]])}>ADD ROW</button>
              </td>
              <td>{rows.reduce((sum, row) => sum + (Number(row.qty) || 0), 0)}</td>
              <td colSpan="3">TOTAL</td>
              <td>{formatCurrency(total)}</td>
              <td />
            </tr>
          </tbody>
        </table>
      </div>

      <div className="sale-entry-summary">
        <div className="sale-entry-extra-actions">
          <button type="button" className="sale-extra-button" onClick={() => setTermsOpen((open) => !open)}>
            <List size={17} /> {termsOpen ? "HIDE TERMS & CONDITIONS" : "ADD TERMS & CONDITIONS"}
          </button>
          {termsOpen && (
            <textarea value={terms} onChange={(event) => setTerms(event.target.value)} placeholder="Enter terms and conditions" aria-label="Terms and conditions" />
          )}
        </div>
        <div className="sale-entry-attachments">
          <label className="sale-extra-button">
            <FileText size={16} /> ADD DESCRIPTION
            <input type="text" value={description} onChange={(event) => setDescription(event.target.value)} aria-label="Description" />
          </label>
          <label className="sale-extra-button sale-file-button">
            <Image size={16} /> ADD IMAGE
            <input type="file" accept="image/*" aria-label="Attach image" />
          </label>
          <label className="sale-extra-button sale-file-button">
            <FileText size={16} /> ADD DOCUMENT
            <input type="file" aria-label="Attach document" />
          </label>
        </div>
        {!isQuotation && <div className="sale-entry-grand-total">
          <label><input type="checkbox" checked={roundOff} onChange={(event) => setRoundOff(event.target.checked)} /> Round Off</label>
          <input
            type="number"
            value={roundOffValue}
            onChange={(event) => setRoundOffValue(event.target.value)}
            aria-label="Round off adjustment"
          />
          <strong>Total</strong>
          <output>{formatCurrency(roundedTotal)}</output>
        </div>}
      </div>

      {error && <p className="sale-entry-error" role="alert">{error}</p>}
      <footer className="sale-entry-footer">
        <span />
        <div className="sale-entry-footer-actions">
          {!isQuotation && (
            <div className="sale-share-wrap">
              <button type="button" className="sale-share-button" aria-expanded={shareOpen} onClick={() => setShareOpen((open) => !open)}>
                Share <ChevronDown size={15} />
              </button>
              {shareOpen && (
                <div className="sale-share-menu">
                  <button type="button" onClick={() => { shareViaWhatsApp(shareMessage); setShareOpen(false); }}>Share by WhatsApp</button>
                  <button type="button" onClick={() => { shareViaEmail(`${shareTitle} #${nextNumber}`, shareMessage); setShareOpen(false); }}>Share by email</button>
                </div>
              )}
            </div>
          )}
          <button type="button" className="sale-save-button" onClick={saveInvoice}>Save</button>
        </div>
      </footer>
      {isAddPartyOpen && (
        <PartyModal
          onClose={() => setIsAddPartyOpen(false)}
          onSave={saveNewParty}
          error={partyModalError}
        />
      )}
    </section>
  );
}
