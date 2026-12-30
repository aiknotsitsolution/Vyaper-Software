import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate, useOutletContext } from "react-router-dom";
import SystemCalculatorButton from "@/shared/components/SystemCalculatorButton";
import { BankNameSelect } from "@/shared/components/BankNameSelect";
import { PartyModal } from "@/features/parties/PartiesPage";
import { createParty, listParties } from "@/features/parties/partiesApi";
import { createUnit, listItems, listUnits } from "@/features/items/itemsApi";
import { useItemCategories } from "@/features/items/useItemCategories";
import { LoadingIndicator } from "@/shared/components/LoadingIndicator";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";
import { createFinanceRecord, listFinanceRecords } from "@/features/finance/financeApi";
import { createRazorpayOrder, payWithRazorpay, verifyRazorpayPayment } from "@/features/payments/razorpayApi";
import { getBusinesses } from "@/features/businesses/businessApi";
import {
  getActiveBusinessId, getBusinessDefaultVersion, saveActiveBusinessOverride,
} from "@/features/businesses/businessStorage";
import SettingsPage from "@/features/settings/SettingsPage";
import { fetchBusinessTerms, saveBusinessTerm } from "./businessTermsSlice";
import {
  cancelSalesDocument, convertSalesDocument, createSalesDocument, deleteSalesDocument, listSalesDocuments, updateSalesDocument,
} from "./salesApi";
import { SALE_ORDERS_STORAGE_KEY } from "./SaleOrdersPage";
import { notify } from "@/shared/notifications/toastQueue";
import { shareViaDevice, shareViaEmail, shareViaWhatsApp } from "@/shared/utils/sharing";
import {
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardList,
  CreditCard,
  Download,
  Eye,
  FileText,
  Filter,
  Image,
  List,
  Mail,
  MessageCircle,
  MoreVertical,
  Plus,
  Printer,
  Search,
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

const invoiceThemes = [
  { id: "tally", label: "Tally Theme" },
  { id: "gst-one", label: "GST Theme 1" },
  { id: "gst-three", label: "GST Theme 3" },
  { id: "double-divine", label: "Double Divine" },
  { id: "french-elite", label: "French Elite" },
  { id: "landscape-one", label: "Landscape Theme 1" },
  { id: "landscape-two", label: "Landscape Theme 2" },
  { id: "vintage", label: "Vintage Theme" },
];

const stateOfSupplyOptions = [
  "None",
  "Andaman & Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra & Nagar Haveli & Daman & Diu",
  "Daman & Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu & Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];

const invoiceColumnOptions = [
  ["category", "Item Category"],
  ["code", "Item Code"],
  ["hsn", "HSN/SAC Code"],
  ["description", "Description"],
  ["discount", "Discount"],
  ["size", "Size"],
];

const termsApplicationOptions = [
  ["sale-invoice", "Sale Invoice"],
  ["sales-order", "Sale Order"],
  ["delivery-challan", "Delivery Challan"],
  ["estimate-quotation", "Estimation/Quotation"],
  ["purchase-bill", "Purchase Bill"],
  ["purchase-order", "Purchase Order"],
  ["proforma-invoice", "Proforma Invoice"],
];

const emptyBusinessTerms = {
  customTerms: [],
  loading: false,
  saving: false,
  error: "",
  saveMessage: "",
};

function createBankAccountDraft() {
  return {
    name: "",
    openingBalance: "",
    asOfDate: asDateInputValue(new Date()),
    accountNumber: "",
    ifscCode: "",
    upiId: "",
    bankName: "",
    accountHolderName: "",
    printOfflineUpiQr: false,
    printBankDetails: false,
  };
}

const defaultInvoiceUnits = [
  { name: "Pieces", shortName: "PCS" },
  { name: "Kilogram", shortName: "KG" },
  { name: "Litre", shortName: "LTR" },
  { name: "Bags", shortName: "BAG" },
  { name: "Bottles", shortName: "BTL" },
  { name: "Box", shortName: "BOX" },
  { name: "Bundles", shortName: "BDL" },
  { name: "Dozen", shortName: "DOZ" },
  { name: "Gram", shortName: "GM" },
  { name: "Meter", shortName: "MTR" },
];

const previewPreferenceKey = "vyapar-hide-invoice-preview";
const invoiceThemeKey = "vyapar-invoice-theme";

function formatCurrency(value, showPaise = false) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: showPaise ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function partyBillingAddress(party) {
  const detailedAddress = [
    party.billingAddressLine1,
    party.billingAddressLine2,
    party.billingAddressCity,
    party.billingAddressState,
    party.billingAddressPincode,
  ].filter(Boolean).join(", ");
  if (detailedAddress) return detailedAddress;
  return party.billingAddress === "India" ? "" : party.billingAddress || "";
}

function calculateBalance(total, received) {
  const difference = Number(total) - Number(received);
  return Math.max(0, Math.round((difference + Number.EPSILON) * 100) / 100);
}

function formatEstimateStatus(status) {
  if (!status || ["draft", "open", "confirmed"].includes(status)) return "Open";
  if (status === "cancelled") return "Cancelled";
  return "Completed";
}

function getEstimateStatusFilterValue(status) {
  return !status || ["draft", "open", "confirmed"].includes(status) ? "open" : "completed";
}

function EstimateRangeFilter({
  label, value, rangeMax, onChange, onApply, onClear, clearDisabled,
}) {
  const minValue = Math.max(0, Number(value.min) || 0);
  const maxValue = value.max === null ? rangeMax : Math.max(0, Number(value.max) || 0);
  const minSliderValue = Math.min(minValue, rangeMax);
  const maxSliderValue = Math.max(minSliderValue, Math.min(maxValue, rangeMax));
  const step = Math.max(1, Math.round(rangeMax / 1000));
  const minPercent = (minSliderValue / rangeMax) * 100;
  const maxPercent = (maxSliderValue / rangeMax) * 100;

  return (
    <div
      className="sales-estimate-filter-popover sales-estimate-range-filter"
      role="dialog"
      aria-label={`${label} filter`}
    >
      <span className="sales-estimate-filter-title">{label} range</span>
      <div className="sales-estimate-range-slider">
        <div className="sales-estimate-range-track">
          <span style={{ left: `${minPercent}%`, width: `${maxPercent - minPercent}%` }} />
        </div>
        <input
          type="range"
          min="0"
          max={rangeMax}
          step={step}
          value={minSliderValue}
          aria-label={`Minimum ${label.toLowerCase()}`}
          onChange={(event) => onChange({ ...value, min: Number(event.target.value) })}
        />
        <input
          type="range"
          min="0"
          max={rangeMax}
          step={step}
          value={maxSliderValue}
          aria-label={`Maximum ${label.toLowerCase()}`}
          onChange={(event) => onChange({ ...value, max: Number(event.target.value) })}
        />
      </div>
      <div className="sales-estimate-range-labels">
        <span>Min.</span>
        <span>Max.</span>
      </div>
      <div className="sales-estimate-range-inputs">
        <label className="sales-estimate-currency-input">
          <span>₹</span>
          <input
            type="number"
            min="0"
            step="0.01"
            aria-label={`Minimum ${label.toLowerCase()}`}
            value={value.min}
            onChange={(event) => onChange({ ...value, min: Math.max(0, Number(event.target.value) || 0) })}
          />
        </label>
        <label className="sales-estimate-currency-input">
          <span>₹</span>
          <input
            type="number"
            min="0"
            step="0.01"
            aria-label={`Maximum ${label.toLowerCase()}`}
            value={value.max === null ? rangeMax : value.max}
            onChange={(event) => onChange({
              ...value,
              max: event.target.value === "" ? null : Math.max(0, Number(event.target.value) || 0),
            })}
          />
          {value.max === null && <span aria-hidden="true">+</span>}
        </label>
      </div>
      <div className="sales-estimate-filter-actions">
        <button type="button" className="sales-estimate-filter-clear" disabled={clearDisabled} onClick={onClear}>Clear</button>
        <button
          type="button"
          className="sales-estimate-filter-apply"
          onClick={() => onApply({ min: minValue, max: maxValue < minValue ? minValue : value.max })}
        >
          Apply
        </button>
      </div>
    </div>
  );
}

function EstimateStatusFilter({
  value, onChange, onApply, onClear, clearDisabled,
}) {
  const toggleStatus = (status) => {
    onChange(value.includes(status)
      ? value.filter((selected) => selected !== status)
      : [...value, status]);
  };

  return (
    <div
      className="sales-estimate-filter-popover sales-estimate-status-filter"
      role="dialog"
      aria-label="Status filter"
    >
      {["open", "completed"].map((status) => (
        <label className="sales-estimate-status-option" key={status}>
          <input
            type="checkbox"
            checked={value.includes(status)}
            onChange={() => toggleStatus(status)}
          />
          <span>{status === "open" ? "Open" : "Completed"}</span>
        </label>
      ))}
      <div className="sales-estimate-filter-actions">
        <button type="button" className="sales-estimate-filter-clear" disabled={clearDisabled} onClick={onClear}>Clear</button>
        <button type="button" className="sales-estimate-filter-apply" onClick={onApply}>Apply</button>
      </div>
    </div>
  );
}

function calculateSizeValue(value) {
  const factors = String(value || "").split("*").map((factor) => factor.trim());
  if (factors.length < 2 || factors.some((factor) => !/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(factor))) return null;

  const result = factors.reduce((product, factor) => product * Number(factor), 1);
  if (!Number.isFinite(result)) return null;

  return Number(result.toFixed(4));
}

function calculateSizeExpression(value) {
  const result = calculateSizeValue(value);
  if (result === null) return "";

  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 4 }).format(result);
}

function asDateInputValue(date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

function formatDateDisplay(value) {
  const date = String(value || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

function parseDateDisplay(value) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(value || "").trim());
  if (!match) return null;
  const [, dayText, monthText, yearText] = match;
  const day = Number(dayText);
  const month = Number(monthText);
  const year = Number(yearText);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return `${yearText}-${monthText}-${dayText}`;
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

function wordsUnderThousand(value) {
  const ones = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
  const teens = ["Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const number = Math.floor(value);
  if (number < 10) return ones[number];
  if (number < 20) return teens[number - 10];
  if (number < 100) return `${tens[Math.floor(number / 10)]}${number % 10 ? ` ${ones[number % 10]}` : ""}`;
  return `${ones[Math.floor(number / 100)]} Hundred${number % 100 ? ` ${wordsUnderThousand(number % 100)}` : ""}`;
}

function amountInWords(value) {
  let amount = Math.round(Number(value) || 0);
  if (!amount) return "Zero Rupees only";
  const parts = [];
  for (const [size, label] of [[10_000_000, "Crore"], [100_000, "Lakh"], [1_000, "Thousand"], [1, ""]]) {
    const group = Math.floor(amount / size);
    amount %= size;
    if (group) parts.push(`${wordsUnderThousand(group)}${label ? ` ${label}` : ""}`);
  }
  return `${parts.join(" ")} Rupees only`;
}

function formatInvoiceDate(value) {
  if (!value) return "";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? String(value).slice(0, 10) : date.toLocaleDateString("en-IN");
}

function readPreviewPreference() {
  try {
    return window.localStorage.getItem(previewPreferenceKey) === "true";
  } catch {
    return false;
  }
}
function readInvoiceTheme() {
  try {
    const savedTheme = window.localStorage.getItem(invoiceThemeKey);
    return invoiceThemes.some(({ id }) => id === savedTheme) ? savedTheme : "tally";
  } catch {
    return "tally";
  }
}

function useBusinessProfile() {
  const [business, setBusiness] = useState(null);
  useEffect(() => {
    let active = true;
    getBusinesses()
      .then((businesses) => {
        if (!active) return;
        const activeId = getActiveBusinessId();
        setBusiness(businesses.find((entry) => entry.id === activeId) || businesses[0] || null);
      })
      .catch((error) => {
        if (active) notify("Business details could not be loaded", error.message);
      });
    return () => { active = false; };
  }, []);
  return business;
}

export function InvoicePreviewModal({
  invoice, business, theme, onThemeChange, onSaveClose, saved = true, documentType = "sale-invoice",
  columnSettings = {}, itemSettingColumns = [], enabledCustomFields = [],
}) {
  const [doNotShowAgain, setDoNotShowAgain] = useState(false);
  const [thermalPrint, setThermalPrint] = useState(false);
  const isEstimate = documentType === "estimate-quotation";
  const isProforma = documentType === "proforma-invoice";
  const isDeliveryChallan = documentType === "delivery-challan";
  const isQuotation = isEstimate || isProforma;
  const documentLabel = isEstimate ? "Estimate/Quotation" : isProforma ? "Proforma Invoice" : isDeliveryChallan ? "Delivery Challan" : "Sale Invoice";
  const previewHeading = isEstimate ? "Estimate/Quotation" : isProforma ? "Proforma Invoice" : isDeliveryChallan ? "Delivery Challan" : "Tax Invoice";
  const detailsHeading = isEstimate ? "Estimate Details" : isProforma ? "Proforma Details" : isDeliveryChallan ? "Challan Details" : "Invoice Details";
  const numberHeading = isEstimate ? "Estimate No." : isProforma ? "Proforma No." : isDeliveryChallan ? "Challan No." : "Invoice No.";
  const items = invoice.items || [];
  const previewItemSettingColumns = itemSettingColumns.filter(([key, , enabled]) =>
    key !== "size" && enabled,
  );
  const previewOptionalColumnCount = [
    columnSettings.category,
    columnSettings.code,
    columnSettings.hsn,
    columnSettings.description,
    columnSettings.discount,
  ].filter(Boolean).length;
  const columnsBeforeQuantity = 2
    + previewOptionalColumnCount
    + previewItemSettingColumns.length
    + enabledCustomFields.length
    + (columnSettings.size ? 2 : 0);
  const formatPreviewCell = (value) =>
    value === "" || value === null || value === undefined ? "—" : value;
  const calculatedSubtotal = items.reduce(
    (sum, item) => sum + (Number(item.qty) || 0) * (Number(item.price) || 0),
    0,
  );
  const calculatedTax = items.reduce((sum, item) => {
    const taxable = (Number(item.qty) || 0) * (Number(item.price) || 0);
    return sum + (Number(item.taxAmt) || taxable * ((Number(item.taxPct) || 0) / 100));
  }, 0);
  const subtotal = Number(invoice.subTotal) || calculatedSubtotal;
  const taxTotal = Number(invoice.taxTotal) || calculatedTax;
  const invoiceTotal = Number(invoice.total) || subtotal + taxTotal;
  const received = Number(invoice.paid ?? invoice.received) || 0;
  const roundOff = Number(invoice.roundOffAmount) || invoiceTotal - subtotal - taxTotal;
  const isInterState = Boolean(
    business?.address?.state &&
    invoice.stateOfSupply &&
    business.address.state.trim().toLowerCase() !== invoice.stateOfSupply.trim().toLowerCase(),
  );
  const taxRows = items.reduce((summary, item) => {
    const rate = Number(item.taxPct) || 0;
    const taxable = (Number(item.qty) || 0) * (Number(item.price) || 0);
    const key = `${item.hsn || "—"}:${rate}`;
    const current = summary.get(key) || { hsn: item.hsn || "—", rate, taxable: 0, tax: 0 };
    current.taxable += taxable;
    current.tax += Number(item.taxAmt) || taxable * rate / 100;
    summary.set(key, current);
    return summary;
  }, new Map());
  const message = `${documentLabel} #${invoice.number}\nParty: ${invoice.partyName || invoice.customer || "Customer"}\nTotal: ${formatCurrency(invoiceTotal)}`;

  const printInvoice = (thermal = false) => {
    setThermalPrint(thermal);
    window.setTimeout(() => window.print(), 50);
  };

  const shareMessage = async () => {
    if (!navigator.share) {
      notify("Sharing is not supported", "Use WhatsApp or email to share this invoice.");
      return;
    }
    try {
      await navigator.share({ title: `${documentLabel} #${invoice.number}`, text: message });
    } catch (error) {
      if (error.name !== "AbortError") notify("Could not share invoice", error.message);
    }
  };

  return (
    <div className={`invoice-preview-overlay${thermalPrint ? " thermal-print" : ""}`} role="dialog" aria-modal="true" aria-label={`${documentLabel} preview`}>
      <div className="invoice-preview-dialog">
        <header className="invoice-preview-toolbar">
          <h2>{documentLabel} Preview</h2>
          <label className="invoice-preview-theme">
            Theme
            <select value={theme} onChange={(event) => onThemeChange(event.target.value)} aria-label="Invoice theme">
              {invoiceThemes.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
          </label>
          <button type="button" className="invoice-preview-close" aria-label="Close preview" onClick={() => onSaveClose(null, theme)}>
            <X size={19} />
          </button>
        </header>
        <div className="invoice-preview-layout">
        <main className="invoice-preview-main">
          <article className={`invoice-preview-paper theme-${theme}`}>
            <h1>{previewHeading}</h1>
            <div className="invoice-preview-company">
              {business?.logoUrl
                ? <img src={business.logoUrl} alt={`${business.name || "Business"} logo`} />
                : <div className="invoice-preview-logo">LOGO</div>}
              <div>
                <h2>{business?.name || "Your Business Name"}</h2>
                {business?.phone && <p>Phone: {business.phone}</p>}
                {business?.email && <p>Email: {business.email}</p>}
                {business?.gstin && <p>GSTIN: {business.gstin}</p>}
                {business?.address && (
                  <p>{[business.address.line1, business.address.city, business.address.state, business.address.pincode].filter(Boolean).join(", ")}</p>
                )}
              </div>
            </div>
            <div className="invoice-preview-parties">
              <section>
                <strong>{isDeliveryChallan ? "Delivery Challan For:" : "Bill To:"}</strong>
                <span>{isDeliveryChallan ? invoice.partyName || invoice.customer || "Customer" : invoice.billingName || invoice.partyName || invoice.customer || "Customer"}</span>
                {!isDeliveryChallan && invoice.billingAddress && <span>{invoice.billingAddress}</span>}
                {invoice.phone && <span>{invoice.phone}</span>}
              </section>
              <section>
                <strong>{detailsHeading}:</strong>
                <span>{numberHeading} {invoice.number}</span>
                <span>Date: {formatInvoiceDate(invoice.date)}</span>
                {invoice.stateOfSupply && <span>State of supply: {invoice.stateOfSupply}</span>}
              </section>
            </div>
            <table className="invoice-preview-items">
              <thead>
                <tr>
                  <th>#</th>
                  {columnSettings.category && <th className="invoice-preview-left">Category</th>}
                  {columnSettings.code && <th className="invoice-preview-left">Item Code</th>}
                  <th className="invoice-preview-left">Item name</th>
                  {columnSettings.size && <th>Size</th>}
                  {columnSettings.size && <th>Calculated Size</th>}
                  {columnSettings.hsn && <th>HSN/SAC</th>}
                  {columnSettings.description && <th>Description</th>}
                  {columnSettings.discount && <th>Discount</th>}
                  {previewItemSettingColumns.map(([key, label]) => <th key={key}>{label}</th>)}
                  {enabledCustomFields.map((field) => <th key={field.key}>{field.name}</th>)}
                  <th>Quantity</th>
                  <th>Unit</th>
                  <th>Price/Unit</th>
                  <th>GST</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) => {
                  const amount = Number(item.amount) || (Number(item.qty) || 0) * (Number(item.price) || 0) * (1 + (Number(item.taxPct) || 0) / 100);
                  return (
                    <tr key={`${item.name}-${index}`}>
                      <td>{index + 1}</td>
                      {columnSettings.category && <td className="invoice-preview-left">{item.category || "—"}</td>}
                      {columnSettings.code && <td className="invoice-preview-left">{item.code || "—"}</td>}
                      <td className="invoice-preview-left">{item.name}</td>
                      {columnSettings.size && <td>{item.size || "—"}</td>}
                      {columnSettings.size && <td>{calculateSizeExpression(item.size) || "—"}</td>}
                      {columnSettings.hsn && <td>{item.hsn || "—"}</td>}
                      {columnSettings.description && <td>{item.description || "—"}</td>}
                      {columnSettings.discount && <td>{item.discount || "—"}</td>}
                      {previewItemSettingColumns.map(([key]) => <td key={key}>{formatPreviewCell(item[key])}</td>)}
                      {enabledCustomFields.map((field) => <td key={field.key}>{formatPreviewCell(item.customFields?.[field.key])}</td>)}
                      <td>{item.qty}</td>
                      <td>{item.unit || "NONE"}</td>
                      <td>{formatCurrency(item.price, true)}</td>
                      <td>{Number(item.taxPct) || 0}%</td>
                      <td>{formatCurrency(amount, true)}</td>
                    </tr>
                  );
                })}
                <tr className="invoice-preview-total-row">
                  <td colSpan={columnsBeforeQuantity}><strong>Total</strong></td>
                  <td>{items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0)}</td>
                  <td />
                  <td />
                  <td>{formatCurrency(taxTotal, true)}</td>
                  <td>{formatCurrency(invoiceTotal, true)}</td>
                </tr>
              </tbody>
            </table>
            <div className="invoice-preview-summary">
              <section className="invoice-tax-summary">
                <strong>Tax Summary:</strong>
                <table>
                  <thead><tr><th rowSpan="2">HSN/SAC</th><th rowSpan="2">Taxable amount</th><th colSpan={isInterState ? 2 : 4}>{isInterState ? "IGST" : "CGST / SGST"}</th><th rowSpan="2">Total Tax</th></tr><tr>{isInterState ? <><th>Rate</th><th>Amount</th></> : <><th>CGST Rate</th><th>Amt</th><th>SGST Rate</th><th>Amt</th></>}</tr></thead>
                  <tbody>
                    {[...taxRows.values()].map((row) => (
                      <tr key={`${row.hsn}-${row.rate}`}>
                        <td>{row.hsn}</td><td>{formatCurrency(row.taxable, true)}</td>
                        {isInterState
                          ? <><td>{row.rate}%</td><td>{formatCurrency(row.tax, true)}</td></>
                          : <><td>{row.rate / 2}%</td><td>{formatCurrency(row.tax / 2, true)}</td><td>{row.rate / 2}%</td><td>{formatCurrency(row.tax / 2, true)}</td></>}
                        <td>{formatCurrency(row.tax, true)}</td>
                      </tr>
                    ))}
                    <tr><th colSpan={isInterState ? 1 : 1}>TOTAL</th><td>{formatCurrency(subtotal, true)}</td><td colSpan={isInterState ? 2 : 4} /><th>{formatCurrency(taxTotal, true)}</th></tr>
                  </tbody>
                </table>
              </section>
              <section className="invoice-total-summary">
                <div><span>Sub Total</span><strong>{formatCurrency(subtotal, true)}</strong></div>
                <div><span>Round Off</span><strong>{formatCurrency(roundOff, true)}</strong></div>
                <div className="invoice-grand-total"><span>Total</span><strong>{formatCurrency(invoiceTotal, true)}</strong></div>
                <strong className="invoice-amount-words">
                  {isEstimate ? "Estimate" : isProforma ? "Proforma" : "Invoice"} Amount in Words:
                  <span>{amountInWords(invoiceTotal)}</span>
                </strong>
                {!isQuotation && !isDeliveryChallan && <div><span>Received</span><strong>{formatCurrency(received, true)}</strong></div>}
                {!isDeliveryChallan && <div><span>Balance</span><strong>{formatCurrency(calculateBalance(invoiceTotal, received), true)}</strong></div>}
              </section>
            </div>
            {invoice.terms && <section className="invoice-preview-terms"><strong>{invoice.termsTitle || "Terms & Conditions"}:</strong><p>{invoice.terms}</p></section>}
            {invoice.bankDetails && (
              <section className="invoice-preview-bank-details">
                <strong>Payment Bank Details:</strong>
                <div>
                  {invoice.bankDetails.accountHolderName && <span>Account Holder: {invoice.bankDetails.accountHolderName}</span>}
                  {invoice.bankDetails.bankName && <span>Bank: {invoice.bankDetails.bankName}</span>}
                  {invoice.bankDetails.accountNumber && <span>Account No.: {invoice.bankDetails.accountNumber}</span>}
                  {invoice.bankDetails.ifscCode && <span>IFSC: {invoice.bankDetails.ifscCode}</span>}
                  {invoice.bankDetails.upiId && <span>UPI ID: {invoice.bankDetails.upiId}</span>}
                </div>
              </section>
            )}
            <footer className="invoice-preview-signature">
              <strong>For {business?.name || "Your Business Name"}:</strong>
              {business?.signatureUrl && <img src={business.signatureUrl} alt="Authorized signature" />}
              <span>Authorized Signatory</span>
            </footer>
          </article>
        </main>
        <aside className="invoice-preview-actions">
          <button type="button" onClick={() => printInvoice(false)}><Eye size={18} /> Open PDF</button>
          <button type="button" onClick={() => printInvoice(false)}><Printer size={18} /> Print</button>
          <button type="button" onClick={() => printInvoice(false)}><Download size={18} /> Save PDF</button>
          <button type="button" onClick={() => shareViaEmail(`${documentLabel} #${invoice.number}`, `${message}\n\nAttach the PDF after saving it from this preview.`)}><Mail size={18} /> Email PDF</button>
          <button type="button" onClick={() => shareViaWhatsApp(message)}><MessageCircle size={18} /> WhatsApp</button>
          <button type="button" onClick={shareMessage}><MessageCircle size={18} /> Share</button>
          <label><input type="checkbox" checked={doNotShowAgain} onChange={(event) => setDoNotShowAgain(event.target.checked)} /> Do not show invoice preview again</label>
          <button
            type="button"
            className="invoice-preview-save"
            onClick={() => onSaveClose(doNotShowAgain, theme)}
          >
            {saved ? "Close" : "Save & Close"}
          </button>
        </aside>
      </div>
      </div>
    </div>
  );
}

function InvoiceHistoryModal({ invoice, onClose, documentLabel = "Invoice" }) {
  return (
    <div className="sales-payment-overlay" role="dialog" aria-modal="true" aria-labelledby="invoice-history-title">
      <section className="invoice-history-dialog">
        <button type="button" className="sales-payment-close" aria-label="Close history" onClick={onClose}><X size={18} /></button>
        <h2 id="invoice-history-title">{documentLabel} History</h2>
        <p>{documentLabel} #{invoice.number}</p>
        <dl>
          <div><dt>Status</dt><dd>{invoice.status || "Open"}</dd></div>
          <div><dt>Created</dt><dd>{invoice.createdAt ? new Date(invoice.createdAt).toLocaleString("en-IN") : "Not available"}</dd></div>
          <div><dt>Last updated</dt><dd>{invoice.updatedAt ? new Date(invoice.updatedAt).toLocaleString("en-IN") : "Not available"}</dd></div>
        </dl>
        <p className="invoice-history-note">Detailed field-by-field changes are not recorded yet.</p>
        <button type="button" className="sales-add-button" onClick={onClose}>Close</button>
      </section>
    </div>
  );
}

function InvoiceSettingsModal({ theme, showPreview, onThemeChange, onShowPreviewChange, onSave, onClose }) {
  return (
    <div className="sales-payment-overlay" role="dialog" aria-modal="true" aria-labelledby="invoice-settings-title">
      <section className="invoice-history-dialog">
        <button type="button" className="sales-payment-close" aria-label="Close settings" onClick={onClose}><X size={18} /></button>
        <h2 id="invoice-settings-title">Invoice Settings</h2>
        <label className="invoice-settings-field">
          Invoice theme
          <select value={theme} onChange={(event) => onThemeChange(event.target.value)}>
            {invoiceThemes.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
          </select>
        </label>
        <label className="invoice-settings-checkbox">
          <input type="checkbox" checked={showPreview} onChange={(event) => onShowPreviewChange(event.target.checked)} />
          Show invoice preview after saving
        </label>
        <button type="button" className="sales-add-button" onClick={onSave}>Save Settings</button>
      </section>
    </div>
  );
}

export default function SalesPage({ kind = "sale" }) {
  const { confirm, dialog } = useConfirmDialog();
  const navigate = useNavigate();
  const { globalSearch = "" } = useOutletContext();
  const business = useBusinessProfile();
  const isProforma = kind === "proforma";
  const isEstimate = kind === "estimate";
  const isQuotation = isProforma || isEstimate;
  const documentType = kind === "proforma" ? "proforma-invoice" : kind === "estimate" ? "estimate-quotation" : "sale-invoice";
  const [invoiceState, setInvoiceState] = useState({ invoices: [], error: "" });
  const [period, setPeriod] = useState("This Month");
  const [firm, setFirm] = useState("All Firms");
  const [tableSearch, setTableSearch] = useState("");
  const [tableSearchOpen, setTableSearchOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [openEstimateFilter, setOpenEstimateFilter] = useState(null);
  const [estimateFilters, setEstimateFilters] = useState({
    amount: { min: 0, max: null },
    balance: { min: 0, max: null },
    status: [],
  });
  const [draftEstimateFilters, setDraftEstimateFilters] = useState({
    amount: { min: 0, max: null },
    balance: { min: 0, max: null },
    status: [],
  });
  const [customStart, setCustomStart] = useState(asDateInputValue(getRange("This Month").start));
  const [customEnd, setCustomEnd] = useState(asDateInputValue(getRange("This Month").end));
  const [periodOpen, setPeriodOpen] = useState(false);
  const [activeInvoiceMenu, setActiveInvoiceMenu] = useState("");
  const [invoiceMenuType, setInvoiceMenuType] = useState("actions");
  const [invoiceMenuPosition, setInvoiceMenuPosition] = useState(null);
  const [previewInvoice, setPreviewInvoice] = useState(null);
  const [printingInvoiceList, setPrintingInvoiceList] = useState(false);
  const [receivePaymentInvoice, setReceivePaymentInvoice] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentType, setPaymentType] = useState("Cash");
  const [bankAccounts, setBankAccounts] = useState([]);
  const [bankAccountId, setBankAccountId] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [paymentSaving, setPaymentSaving] = useState(false);
  const [paymentTypes, setPaymentTypes] = useState(["Cash", "UPI", "Bank Transfer", "Cheque", "Other"]);
  const [newPaymentType, setNewPaymentType] = useState("");
  const [addPaymentTypeOpen, setAddPaymentTypeOpen] = useState(false);
  const [paymentDate, setPaymentDate] = useState(asDateInputValue(new Date()));
  const [paymentDescription, setPaymentDescription] = useState("");
  const [paymentDescriptionOpen, setPaymentDescriptionOpen] = useState(false);
  const [paymentLinked, setPaymentLinked] = useState(true);
  const [paymentShareOpen, setPaymentShareOpen] = useState(false);
  const [paymentAttachmentName, setPaymentAttachmentName] = useState("");
  const [historyInvoice, setHistoryInvoice] = useState(null);
  const [invoiceSettingsOpen, setInvoiceSettingsOpen] = useState(false);
  const [showPreviewAfterSave, setShowPreviewAfterSave] = useState(() => !readPreviewPreference());
  const periodWrapRef = useRef(null);
  const estimateFilterPopoverRef = useRef(null);
  const invoiceMenuRef = useRef(null);
  const invoiceMenuTriggerRef = useRef(null);
  const [theme, setTheme] = useState(readInvoiceTheme);
  const allInvoicesLabel = isProforma
    ? "All Proforma Invoices"
    : isEstimate ? "All Estimates" : "All Sale Invoices";
  const addButtonLabel = isProforma ? "Add Proforma" : isEstimate ? "Add Estimate" : "Add Sale";
  const openNewSale = () => navigate(
    isProforma ? "/proforma/add" : isEstimate ? "/estimate/add" : "/sale/add",
  );
  const loadInvoices = useCallback(async (signal) => {
    const result = await listSalesDocuments(documentType, { limit: 200 }, signal);
    return result.data.map((document) => {
      const received = Number(document.paid ?? document.received) || 0;
      return {
        ...document,
        customer: document.partyName || "",
        received,
        balance: calculateBalance(document.total, received),
        date: String(document.date || "").slice(0, 10),
        firm: "",
      };
    });
  }, [documentType]);

  useEffect(() => {
    if (!periodOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!periodWrapRef.current?.contains(event.target)) setPeriodOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setPeriodOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [periodOpen]);

  useEffect(() => {
    if (!openEstimateFilter) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!estimateFilterPopoverRef.current?.contains(event.target)) {
        setOpenEstimateFilter(null);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setOpenEstimateFilter(null);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [openEstimateFilter]);

  useEffect(() => {
    if (!activeInvoiceMenu) return undefined;
    const closeOnOutsideClick = (event) => {
      if (
        !invoiceMenuRef.current?.contains(event.target) &&
        !invoiceMenuTriggerRef.current?.contains(event.target)
      ) {
        setActiveInvoiceMenu("");
        setInvoiceMenuPosition(null);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setActiveInvoiceMenu("");
        setInvoiceMenuPosition(null);
      }
    };
    const closeOnResize = () => {
      setActiveInvoiceMenu("");
      setInvoiceMenuPosition(null);
    };
    const closeOnScroll = (event) => {
      if (!invoiceMenuRef.current?.contains(event.target)) {
        setActiveInvoiceMenu("");
        setInvoiceMenuPosition(null);
      }
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("scroll", closeOnScroll, true);
    window.addEventListener("resize", closeOnResize);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("scroll", closeOnScroll, true);
      window.removeEventListener("resize", closeOnResize);
    };
  }, [activeInvoiceMenu]);

  useEffect(() => {
    const controller = new AbortController();
    loadInvoices(controller.signal)
      .then((invoices) => setInvoiceState({ invoices, error: "" }))
      .catch((error) => {
        if (error.name !== "AbortError") setInvoiceState((previous) => ({ ...previous, error: error.message }));
      });
    return () => controller.abort();
  }, [loadInvoices]);

  useEffect(() => {
    if (!receivePaymentInvoice) return undefined;
    const controller = new AbortController();
    Promise.all([
      listFinanceRecords("payment-types", { limit: 100 }, controller.signal),
      listFinanceRecords("bank-accounts", { limit: 200 }, controller.signal),
    ])
      .then(([typeResult, bankResult]) => {
        const savedTypes = typeResult.data.map((entry) => entry.name).filter(Boolean);
        setPaymentTypes([...new Set(["Cash", "UPI", "Bank Transfer", "Cheque", "Other", ...savedTypes])]);
        setBankAccounts(bankResult.data);
      })
      .catch((error) => {
        if (error.name !== "AbortError") setPaymentError(error.message);
      });
    return () => controller.abort();
  }, [receivePaymentInvoice]);

  const refreshInvoices = async () => {
    try {
      setInvoiceState({ invoices: await loadInvoices(), error: "" });
    } catch (error) {
      setInvoiceState((previous) => ({ ...previous, error: error.message }));
    }
  };

  const toggleEstimateFilter = (filterName) => {
    if (openEstimateFilter === filterName) {
      setOpenEstimateFilter(null);
      return;
    }
    setDraftEstimateFilters({
      amount: { ...estimateFilters.amount },
      balance: { ...estimateFilters.balance },
      status: [...estimateFilters.status],
    });
    setOpenEstimateFilter(filterName);
  };

  const applyEstimateFilter = (filterName, value) => {
    setEstimateFilters((current) => ({ ...current, [filterName]: value }));
    setOpenEstimateFilter(null);
  };

  const clearEstimateFilter = (filterName) => {
    const value = filterName === "status" ? [] : { min: 0, max: null };
    setDraftEstimateFilters((current) => ({ ...current, [filterName]: value }));
    applyEstimateFilter(filterName, value);
  };

  const printInvoiceList = () => {
    setPrintingInvoiceList(true);
    window.setTimeout(() => {
      window.print();
      setPrintingInvoiceList(false);
    }, 50);
  };

  const saveInvoiceSettings = () => {
    try {
      window.localStorage.setItem(invoiceThemeKey, theme);
      window.localStorage.setItem(previewPreferenceKey, String(!showPreviewAfterSave));
      setInvoiceSettingsOpen(false);
    } catch (error) {
      notify("Invoice settings could not be saved", error.message);
    }
  };

  const invoices = invoiceState.invoices;
  const estimateFilterRangeMax = useMemo(() => {
    const largestValue = invoices.reduce((largest, invoice) => {
      const amount = Number(invoice.total) || 0;
      const balance = calculateBalance(amount, invoice.received);
      return Math.max(largest, amount, balance);
    }, 0);
    return Math.max(5_000_000, Math.ceil(largestValue / 1_000_000) * 1_000_000);
  }, [invoices]);
  const isEstimateRangeFilterActive = (filterName) => {
    const range = estimateFilters[filterName];
    return range.min > 0 || range.max !== null;
  };
  const firms = useMemo(
    () => ["All Firms", ...new Set(invoices.map((invoice) => invoice.firm).filter(Boolean))],
    [invoices],
  );
  const filteredInvoices = useMemo(() => {
    const searchTerms = [globalSearch, isEstimate ? tableSearch : ""]
      .map((term) => String(term).trim().toLowerCase())
      .filter(Boolean);
    let start;
    let end;
    if (period === "Custom") {
      start = toLocalDate(customStart);
      end = toLocalDate(customEnd);
    } else if (period !== allInvoicesLabel) {
      ({ start, end } = getRange(period));
    }

    const matchingInvoices = invoices.filter((invoice) => {
      const date = toLocalDate(invoice.date);
      const searchableText = `${invoice.number} ${invoice.customer} ${invoice.paymentMode || ""}`.toLowerCase();
      const matchesSearch = searchTerms.every((term) => searchableText.includes(term));
      const amount = Number(invoice.total) || 0;
      const balance = calculateBalance(amount, invoice.received);
      const status = getEstimateStatusFilterValue(invoice.status);
      const matchesEstimateFilters = !isEstimate || (
        amount >= estimateFilters.amount.min &&
        (estimateFilters.amount.max === null || amount <= estimateFilters.amount.max) &&
        balance >= estimateFilters.balance.min &&
        (estimateFilters.balance.max === null || balance <= estimateFilters.balance.max) &&
        (!estimateFilters.status.length || estimateFilters.status.includes(status))
      );
      return (
        matchesSearch &&
        matchesEstimateFilters &&
        (firm === "All Firms" || invoice.firm === firm) &&
        (!start || (date && date >= start)) &&
        (!end || (date && date <= end))
      );
    });
    return matchingInvoices.sort((first, second) => {
      const firstCreatedAt = Date.parse(first.createdAt || "") || 0;
      const secondCreatedAt = Date.parse(second.createdAt || "") || 0;
      if (firstCreatedAt !== secondCreatedAt) return secondCreatedAt - firstCreatedAt;

      const firstDate = Date.parse(first.date || "") || 0;
      const secondDate = Date.parse(second.date || "") || 0;
      if (firstDate !== secondDate) return secondDate - firstDate;

      return (Number(second.number) || 0) - (Number(first.number) || 0);
    });
  }, [allInvoicesLabel, customEnd, customStart, estimateFilters, firm, globalSearch, invoices, isEstimate, period, tableSearch]);
  const pageSize = 10;
  const totalPages = Math.ceil(filteredInvoices.length / pageSize);
  const paginatedInvoices = filteredInvoices.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  useEffect(() => {
    setCurrentPage(1);
  }, [customEnd, customStart, estimateFilters, firm, globalSearch, period, tableSearch]);
  useEffect(() => {
    setCurrentPage((page) => Math.min(page, Math.max(totalPages, 1)));
  }, [totalPages]);
  const totals = filteredInvoices.reduce(
    (result, invoice) => invoice.status === "cancelled" ? result : ({
      amount: result.amount + (Number(invoice.total) || 0),
      received: result.received + (Number(invoice.received) || 0),
      balance: result.balance + calculateBalance(invoice.total, invoice.received),
    }),
    { amount: 0, received: 0, balance: 0 },
  );

  const openInvoiceEditor = (invoice, duplicate = false) => {
    setActiveInvoiceMenu("");
    setInvoiceMenuPosition(null);
    navigate(isProforma ? "/proforma/add" : isEstimate ? "/estimate/add" : "/sale/add", {
      state: duplicate ? { duplicateDocument: invoice } : { editDocument: invoice },
    });
  };

  const toggleInvoiceMenu = (event, invoiceId, menuType = "actions") => {
    if (activeInvoiceMenu === invoiceId && invoiceMenuType === menuType) {
      setActiveInvoiceMenu("");
      setInvoiceMenuPosition(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const menuWidth = 205;
    const menuHeight = Math.min(460, window.innerHeight * 0.7);
    const top = rect.bottom + menuHeight <= window.innerHeight - 8
      ? rect.bottom + 4
      : Math.max(8, rect.top - menuHeight - 4);
    const left = Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8));
    invoiceMenuTriggerRef.current = event.currentTarget;
    setInvoiceMenuType(menuType);
    setInvoiceMenuPosition({ top, left });
    setActiveInvoiceMenu(invoiceId);
  };

  const runInvoiceAction = async (action, invoice) => {
    setActiveInvoiceMenu("");
    setInvoiceMenuPosition(null);
    if (action === "edit" || action === "duplicate") {
      openInvoiceEditor(invoice, action === "duplicate");
      return;
    }
    if (action === "preview" || action === "pdf" || action === "print") {
      setPreviewInvoice(invoice);
      return;
    }
    if (action === "receive") {
      setReceivePaymentInvoice(invoice);
      setPaymentAmount(String(calculateBalance(invoice.total, invoice.received)));
      setPaymentType("Cash");
      setBankAccountId("");
      setPaymentError("");
      setPaymentDate(asDateInputValue(new Date()));
      setPaymentDescription("");
      setPaymentDescriptionOpen(false);
      setPaymentLinked(true);
      setPaymentShareOpen(false);
      setPaymentAttachmentName("");
      setAddPaymentTypeOpen(false);
      return;
    }
    if (action === "e-invoice") {
      notify("GST e-Invoice provider required", "Connect an authorized IRP/GSP provider to generate an official IRN. No e-Invoice has been filed.");
      return;
    }
    if (action === "delivery-challan") {
      navigate("/delivery-challan/add", { state: { sourceInvoice: invoice } });
      return;
    }
    if (action === "history") {
      setHistoryInvoice(invoice);
      return;
    }
    if (action === "cancel") {
      if (!await confirm({
        title: "Cancel Sale Invoice?",
        message: `Cancel invoice #${invoice.number}? This will reverse its stock and party-balance effects.`,
        confirmLabel: "Cancel invoice",
        destructive: true,
      })) return;
      try {
        await cancelSalesDocument(documentType, invoice.id);
        notify("Invoice cancelled", `Sale Invoice #${invoice.number} was cancelled.`);
        await refreshInvoices();
      } catch (error) {
        setInvoiceState((previous) => ({ ...previous, error: error.message }));
      }
      return;
    }
    if (action === "delete") {
      if (!await confirm({
        title: "Delete Sale Invoice?",
        message: `Delete invoice #${invoice.number}? This cannot be undone.`,
        confirmLabel: "Delete invoice",
        destructive: true,
      })) return;
      try {
        await deleteSalesDocument(documentType, invoice.id);
        await refreshInvoices();
      } catch (error) {
        setInvoiceState((previous) => ({ ...previous, error: error.message }));
      }
      return;
    }
    if (action === "return") {
      if (!await confirm({
        title: "Create Credit Note?",
        message: `Convert sale invoice #${invoice.number} to a credit note?`,
        confirmLabel: "Create credit note",
      })) return;
      try {
        const creditNote = await convertSalesDocument(documentType, invoice.id, "credit-note");
        notify("Return created", `Credit Note #${creditNote.number} was created.`);
        await refreshInvoices();
      } catch (error) {
        setInvoiceState((previous) => ({ ...previous, error: error.message }));
      }
      return;
    }
    if (action === "convert-sale") {
      try {
        const saleInvoice = await convertSalesDocument(documentType, invoice.id, "sale-invoice");
        notify("Estimate converted", `Sale Invoice #${saleInvoice.number} was created.`);
        navigate("/sale-invoice");
      } catch (error) {
        setInvoiceState((previous) => ({ ...previous, error: error.message }));
      }
      return;
    }
    if (action === "convert-sale-order") {
      try {
        const storedOrders = window.localStorage.getItem(SALE_ORDERS_STORAGE_KEY);
        const orders = storedOrders ? JSON.parse(storedOrders) : [];
        if (!Array.isArray(orders)) throw new Error("Saved sale order data is invalid.");
        const number = orders.reduce(
          (largest, order) => Math.max(largest, Number(order.number) || 0),
          0,
        ) + 1;
        const orderDate = invoice.date || asDateInputValue(new Date());
        const order = {
          id: `sale-order-${number}`,
          number,
          party: invoice.partyName || invoice.customer || "",
          phone: invoice.phone || "",
          orderDate,
          dueDate: invoice.dueDate || orderDate,
          stateOfSupply: invoice.stateOfSupply || "",
          paymentType: invoice.paymentMode || "Cash",
          description: invoice.description || "",
          terms: invoice.terms || "",
          total: Number(invoice.total) || 0,
          items: (invoice.items || []).map((item) => ({
            category: item.category || "ALL",
            code: item.code || "",
            item: item.name || item.item || "",
            hsn: item.hsn || "",
            description: item.description || "",
            size: item.size == null ? "" : String(item.size),
            expiry: "",
            qty: String(item.qty ?? ""),
            unit: item.unit || "NONE",
            price: String(item.price ?? ""),
            tax: String(item.taxPct ?? item.tax ?? "0"),
          })),
        };
        window.localStorage.setItem(
          SALE_ORDERS_STORAGE_KEY,
          JSON.stringify([order, ...orders]),
        );
        notify("Sale order created", `Sale Order #${number} was created.`);
        navigate("/sale-order");
      } catch (error) {
        setInvoiceState((previous) => ({ ...previous, error: error.message }));
      }
      return;
    }
    notify("Action not available", "This action needs an integration that is not configured yet.");
  };

  const requestPaymentClose = async () => {
    if (paymentSaving) return;
    if (await confirm({
      title: "Discard Payment?",
      message: "Your unsaved payment details will be lost.",
      confirmLabel: "Discard payment",
      destructive: true,
    })) {
      setReceivePaymentInvoice(null);
    }
  };

  const savePayment = async (event) => {
    event.preventDefault();
    const amount = Number(paymentAmount);
    const balance = calculateBalance(receivePaymentInvoice?.total, receivePaymentInvoice?.received);
    if (!receivePaymentInvoice?.partyId) {
      setPaymentError("This invoice does not have a linked customer.");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0 || amount > balance) {
      setPaymentError(`Enter an amount greater than zero and no more than ${formatCurrency(balance)}.`);
      return;
    }
    if (paymentType !== "Cash" && !bankAccountId) {
      setPaymentError("Select a bank account for this payment type.");
      return;
    }
    setPaymentSaving(true);
    setPaymentError("");
    try {
      await createFinanceRecord("payment-in", {
        partyId: receivePaymentInvoice.partyId,
        partyName: receivePaymentInvoice.partyName,
        amount,
        date: paymentDate,
        paymentType,
        bankAccountId: paymentType === "Cash" ? undefined : bankAccountId,
        description: paymentDescription.trim(),
        ...(paymentLinked ? { allocations: [{ slug: documentType, docId: receivePaymentInvoice.id, amount }] } : {}),
      });
      setReceivePaymentInvoice(null);
      await refreshInvoices();
    } catch (error) {
      setPaymentError(error.message);
    } finally {
      setPaymentSaving(false);
    }
  };

  const addPaymentType = async () => {
    const name = newPaymentType.trim();
    if (!name) return;
    const existing = paymentTypes.find((type) => type.toLowerCase() === name.toLowerCase());
    if (existing) {
      setPaymentType(existing);
      setNewPaymentType("");
      setAddPaymentTypeOpen(false);
      return;
    }
    try {
      const savedType = await createFinanceRecord("payment-types", { name });
      const savedName = savedType.name || name;
      setPaymentTypes((current) => [...current, savedName]);
      setPaymentType(savedName);
      setNewPaymentType("");
      setAddPaymentTypeOpen(false);
      setPaymentError("");
    } catch (error) {
      setPaymentError(error.message);
    }
  };

  const closePreview = (hideAgain, selectedTheme) => {
    if (hideAgain === null) {
      setPreviewInvoice(null);
      return;
    }
    try {
      window.localStorage.setItem(invoiceThemeKey, selectedTheme);
      window.localStorage.setItem(previewPreferenceKey, String(hideAgain));
      setTheme(selectedTheme);
      setPreviewInvoice(null);
    } catch (error) {
      notify("Preview preferences could not be saved", error.message);
    }
  };
  const paymentBalanceDue = Number(
    calculateBalance(receivePaymentInvoice?.total, receivePaymentInvoice?.received),
  );
  const remainingPaymentBalance = Math.max(0, paymentBalanceDue - (Number(paymentAmount) || 0));
  const paymentShareMessage = `Payment-In for Sale Invoice #${receivePaymentInvoice?.number}\nParty: ${receivePaymentInvoice?.partyName || "Customer"}\nDate: ${paymentDate}\nReceived: ${formatCurrency(paymentAmount)}`;
  const sharePayment = async () => {
    setPaymentShareOpen(false);
    try {
      await shareViaDevice(`Payment-In for Invoice #${receivePaymentInvoice?.number}`, paymentShareMessage);
    } catch (error) {
      if (error.name !== "AbortError") notify("Could not share payment", error.message);
    }
  };

  return (
    <section className={`sales-list-page${printingInvoiceList ? " printing-invoices" : ""}`}>
      {dialog}
      <header className="sales-list-heading">
        <div className="sales-title-wrap">
          <h1>{isProforma ? "Proforma Invoice" : isEstimate ? "Estimate/Quotation" : "Sale Invoices"}</h1>
          <ChevronDown size={18} aria-hidden="true" />
        </div>
        <button type="button" className="sales-add-button" onClick={openNewSale}>
          <Plus size={16} /> {addButtonLabel}
        </button>
        <button type="button" className="sales-icon-button" aria-label={isQuotation ? "Print quotations" : "Print invoices"} onClick={printInvoiceList}><Printer size={18} /></button>
        {!isQuotation && (
          <button
            type="button"
            className="sales-settings-button"
            aria-label="Sales invoice settings"
            title="Sales invoice settings"
            onClick={() => setInvoiceSettingsOpen(true)}
          >
            <Settings size={19} />
          </button>
        )}
      </header>

      <div className="sales-filter-bar">
        <span className="sales-filter-label">Filter by:</span>
        <div className="sales-period-wrap" ref={periodWrapRef}>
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

      <section className="sales-summary-panel" aria-label={isQuotation ? "Quotation totals" : "Sales totals"}>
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
              Balance: <b>{formatCurrency(totals.balance)}</b>
            </p>
          )}
        </div>
      </section>

      <section className={`sales-transactions-panel${isEstimate ? " sales-transactions-panel-estimate" : ""}`}>
        {isEstimate && (
          <div className="sales-transactions-heading">
            <h2>Transactions</h2>
            <div className="sales-transactions-search">
              {tableSearchOpen && (
                <label className="sales-transactions-search-input">
                  <Search size={16} aria-hidden="true" />
                  <input
                    autoFocus
                    type="search"
                    aria-label="Search estimates"
                    placeholder="Search estimates"
                    value={tableSearch}
                    onChange={(event) => setTableSearch(event.target.value)}
                  />
                </label>
              )}
              <button
                type="button"
                className="sales-transactions-search-button"
                aria-label={tableSearchOpen ? "Close estimate search" : "Search estimates"}
                aria-expanded={tableSearchOpen}
                onClick={() => {
                  if (tableSearchOpen) setTableSearch("");
                  setTableSearchOpen((open) => !open);
                }}
              >
                {tableSearchOpen ? <X size={17} /> : <Search size={18} />}
              </button>
            </div>
          </div>
        )}
        {invoiceState.error && <p className="sales-storage-error" role="alert">{invoiceState.error}</p>}
        {filteredInvoices.length === 0 ? (
          <div className="sales-empty-state">
            <span className="sales-empty-illustration" aria-hidden="true">
              <ClipboardList size={58} strokeWidth={1.5} />
            </span>
            <h2>{isEstimate ? invoices.length > 0 ? "No estimates match your filters" : "No estimates to show" : isProforma ? "No proforma invoices to show" : "No invoices to show"}</h2>
            <p>
              {isEstimate && invoices.length > 0 && "Adjust or clear the search and column filters to see matching estimates."}
              {isEstimate && invoices.length === 0
                ? "You haven't created any estimates yet."
                : isProforma
                  ? "You haven't created any proforma invoices yet."
                  : !isEstimate && !isProforma ? "You haven't added any invoices yet." : null}
            </p>
            <button type="button" className="sales-add-button" onClick={openNewSale}>
              <Plus size={16} /> {addButtonLabel}
            </button>
          </div>
        ) : (
          <>
            <div className="sales-invoice-table-wrap">
              <table className={`sales-invoice-table${isEstimate ? " sales-invoice-table-estimate" : ""}`}>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>{isEstimate ? "Estimate No." : isProforma ? "Proforma No." : "Invoice No."}</th>
                    <th>Party Name</th>
                    {isEstimate ? (
                      <>
                        <th className={openEstimateFilter === "amount" ? "sales-estimate-filter-column is-open" : "sales-estimate-filter-column"}>
                          <div ref={openEstimateFilter === "amount" ? estimateFilterPopoverRef : null} className="sales-estimate-filter-header">
                            <span>Amount</span>
                            <button
                              type="button"
                              className={`sales-estimate-filter-button${isEstimateRangeFilterActive("amount") ? " is-active" : ""}`}
                              aria-label="Filter by amount"
                              aria-haspopup="dialog"
                              aria-expanded={openEstimateFilter === "amount"}
                              onClick={() => toggleEstimateFilter("amount")}
                            >
                              <Filter size={13} aria-hidden="true" />
                            </button>
                            {openEstimateFilter === "amount" && (
                              <EstimateRangeFilter
                                label="Price"
                                value={draftEstimateFilters.amount}
                                rangeMax={estimateFilterRangeMax}
                                onChange={(value) => setDraftEstimateFilters((current) => ({ ...current, amount: value }))}
                                onApply={(value) => applyEstimateFilter("amount", {
                                  ...value,
                                  max: value.max === null || value.max >= estimateFilterRangeMax ? null : value.max,
                                })}
                                onClear={() => clearEstimateFilter("amount")}
                                clearDisabled={draftEstimateFilters.amount.min === 0 && draftEstimateFilters.amount.max === null} />
                            )}
                          </div>
                        </th>
                        <th className={openEstimateFilter === "balance" ? "sales-estimate-filter-column is-open" : "sales-estimate-filter-column"}>
                          <div ref={openEstimateFilter === "balance" ? estimateFilterPopoverRef : null} className="sales-estimate-filter-header">
                            <span>Balance</span>
                            <button
                              type="button"
                              className={`sales-estimate-filter-button${isEstimateRangeFilterActive("balance") ? " is-active" : ""}`}
                              aria-label="Filter by balance"
                              aria-haspopup="dialog"
                              aria-expanded={openEstimateFilter === "balance"}
                              onClick={() => toggleEstimateFilter("balance")}
                            >
                              <Filter size={13} aria-hidden="true" />
                            </button>
                            {openEstimateFilter === "balance" && (
                              <EstimateRangeFilter
                                label="Price"
                                value={draftEstimateFilters.balance}
                                rangeMax={estimateFilterRangeMax}
                                onChange={(value) => setDraftEstimateFilters((current) => ({ ...current, balance: value }))}
                                onApply={(value) => applyEstimateFilter("balance", {
                                  ...value,
                                  max: value.max === null || value.max >= estimateFilterRangeMax ? null : value.max,
                                })}
                                onClear={() => clearEstimateFilter("balance")}
                                clearDisabled={draftEstimateFilters.balance.min === 0 && draftEstimateFilters.balance.max === null} />
                            )}
                          </div>
                        </th>
                        <th className={openEstimateFilter === "status" ? "sales-estimate-filter-column is-open" : "sales-estimate-filter-column"}>
                          <div ref={openEstimateFilter === "status" ? estimateFilterPopoverRef : null} className="sales-estimate-filter-header sales-estimate-filter-header-status">
                            <span>Status</span>
                            <button
                              type="button"
                              className={`sales-estimate-filter-button${estimateFilters.status.length ? " is-active" : ""}`}
                              aria-label="Filter by status"
                              aria-haspopup="dialog"
                              aria-expanded={openEstimateFilter === "status"}
                              onClick={() => toggleEstimateFilter("status")}
                            >
                              <Filter size={13} aria-hidden="true" />
                            </button>
                            {openEstimateFilter === "status" && (
                              <EstimateStatusFilter
                                value={draftEstimateFilters.status}
                                onChange={(value) => setDraftEstimateFilters((current) => ({ ...current, status: value }))}
                                onApply={() => applyEstimateFilter("status", [...draftEstimateFilters.status])}
                                onClear={() => clearEstimateFilter("status")}
                                clearDisabled={!draftEstimateFilters.status.length} />
                            )}
                          </div>
                        </th>
                      </>
                    ) : isQuotation ? (
                      <>
                        <th>Status</th>
                        <th>Amount</th>
                      </>
                    ) : (
                      <>
                        <th>Transaction</th>
                        <th>Payment Type</th>
                        <th>Amount</th>
                        <th>Balance</th>
                      </>
                    )}
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedInvoices.map((invoice) => (
                    <tr key={invoice.id}>
                      <td title={formatInvoiceDate(invoice.date)}>{formatInvoiceDate(invoice.date)}</td>
                      <td title={String(invoice.number)}>{invoice.number}</td>
                      <td title={invoice.customer || "—"}>{invoice.customer || "—"}</td>
                      {isEstimate ? (
                        <>
                          <td className="sales-estimate-amount-cell" title={formatCurrency(invoice.total, true)}>
                            {formatCurrency(invoice.total, true)}
                          </td>
                          <td
                            className="sales-estimate-amount-cell"
                            title={formatCurrency(calculateBalance(invoice.total, invoice.received), true)}
                          >
                            {formatCurrency(calculateBalance(invoice.total, invoice.received), true)}
                          </td>
                          <td className="sales-estimate-status-cell">
                            <span className={`sales-estimate-status${invoice.status === "cancelled" ? " is-cancelled" : invoice.status === "converted" ? " is-converted" : ""}`}>
                              {formatEstimateStatus(invoice.status)}
                            </span>
                          </td>
                        </>
                      ) : isQuotation ? (
                        <>
                          <td>{invoice.status === "cancelled" ? "Cancelled" : invoice.status || "Open"}</td>
                          <td>{formatCurrency(invoice.total)}</td>
                        </>
                      ) : (
                        <>
                          <td>{invoice.status === "cancelled" ? "Cancelled" : "Sale"}</td>
                          <td>{invoice.paymentMode || "Credit"}</td>
                          <td>{formatCurrency(invoice.total)}</td>
                          <td>{formatCurrency(calculateBalance(invoice.total, invoice.received))}</td>
                        </>
                      )}
                      <td className={`sales-row-menu-cell${isEstimate ? " sales-row-menu-cell-estimate" : ""}`}>
                        {isEstimate && (
                          <button
                            type="button"
                            className="sales-convert-button"
                            aria-label={`Convert estimate ${invoice.number}`}
                            aria-expanded={activeInvoiceMenu === invoice.id && invoiceMenuType === "convert"}
                            onClick={(event) => toggleInvoiceMenu(event, invoice.id, "convert")}
                          >
                            Convert <ChevronDown size={14} />
                          </button>
                        )}
                        <button type="button" className="sales-row-menu-button" aria-label={`Actions for ${isEstimate ? "estimate" : isProforma ? "proforma invoice" : "invoice"} ${invoice.number}`} aria-expanded={activeInvoiceMenu === invoice.id && invoiceMenuType === "actions"} onClick={(event) => toggleInvoiceMenu(event, invoice.id)}>
                          <MoreVertical size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div><footer className="sales-pagination" aria-label="Invoice pagination">
                <span>
                  Showing {filteredInvoices.length ? (currentPage - 1) * pageSize + 1 : 0}-{Math.min(currentPage * pageSize, filteredInvoices.length)} of {filteredInvoices.length}
                </span>
                <div>
                  <button type="button" disabled={currentPage === 1} onClick={() => setCurrentPage((page) => page - 1)}>
                    Previous
                  </button>
                  {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
                    <button
                      type="button"
                      className={page === currentPage ? "active" : ""}
                      aria-current={page === currentPage ? "page" : undefined}
                      key={page}
                      onClick={() => setCurrentPage(page)}
                    >
                      {page}
                    </button>
                  ))}
                  <button type="button" disabled={currentPage === totalPages || totalPages === 0} onClick={() => setCurrentPage((page) => page + 1)}>
                    Next
                  </button>
                </div>
            </footer>
          </>
        )}
      </section>
      {activeInvoiceMenu && invoiceMenuPosition && createPortal(
        <div
          ref={invoiceMenuRef}
          className="sales-row-menu"
          role="menu"
          style={{ top: invoiceMenuPosition.top, left: invoiceMenuPosition.left }}
        >
          {(() => {
            const invoice = invoices.find((entry) => entry.id === activeInvoiceMenu);
            if (!invoice) return null;
            if (invoiceMenuType === "convert" && isEstimate) {
              return (
                <>
                  <button type="button" role="menuitem" disabled={["converted", "cancelled"].includes(invoice.status)} onClick={() => runInvoiceAction("convert-sale", invoice)}>Convert to sale</button>
                  <button type="button" role="menuitem" disabled={["converted", "cancelled"].includes(invoice.status)} onClick={() => runInvoiceAction("convert-sale-order", invoice)}>Convert to sale order</button>
                </>
              );
            }
            return (
              <>
                <button type="button" role="menuitem" disabled={["converted", "cancelled"].includes(invoice.status)} onClick={() => runInvoiceAction("edit", invoice)}>View/Edit</button>
                {!isQuotation && <button type="button" role="menuitem" disabled={invoice.status === "cancelled"} onClick={() => runInvoiceAction("e-invoice", invoice)}>Generate e-Invoice</button>}
                {!isQuotation && <button type="button" role="menuitem" disabled={invoice.status === "cancelled" || calculateBalance(invoice.total, invoice.received) <= 0} onClick={() => runInvoiceAction("receive", invoice)}>Receive Payment</button>}
                {!isQuotation && <button type="button" role="menuitem" disabled={["converted", "cancelled"].includes(invoice.status)} onClick={() => runInvoiceAction("return", invoice)}>{invoice.status === "converted" ? "Already Returned" : "Convert to Return"}</button>}
                {!isQuotation && <button type="button" role="menuitem" disabled={invoice.status === "cancelled"} onClick={() => runInvoiceAction("delivery-challan", invoice)}>Preview Delivery Challan</button>}
                {!isQuotation && <button type="button" role="menuitem" disabled={["converted", "cancelled"].includes(invoice.status)} onClick={() => runInvoiceAction("cancel", invoice)}>{invoice.status === "cancelled" ? "Cancelled" : "Cancel Invoice"}</button>}
                <button type="button" role="menuitem" onClick={() => runInvoiceAction("delete", invoice)}>Delete</button>
                <button type="button" role="menuitem" onClick={() => runInvoiceAction("duplicate", invoice)}>Duplicate</button>
                <button type="button" role="menuitem" onClick={() => runInvoiceAction("pdf", invoice)}>Open PDF</button>
                <button type="button" role="menuitem" onClick={() => runInvoiceAction("preview", invoice)}>Preview</button>
                <button type="button" role="menuitem" onClick={() => runInvoiceAction("print", invoice)}>Print</button>
                <button type="button" role="menuitem" onClick={() => runInvoiceAction("history", invoice)}>View History</button>
              </>
            );
          })()}
        </div>,
        document.body,
      )}
      {previewInvoice && (
        <InvoicePreviewModal
          invoice={previewInvoice}
          business={business}
          theme={theme}
          onThemeChange={setTheme}
          onSaveClose={closePreview}
          documentType={documentType}
        />
      )}
      {receivePaymentInvoice && (
        <div className="sales-payment-overlay" role="dialog" aria-modal="true" aria-labelledby="receive-payment-title">
          <form className="sales-payment-dialog" onSubmit={savePayment}>
            <header className="sales-payment-header">
              <h2 id="receive-payment-title">Payment-In</h2>
              <div>
                <SystemCalculatorButton label="Open calculator" />
                <button type="button" className="sales-payment-close" aria-label="Close payment" disabled={paymentSaving} onClick={requestPaymentClose}><X size={20} /></button>
              </div>
            </header>
            <div className="sales-payment-body">
              <section className="sales-payment-details">
                <label className="sales-payment-party">
                  <span>Party <b>*</b></span>
                  <input value={receivePaymentInvoice.partyName || ""} readOnly aria-label="Party" />
                </label>
                <div className="sales-payment-type">
                  <label htmlFor="sales-payment-type">Payment Type</label>
                  <select id="sales-payment-type" value={paymentType} onChange={(event) => setPaymentType(event.target.value)}>
                    {paymentTypes.map((type) => <option key={type}>{type}</option>)}
                  </select>
                  <button type="button" onClick={() => setAddPaymentTypeOpen((open) => !open)}>
                    <Plus size={15} /> Add Payment type
                  </button>
                  {addPaymentTypeOpen && (
                    <div className="sales-payment-new-type">
                      <input
                        value={newPaymentType}
                        onChange={(event) => setNewPaymentType(event.target.value)}
                        onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addPaymentType(); } }}
                        placeholder="New payment type"
                        aria-label="New payment type"
                      />
                      <button type="button" onClick={addPaymentType}>Add</button>
                    </div>
                  )}
                </div>
                {paymentType !== "Cash" && (
                  <label className="sales-payment-type">
                    <span>Bank account</span>
                    <select value={bankAccountId} onChange={(event) => setBankAccountId(event.target.value)}>
                      <option value="">Select bank account</option>
                      {bankAccounts.map((account) => (
                        <option key={account.id} value={account.id}>{account.name}</option>
                      ))}
                    </select>
                  </label>
                )}
                <div className="sales-payment-extras">
                  <button type="button" onClick={() => setPaymentDescriptionOpen((open) => !open)}>
                    <FileText size={16} /> {paymentDescriptionOpen ? "HIDE DESCRIPTION" : "ADD DESCRIPTION"}
                  </button>
                  {paymentDescriptionOpen && (
                    <textarea
                      value={paymentDescription}
                      onChange={(event) => setPaymentDescription(event.target.value)}
                      placeholder="Add a description"
                      aria-label="Payment description"
                    />
                  )}
                  <label className="sales-payment-attachment">
                    <Image size={20} />
                    <input type="file" accept="image/*" aria-label="Attach payment image" onChange={(event) => setPaymentAttachmentName(event.target.files?.[0]?.name || "")} />
                  </label>
                  {paymentAttachmentName && <small>{paymentAttachmentName} selected. Attachments are not saved by the payment API yet.</small>}
                </div>
              </section>
              <section className="sales-payment-values" aria-label="Payment amounts">
                <label>
                  <span>Receipt No</span>
                  <input value="Auto-generated on save" readOnly aria-label="Receipt number" />
                </label>
                <label>
                  <span>Date</span>
                  <input type="date" value={paymentDate} onChange={(event) => setPaymentDate(event.target.value)} required aria-label="Payment date" />
                </label>
                <div><span>Balance Due</span><strong>{formatCurrency(paymentBalanceDue)}</strong></div>
                <label>
                  <span>Received</span>
                  <input type="number" min="0.01" max={paymentBalanceDue} step="0.01" value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} autoFocus aria-label="Received amount" />
                </label>
                <div className="sales-payment-remaining"><span>Remaining Balance</span><strong>{formatCurrency(remainingPaymentBalance)}</strong></div>
              </section>
            </div>
            {paymentError && <p className="sales-storage-error" role="alert">{paymentError}</p>}
            <footer className="sales-payment-footer">
              <button type="button" className={`sales-payment-link${paymentLinked ? " linked" : ""}`} onClick={() => setPaymentLinked((linked) => !linked)}>
                <CreditCard size={17} /> {paymentLinked ? `LINKED TO INVOICE #${receivePaymentInvoice.number}` : "LINK PAYMENT"}
              </button>
              <div className="sales-payment-footer-actions">
                <div className="sales-payment-share-wrap">
                  <button type="button" className="sales-secondary-button" aria-expanded={paymentShareOpen} onClick={() => setPaymentShareOpen((open) => !open)}>
                    Share <ChevronDown size={15} />
                  </button>
                  {paymentShareOpen && (
                    <div className="sales-payment-share-menu">
                      <button type="button" onClick={sharePayment}>Share via device</button>
                      <button type="button" onClick={() => { shareViaWhatsApp(paymentShareMessage); setPaymentShareOpen(false); }}>Share by WhatsApp</button>
                      <button type="button" onClick={() => { shareViaEmail(`Payment-In for Invoice #${receivePaymentInvoice.number}`, paymentShareMessage); setPaymentShareOpen(false); }}>Share by email</button>
                    </div>
                  )}
                </div>
                <button type="submit" className="sales-payment-save" disabled={paymentSaving}>
                  {paymentSaving && <LoadingIndicator label="Saving payment" />} {paymentSaving ? "Saving..." : "Save"}
                </button>
              </div>
            </footer>
          </form>
        </div>
      )}
      {historyInvoice && (
        <InvoiceHistoryModal
          invoice={historyInvoice}
          documentLabel={isEstimate ? "Estimate" : isProforma ? "Proforma Invoice" : "Invoice"}
          onClose={() => setHistoryInvoice(null)}
        />
      )}
      {invoiceSettingsOpen && (
        <InvoiceSettingsModal
          theme={theme}
          showPreview={showPreviewAfterSave}
          onThemeChange={setTheme}
          onShowPreviewChange={setShowPreviewAfterSave}
          onSave={saveInvoiceSettings}
          onClose={() => setInvoiceSettingsOpen(false)}
        />
      )}
    </section>
  );
}

function createInvoiceRows() {
  return [
    { category: "ALL", code: "", item: "", hsn: "", description: "", customFields: {}, mrp: "", serial: "", batch: "", expiry: "", manufacturingDate: "", model: "", wholesalePrice: "", discount: "", size: "", qty: "", unit: "NONE", price: "", tax: "0" },
    { category: "ALL", code: "", item: "", hsn: "", description: "", customFields: {}, mrp: "", serial: "", batch: "", expiry: "", manufacturingDate: "", model: "", wholesalePrice: "", discount: "", size: "", qty: "", unit: "NONE", price: "", tax: "0" },
  ];
}

function invoiceRowsFromDocument(document) {
  if (!document?.items?.length) return createInvoiceRows();
  return [
    ...document.items.map((item) => ({
      category: item.category || "ALL",
      code: item.code || "",
      item: item.name || "",
      hsn: item.hsn || "",
      description: item.description || "",
      customFields: item.customFields && typeof item.customFields === "object" ? item.customFields : {},
      mrp: item.mrp ?? "",
      serial: item.serial ?? "",
      batch: item.batch ?? "",
      expiry: item.expiry ?? "",
      manufacturingDate: item.manufacturingDate ?? "",
      model: item.model ?? "",
      wholesalePrice: item.wholesalePrice ?? "",
      discount: item.discount ?? "",
      size: item.size || "",
      qty: String(item.qty ?? ""),
      unit: item.unit || "NONE",
      price: String(item.price ?? ""),
      tax: String(item.taxPct ?? 0),
    })),
    { category: "ALL", code: "", item: "", hsn: "", description: "", customFields: {}, mrp: "", serial: "", batch: "", expiry: "", manufacturingDate: "", model: "", wholesalePrice: "", discount: "", size: "", qty: "", unit: "NONE", price: "", tax: "0" },
  ];
}

function unitValue(unit) {
  return unit.shortName || unit.name;
}

export function AddSalePage({ kind = "sale" }) {
  return kind === "proforma"
    ? <SaleEntryForm kind={kind} />
    : <EntryTabWorkspace kind={kind} />;
}

function EntryTabWorkspace({ kind = "sale" }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { confirm, dialog } = useConfirmDialog();
  const initialEntryState = location.state || {};
  const initialNumber = initialEntryState.editDocument?.number || initialEntryState.duplicateDocument?.number;
  const documentLabel = kind === "estimate" ? "Estimate" : "Sale";
  const listPath = kind === "estimate" ? "/estimate-quotation" : "/sale-invoice";
  const firstNumberOffset = initialEntryState.editDocument ? null : 0;
  const [tabs, setTabs] = useState([{
    id: 1,
    label: initialNumber ? `${documentLabel} #${initialNumber}` : `${documentLabel} 1`,
    entryState: initialEntryState,
    numberOffset: firstNumberOffset,
  }]);
  const [activeTabId, setActiveTabId] = useState(1);
  const nextTabId = useRef(2);
  const nextNumberOffset = useRef(initialEntryState.editDocument ? 0 : 1);
  const updateTabLabel = useCallback((id, label) => {
    setTabs((current) => current.map((tab) => (
      tab.id === id && tab.label !== label ? { ...tab, label } : tab
    )));
  }, []);

  const openNewTab = () => {
    const id = nextTabId.current;
    nextTabId.current += 1;
    const numberOffset = kind === "sale" ? nextNumberOffset.current++ : 0;
    setTabs((current) => [...current, {
      id,
      label: `${documentLabel} ${id}`,
      entryState: {},
      numberOffset,
    }]);
    setActiveTabId(id);
  };

  const closeTab = async (id, saved = false) => {
    const tab = tabs.find((entry) => entry.id === id);
    if (!tab) return;
    if (!saved && !await confirm({
      title: `Close ${tab.label}?`,
      message: "Unsaved changes will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) return;

    const remaining = tabs.filter((entry) => entry.id !== id);
    if (remaining.length === 0) {
      navigate(listPath);
      return;
    }
    if (activeTabId === id) {
      const currentIndex = tabs.findIndex((entry) => entry.id === id);
      setActiveTabId(remaining[Math.max(0, currentIndex - 1)].id);
    }
    setTabs(remaining);
  };

  return (
    <>
      {dialog}
      {tabs.map((tab) => (
        <SaleEntryForm
          key={tab.id}
          kind={kind}
          tabId={tab.id}
          tabItems={tabs}
          entryState={tab.entryState}
          invoiceNumberOffset={tab.numberOffset || 0}
          isActive={activeTabId === tab.id}
          onActivateTab={setActiveTabId}
          onLabelChange={updateTabLabel}
          onNewTab={openNewTab}
          onCloseTab={closeTab}
        />
      ))}
    </>
  );
}

function SaleEntryForm({
  kind = "sale",
  tabId = null,
  tabItems = [],
  entryState = null,
  invoiceNumberOffset = 0,
  isActive = true,
  onActivateTab,
  onLabelChange,
  onNewTab,
  onCloseTab,
}) {
  const { confirm, dialog } = useConfirmDialog();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const business = useBusinessProfile();
  const businesses = useSelector((state) => state.businesses || []);
  const activeBusinessId = getActiveBusinessId();
  const settingsBusiness = useSelector((state) => {
    const activeId = activeBusinessId;
    return (state.businesses || []).find((entry) => entry.id === activeId)
      || (state.businesses || [])[0]
      || null;
  });
  const itemSettings = settingsBusiness?.settings?.item || business?.settings?.item || {};
  const enabledCustomFields = Array.isArray(itemSettings.customFields)
    ? itemSettings.customFields
      .map((field, index) => ({ ...field, key: `customField_${index}`, originalIndex: index }))
      .filter((field) => field?.enabled && String(field?.name || "").trim())
    : [];
  const itemLabels = {
    mrp: "MRP",
    serial: "Serial No.",
    batch: "Batch No.",
    expiry: "Exp. Date",
    manufacturingDate: "Mfg. Date",
    model: "Model No.",
    size: "Size",
    description: "Description",
    ...(itemSettings.labels || {}),
  };
  const itemSettingColumns = [
    ["mrp", itemLabels.mrp, itemSettings.mrp === true],
    ["serial", itemLabels.serial, itemSettings.serial === true],
    ["batch", itemLabels.batch, itemSettings.batch === true],
    ["expiry", itemLabels.expiry, itemSettings.expiry === true],
    ["manufacturingDate", itemLabels.manufacturingDate, itemSettings.manufacturingDate === true],
    ["model", itemLabels.model, itemSettings.model === true],
    ["size", itemLabels.size, itemSettings.size === true],
  ].filter(([, , enabled]) => enabled);
  const isProforma = kind === "proforma";
  const isEstimate = kind === "estimate";
  const isQuotation = isProforma || isEstimate;
  const isTermsLibraryEnabled = isProforma || isEstimate || kind === "sale";
  const isTabbedEntry = tabId !== null;
  const currentEntryState = entryState || location.state || {};
  const editDocument = currentEntryState.editDocument || null;
  const sourceDocument = editDocument || currentEntryState.duplicateDocument || null;
  const documentType = kind === "proforma" ? "proforma-invoice" : kind === "estimate" ? "estimate-quotation" : "sale-invoice";
  const partyOptionsId = `sale-party-options-${kind}${tabId === null ? "" : `-${tabId}`}`;
  const itemOptionsId = `sale-items-${kind}${tabId === null ? "" : `-${tabId}`}`;
  const termsBusinessId = business?.id || getActiveBusinessId();
  const termsState = useSelector((state) => (
    termsBusinessId ? state.businessTerms.byBusinessId[termsBusinessId] || emptyBusinessTerms : emptyBusinessTerms
  ));
  const customTerms = termsState.customTerms;
  const termsError = termsBusinessId ? termsState.error : "Select a business before loading its terms.";
  const [paymentMode, setPaymentMode] = useState(sourceDocument?.paymentMode || "Cash");
  const [customer, setCustomer] = useState(sourceDocument?.partyName || "");
  const [billingName, setBillingName] = useState(sourceDocument?.billingName || sourceDocument?.partyName || "");
  const [billingAddress, setBillingAddress] = useState(sourceDocument?.billingAddress || "");
  const [partyId, setPartyId] = useState(sourceDocument?.partyId || "");
  const [phone, setPhone] = useState(sourceDocument?.phone || "");
  const [partyState, setPartyState] = useState({ parties: [], storageError: "" });
  const { parties, storageError: partyStorageError } = partyState;
  const [availableItems, setAvailableItems] = useState([]);
  const [units, setUnits] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [partyMenuOpen, setPartyMenuOpen] = useState(false);
  const [isAddPartyOpen, setIsAddPartyOpen] = useState(false);
  const [partyModalError, setPartyModalError] = useState("");
  const partyPickerRef = useRef(null);
  const statePickerRef = useRef(null);
  const paymentPanelRef = useRef(null);
  const unitPickerRefs = useRef(new Map());
  const unitMenuRef = useRef(null);
  const [invoiceDate, setInvoiceDate] = useState(sourceDocument?.date ? String(sourceDocument.date).slice(0, 10) : asDateInputValue(new Date()));
  const initialInvoiceDate = sourceDocument?.date ? String(sourceDocument.date).slice(0, 10) : asDateInputValue(new Date());
  const [invoiceDateDraft, setInvoiceDateDraft] = useState(formatDateDisplay(initialInvoiceDate));
  const [invoiceNumberDraft, setInvoiceNumberDraft] = useState(editDocument?.number ? String(editDocument.number) : "");
  const [stateOfSupply, setStateOfSupply] = useState(sourceDocument?.stateOfSupply || "");
  const [stateMenuOpen, setStateMenuOpen] = useState(false);
  const [rows, setRows] = useState(() => invoiceRowsFromDocument(sourceDocument));
  const [roundOff, setRoundOff] = useState(sourceDocument?.roundOff ?? true);
  const [receivedAmount, setReceivedAmount] = useState(editDocument ? String(editDocument.paid || 0) : null);
  const [paymentRows, setPaymentRows] = useState([{ type: "Cash", amount: "", bankAccountId: "" }]);
  const [paymentTypeMenuIndex, setPaymentTypeMenuIndex] = useState(null);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [displayBankAccountId, setDisplayBankAccountId] = useState("");
  const [bankAccountsError, setBankAccountsError] = useState("");
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [showBankFields, setShowBankFields] = useState(false);
  const [bankError, setBankError] = useState("");
  const [bankSaving, setBankSaving] = useState(false);
  const [bankTargetIndex, setBankTargetIndex] = useState(0);
  const [bankForm, setBankForm] = useState(createBankAccountDraft);
  const [description, setDescription] = useState(sourceDocument?.description || "");
  const [invoiceImage, setInvoiceImage] = useState(null);
  const [invoiceDocument, setInvoiceDocument] = useState(null);
  const imageInputRef = useRef(null);
  const documentInputRef = useRef(null);
  const [terms, setTerms] = useState(sourceDocument?.terms || "Thanks for doing business with us!");
  const [termsOpen, setTermsOpen] = useState(true);
  const [termsTitle, setTermsTitle] = useState(sourceDocument?.termsTitle || (isProforma ? "Proforma Invoice" : isEstimate ? "Estimate Quotation" : "Sale Invoice"));
  const [termsMenuOpen, setTermsMenuOpen] = useState(false);
  const [termsModalOpen, setTermsModalOpen] = useState(false);
  const [termsDraft, setTermsDraft] = useState({ title: "", content: "" });
  const [termsApplyTo, setTermsApplyTo] = useState([]);
  const [termsModalError, setTermsModalError] = useState("");
  const termsSaving = termsState.saving;
  const [columnSettings, setColumnSettings] = useState({
    category: false,
    code: false,
    hsn: false,
    description: false,
    discount: false,
    size: itemSettings.size === true,
  });
  const [tableSettingsOpen, setTableSettingsOpen] = useState(false);
  const [tableSettingsPosition, setTableSettingsPosition] = useState(null);
  const tableSettingsButtonRef = useRef(null);
  const tableSettingsMenuRef = useRef(null);
  const [itemSettingsOpen, setItemSettingsOpen] = useState(false);
  const [unitDropdownIndex, setUnitDropdownIndex] = useState(null);
  const [unitDropdownPosition, setUnitDropdownPosition] = useState(null);
  const [unitSearch, setUnitSearch] = useState("");
  const [unitLoadError, setUnitLoadError] = useState("");
  const [unitModal, setUnitModal] = useState(null);
  const [unitModalError, setUnitModalError] = useState("");
  const [unitSaving, setUnitSaving] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState(null);
  const [previewSaved, setPreviewSaved] = useState(false);
  const [theme, setTheme] = useState(readInvoiceTheme);
  const [showPreviewAfterSave, setShowPreviewAfterSave] = useState(() => !readPreviewPreference());
  const [savingInvoice, setSavingInvoice] = useState(false);
  const [error, setError] = useState("");
  const categorySourceItems = useMemo(() => [...availableItems, ...rows], [availableItems, rows]);
  const itemCategoryNames = useItemCategories(categorySourceItems, setError);

  useEffect(() => {
    if (isActive) return;
    setPartyMenuOpen(false);
    setIsAddPartyOpen(false);
    setUnitDropdownIndex(null);
    setUnitModal(null);
    setTermsMenuOpen(false);
    setTermsModalOpen(false);
    setTableSettingsOpen(false);
    setItemSettingsOpen(false);
    setShareOpen(false);
    setPreviewInvoice(null);
  }, [isActive]);

  useEffect(() => {
    if (!isTermsLibraryEnabled || !termsBusinessId) return undefined;
    const request = dispatch(fetchBusinessTerms(termsBusinessId));
    return () => request.abort();
  }, [dispatch, isTermsLibraryEnabled, termsBusinessId]);

  useEffect(() => {
    if (!isActive) return undefined;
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
      listUnits(controller.signal)
        .then((result) => {
          setUnits(result.data);
          setUnitLoadError("");
        })
        .catch((loadError) => {
          if (loadError.name !== "AbortError") setUnitLoadError(loadError.message);
        });
    return () => controller.abort();
  }, [documentType, isActive]);

  useEffect(() => {
    if (!isActive || isProforma) return undefined;
    const controller = new AbortController();
    listFinanceRecords("bank-accounts", { limit: 200 }, controller.signal)
      .then((result) => {
        setBankAccounts(result.data);
        setDisplayBankAccountId((current) => current || result.data[0]?.id || "");
        setBankAccountsError("");
      })
      .catch((loadError) => {
        if (loadError.name !== "AbortError") setBankAccountsError(loadError.message);
      });
    return () => controller.abort();
  }, [isActive, isProforma]);

  useEffect(() => {
    if (!isActive) return undefined;
    const closePartyMenu = (event) => {
      if (!partyPickerRef.current?.contains(event.target)) setPartyMenuOpen(false);
      if (!statePickerRef.current?.contains(event.target)) setStateMenuOpen(false);
      if (!paymentPanelRef.current?.contains(event.target)) setPaymentTypeMenuIndex(null);
    };
    document.addEventListener("mousedown", closePartyMenu);
    return () => document.removeEventListener("mousedown", closePartyMenu);
  }, [isActive]);

  useEffect(() => {
    if (!isActive) return undefined;
    const closeUnitMenu = (event) => {
      const insidePicker = [...unitPickerRefs.current.values()].some((element) => element.contains(event.target));
      if (!insidePicker && !unitMenuRef.current?.contains(event.target)) setUnitDropdownIndex(null);
    };
    const dismissUnitMenu = (event) => {
      const menu = unitMenuRef.current;
      if (menu && (menu.contains(event.target) || event.composedPath().includes(menu))) return;
      setUnitDropdownIndex(null);
    };
    document.addEventListener("mousedown", closeUnitMenu);
    window.addEventListener("scroll", dismissUnitMenu, true);
    window.addEventListener("resize", dismissUnitMenu);
    return () => {
      document.removeEventListener("mousedown", closeUnitMenu);
      window.removeEventListener("scroll", dismissUnitMenu, true);
      window.removeEventListener("resize", dismissUnitMenu);
    };
  }, [isActive]);

  useEffect(() => {
    if (!isActive) {
      setTableSettingsOpen(false);
      setTableSettingsPosition(null);
      return undefined;
    }
    if (!tableSettingsOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (tableSettingsButtonRef.current?.contains(event.target) || tableSettingsMenuRef.current?.contains(event.target)) return;
      setTableSettingsOpen(false);
      setTableSettingsPosition(null);
    };
    const closeMenu = () => {
      setTableSettingsOpen(false);
      setTableSettingsPosition(null);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") closeMenu();
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("scroll", closeMenu, true);
    window.addEventListener("resize", closeMenu);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("scroll", closeMenu, true);
      window.removeEventListener("resize", closeMenu);
    };
  }, [isActive, tableSettingsOpen]);

  const sizeResults = rows.map((row) => calculateSizeExpression(row.size));
  const rowTaxTotals = rows.map((row) => {
    const subtotal = (Number(row.qty) || 0) * (Number(row.price) || 0);
    return subtotal * ((Number(row.tax) || 0) / 100);
  });
  const rowTotals = rows.map((row, index) =>
    (Number(row.qty) || 0) * (Number(row.price) || 0) + rowTaxTotals[index],
  );
  const taxTotal = rowTaxTotals.reduce((sum, amount) => sum + amount, 0);
  const total = rowTotals.reduce((sum, amount) => sum + amount, 0);
  const roundedTotal = roundOff ? Math.round(total) : total;
  const nextNumber = documents.reduce(
    (largest, document) => Math.max(largest, Number(document.number) || 0),
    0,
  ) + 1;
  const computedInvoiceNumber = editDocument?.number || nextNumber + (isTabbedEntry && !isEstimate ? invoiceNumberOffset : 0);
  const invoiceNumber = invoiceNumberDraft.trim() || String(computedInvoiceNumber);
  useEffect(() => {
    if (isTabbedEntry && !isEstimate && onLabelChange) {
      onLabelChange(tabId, `Sale #${invoiceNumber}`);
    }
  }, [invoiceNumber, isEstimate, isTabbedEntry, onLabelChange, tabId]);
  const paymentAmounts = paymentRows.map((payment, index) => {
    if (payment.amount !== "") return Number(payment.amount) || 0;
    if (index === 0 && receivedAmount !== null) return Number(receivedAmount) || 0;
    return index === 0 && paymentMode === "Cash" ? roundedTotal : 0;
  });
  const paymentTotal = paymentAmounts.reduce((sum, amount) => sum + amount, 0);
  const received = isQuotation ? 0 : paymentTotal;
  const balance = calculateBalance(roundedTotal, received);
  const selectedDisplayBankAccount = bankAccounts.find((entry) => entry.id === displayBankAccountId) || bankAccounts[0] || null;
  const shareTitle = isProforma ? "Proforma Invoice" : isEstimate ? "Estimate" : "Sale Invoice";
  const shareMessage = `${shareTitle} #${invoiceNumber}\nParty: ${customer.trim() || "Not selected"}\nTotal: ${formatCurrency(roundedTotal)}`;
  const shareInvoice = async () => {
    setShareOpen(false);
    if (!navigator.share) {
      notify("Sharing is not supported", "Use WhatsApp or email to share this invoice.");
      return;
    }
    try {
      await navigator.share({ title: `${shareTitle} #${invoiceNumber}`, text: shareMessage });
    } catch (error) {
      if (error.name !== "AbortError") notify("Could not share invoice", error.message);
    }
  };
  const showDiscountColumn = columnSettings.discount || itemSettings.discount === true;
  const visibleColumns = invoiceColumnOptions.filter(([key]) => (
    key === "discount" ? showDiscountColumn : columnSettings[key]
  ));
  const tableMinWidth = 980
    + visibleColumns.length * 70
    + itemSettingColumns.filter(([key]) => key !== "size").length * 75
    + 170
    + enabledCustomFields.length * 100;
  const columnsBeforeQuantity = 2
    + visibleColumns.filter(([key]) => key !== "size").length
    + itemSettingColumns.filter(([key]) => key !== "size").length
    + enabledCustomFields.length
    + (columnSettings.size ? 2 : 0);
  const visiblePartyOptions = parties.filter((party) =>
    party.name.toLowerCase().includes(customer.trim().toLowerCase()) ||
    (party.phone || "").includes(customer.trim()),
  );
  const unitChoices = useMemo(() => {
    const choicesByValue = new Map();
    [...defaultInvoiceUnits, ...units].forEach((unit) => {
      const value = unitValue(unit);
      if (value && !choicesByValue.has(value.toUpperCase())) choicesByValue.set(value.toUpperCase(), unit);
    });
    return [...choicesByValue.values()];
  }, [units]);
  const visibleUnitChoices = unitChoices.filter((unit) =>
    `${unit.name} ${unit.shortName || ""}`.toLowerCase().includes(unitSearch.trim().toLowerCase()),
  );

  const toggleUnitDropdown = (index, event) => {
    if (unitDropdownIndex === index) {
      setUnitDropdownIndex(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const viewportPadding = 8;
    const width = Math.min(Math.max(220, rect.width), window.innerWidth - viewportPadding * 2);
    const left = Math.max(viewportPadding, Math.min(rect.left, window.innerWidth - width - viewportPadding));
    const spaceBelow = window.innerHeight - rect.bottom - viewportPadding;
    const spaceAbove = rect.top - viewportPadding;
    const placement = spaceBelow >= 260 || spaceBelow >= spaceAbove ? "below" : "above";
    const maxHeight = Math.max(0, Math.min(300, placement === "below" ? spaceBelow : spaceAbove));
    setUnitDropdownPosition({
      top: placement === "below" ? rect.bottom + 4 : rect.top - 4,
      left,
      width,
      maxHeight,
      placement,
    });
    setUnitSearch("");
    setUnitDropdownIndex(index);
  };

  const toggleTableSettings = (event) => {
    if (tableSettingsOpen) {
      setTableSettingsOpen(false);
      setTableSettingsPosition(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const menuWidth = 190;
    const menuHeight = 235;
    const left = Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8));
    const top = rect.bottom + menuHeight < window.innerHeight - 8
      ? rect.bottom + 6
      : Math.max(8, rect.top - menuHeight);
    setTableSettingsPosition({ top, left });
    setTableSettingsOpen(true);
  };

  const updateRow = (index, key, value) => {
    const calculatedSize = key === "size" ? calculateSizeValue(value) : null;
    setRows((current) => current.map((row, rowIndex) =>
      rowIndex === index
        ? {
          ...row,
          [key]: value,
          ...(calculatedSize !== null ? { qty: String(calculatedSize) } : {}),
        }
        : row,
    ));
  };

  const updatePaymentRow = (index, key, value) => {
    const updatedPayments = paymentRows.map((payment, rowIndex) => (
      rowIndex === index ? { ...payment, [key]: value } : payment
    ));
    setPaymentRows(updatedPayments);
    if (key === "amount") {
      setReceivedAmount(String(updatedPayments.reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0)));
    }
  };

  const addPaymentRow = () => {
    const updatedPayments = paymentRows.map((payment, index) => (
      index === 0 && payment.amount === "" && receivedAmount === null && paymentMode === "Cash"
        ? { ...payment, amount: String(roundedTotal) }
        : payment
    ));
    const amountTotal = updatedPayments.reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0);
    setPaymentRows([...updatedPayments, { type: "", amount: "", bankAccountId: "" }]);
    setReceivedAmount(String(amountTotal));
  };

  const removePaymentRow = (index) => {
    const updatedPayments = paymentRows.filter((_, rowIndex) => rowIndex !== index);
    setPaymentRows(updatedPayments);
    setReceivedAmount(String(updatedPayments.reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0)));
    setPaymentTypeMenuIndex(null);
  };

  const updateBankForm = (key, value) => {
    setBankForm((current) => ({ ...current, [key]: value }));
    setBankError("");
  };

  const saveBankAccount = async () => {
    if (!bankForm.name.trim()) {
      setBankError("Enter an account display name.");
      return;
    }
    setBankSaving(true);
    setBankError("");
    try {
      const savedAccount = await createFinanceRecord("bank-accounts", {
        ...bankForm,
        name: bankForm.name.trim(),
      });
      setBankAccounts((current) => [...current, savedAccount]);
      setDisplayBankAccountId(savedAccount.id);
      if (bankTargetIndex >= 0) {
        setPaymentRows((current) => current.map((payment, index) => (
          index === bankTargetIndex
            ? { ...payment, type: savedAccount.name, bankAccountId: savedAccount.id }
            : payment
        )));
      }
      setBankModalOpen(false);
      setShowBankFields(false);
      setBankForm(createBankAccountDraft());
    } catch (saveError) {
      setBankError(saveError.message || "The bank account could not be saved.");
    } finally {
      setBankSaving(false);
    }
  };

  const finishAfterSave = () => {
    if (isTabbedEntry && onCloseTab) {
      onCloseTab(tabId, true);
      return;
    }
    navigate(isProforma ? "/proforma-invoice" : isEstimate ? "/estimate-quotation" : "/sale-invoice");
  };

  const chooseTerms = (title) => {
    setTermsTitle(title);
    if (title === "None") {
      setTerms("");
    } else {
      const savedTerm = customTerms.find((entry) => entry.title === title);
      if (savedTerm) {
        setTerms(savedTerm.content || "");
      } else if (title === (isProforma ? "Proforma Invoice" : isEstimate ? "Estimate Quotation" : "Sale Invoice")) {
        setTerms("Thanks for doing business with us!");
      }
    }
    setTermsMenuOpen(false);
  };

  const openTermsModal = () => {
    setTermsDraft({ title: "", content: "" });
    setTermsApplyTo([documentType]);
    setTermsModalError("");
    setTermsMenuOpen(false);
    setTermsModalOpen(true);
  };

  const closeTermsModal = async () => {
    if (termsSaving) return;
    if (await confirm({
      title: "Close Terms Editor?",
      message: "Your unsaved terms changes will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) {
      setTermsModalOpen(false);
    }
  };

  const requestBankClose = async () => {
    if (bankSaving) return;
    if (await confirm({
      title: "Close Bank Account Form?",
      message: "Your unsaved bank account details will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) setBankModalOpen(false);
  };

  const requestUnitClose = async () => {
    if (unitSaving) return;
    if (await confirm({
      title: "Close Unit Form?",
      message: "Your unsaved unit details will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) setUnitModal(null);
  };

  const requestFormClose = async () => {
    if (await confirm({
      title: `Close ${isProforma ? "Proforma Invoice" : isEstimate ? "Estimate" : "Sale"}?`,
      message: "Your unsaved changes will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) {
      navigate(isProforma ? "/proforma-invoice" : isEstimate ? "/estimate-quotation" : "/sale-invoice");
    }
  };

  const saveCustomTerms = async (event) => {
    event.preventDefault();
    const title = termsDraft.title.trim();
    const content = termsDraft.content.trim();
    if (!title || !content) {
      setTermsModalError("Enter a title and terms before saving.");
      return;
    }
    if (termsApplyTo.length === 0) {
      setTermsModalError("Select at least one document type.");
      return;
    }
    if (!termsBusinessId) {
      setTermsModalError("Select a business before saving terms.");
      return;
    }

    setTermsModalError("");
    try {
      const payload = { title, content, appliesTo: termsApplyTo };
      await dispatch(saveBusinessTerm({ businessId: termsBusinessId, term: payload })).unwrap();
      if (termsApplyTo.includes(documentType)) {
        setTermsTitle(title);
        setTerms(content);
      }
      setTermsModalOpen(false);
    } catch (saveError) {
      setTermsModalError(typeof saveError === "string" ? saveError : saveError.message);
    }
  };

  const saveNewUnit = async (event) => {
    event.preventDefault();
    const name = unitModal?.name.trim();
    const shortName = unitModal?.shortName.trim();
    if (!name) {
      setUnitModalError("Enter a unit name.");
      return;
    }

    setUnitSaving(true);
    setUnitModalError("");
    try {
      const savedUnit = await createUnit({ name, shortName });
      setUnits((current) => [...current, savedUnit]);
      updateRow(unitModal.rowIndex, "unit", unitValue(savedUnit));
      setUnitModal(null);
      setUnitSearch("");
    } catch (saveError) {
      setUnitModalError(saveError.message || "The unit could not be saved.");
    } finally {
      setUnitSaving(false);
    }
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
      setBillingName(savedParty.name);
      setBillingAddress(partyBillingAddress(savedParty));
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
    setRows((current) => current.map((row, rowIndex) => {
      if (rowIndex !== index) return row;

      const nextSize = selectedItem?.size == null ? row.size : String(selectedItem.size);
      const calculatedSize = calculateSizeValue(nextSize);
      return {
        ...row,
        item: value,
        itemId: selectedItem?.id || "",
        customFields: selectedItem?.customFields && typeof selectedItem.customFields === "object"
          ? { ...selectedItem.customFields }
          : row.customFields || {},
        code: selectedItem?.code || row.code,
        category: selectedItem?.category || row.category,
        hsn: selectedItem?.hsn || row.hsn,
        mrp: selectedItem?.mrp || row.mrp,
        serial: selectedItem?.serial || row.serial,
        batch: selectedItem?.batch || row.batch,
        expiry: selectedItem?.expiry || row.expiry,
        manufacturingDate: selectedItem?.manufacturingDate || row.manufacturingDate,
        model: selectedItem?.model || row.model,
        size: nextSize,
        ...(calculatedSize !== null ? { qty: String(calculatedSize) } : {}),
        wholesalePrice: selectedItem?.wholesalePrice || row.wholesalePrice,
        discount: selectedItem?.discount || row.discount,
        unit: selectedItem?.unit || row.unit,
        price: selectedItem ? String(selectedItem.salePrice || 0) : row.price,
        tax: selectedItem ? String(selectedItem.taxPct || 0) : row.tax,
        description: selectedItem?.description || row.description,
      };
    }));
  };

  const saveInvoice = async ({ skipPreview = false } = {}) => {
    if (savingInvoice) return;
    if (!partyId) {
      setError(`Select a saved ${isQuotation ? "party" : "customer"} before saving.`);
      return;
    }
    const items = rows.filter((row) => row.item.trim() && Number(row.qty) > 0);
    if (items.length === 0) {
      setError("Add at least one item with a quantity greater than zero.");
      return;
    }
    if (!isQuotation && paymentAmounts.some((amount) => amount < 0)) {
      setError("Payment amounts cannot be negative.");
      return;
    }
    if (!isQuotation && paymentRows.some((payment, index) => paymentAmounts[index] > 0 && !payment.type)) {
      setError("Select a payment type for each payment amount.");
      return;
    }
    if (!isQuotation && (received < 0 || received > roundedTotal)) {
      setError("Received amount cannot be greater than the invoice total.");
      return;
    }
    const dateForSave = parseDateDisplay(invoiceDateDraft);
    if (!dateForSave) {
      setError("Enter Invoice Date in DD/MM/YYYY format.");
      return;
    }

    setSavingInvoice(true);
    try {
      const payload = {
        number: invoiceNumber,
        bankDetails: selectedDisplayBankAccount ? {
          accountHolderName: selectedDisplayBankAccount.accountHolderName || "",
          bankName: selectedDisplayBankAccount.bankName || "",
          accountNumber: selectedDisplayBankAccount.accountNumber || "",
          ifscCode: selectedDisplayBankAccount.ifscCode || "",
          upiId: selectedDisplayBankAccount.upiId || "",
        } : undefined,
        partyId,
        partyName: customer.trim(),
        billingName: billingName.trim(),
        billingAddress: billingAddress.trim(),
        phone: phone.trim(),
        date: dateForSave,
        stateOfSupply,
        paymentMode: isQuotation ? "" : paymentMode,
        roundOff,
        roundOffAmount: roundOff ? roundedTotal - total : 0,
        items: items.map((row) => ({
          itemId: row.itemId || undefined,
          name: row.item.trim(),
          category: row.category,
          code: row.code,
          hsn: row.hsn,
          description: row.description,
          customFields: row.customFields && typeof row.customFields === "object" ? row.customFields : {},
          mrp: row.mrp,
          serial: row.serial,
          batch: row.batch,
          expiry: row.expiry,
          manufacturingDate: row.manufacturingDate,
          model: row.model,
          size: row.size.trim() || undefined,
          wholesalePrice: row.wholesalePrice,
          discount: row.discount,
          unit: row.unit === "NONE" ? "" : row.unit,
          qty: Number(row.qty),
          price: Number(row.price) || 0,
          taxPct: Number(row.tax) || 0,
        })),
        description: description.trim(),
        termsTitle: termsTitle.trim(),
        terms: terms.trim(),
      };
      const savedDocument = editDocument
        ? await updateSalesDocument(documentType, editDocument.id, payload)
        : await createSalesDocument(documentType, payload);
      let paymentRecordedAmount = 0;
      const paymentErrors = [];
      if (!isQuotation && !editDocument) {
        for (const [index, payment] of paymentRows.entries()) {
          const amount = paymentAmounts[index];
          if (amount <= 0 || payment.type === "Razorpay") continue;
          try {
            await createFinanceRecord("payment-in", {
              partyId,
              partyName: customer.trim(),
              amount,
              date: dateForSave,
              paymentType: payment.type,
              bankAccountId: payment.bankAccountId
                || (["UPI", "Bank Transfer"].includes(payment.type) ? selectedDisplayBankAccount?.id : undefined),
              allocations: [{ slug: documentType, docId: savedDocument.id, amount }],
            });
            paymentRecordedAmount += amount;
          } catch (paymentError) {
            paymentErrors.push(paymentError.message);
          }
        }
        if (paymentErrors.length > 0) {
          const title = paymentRecordedAmount > 0
            ? "Invoice saved; some payments not recorded"
            : "Invoice saved; payment not recorded";
          notify(title, paymentErrors.join("; "));
        }
      }
      const razorpayPayments = !isQuotation && !editDocument
        ? paymentRows.map((payment, index) => ({ payment, amount: paymentAmounts[index] }))
          .filter(({ payment, amount }) => payment.type === "Razorpay" && amount > 0)
        : [];
      for (const { amount } of razorpayPayments) {
        try {
          const order = await createRazorpayOrder({
            amount,
            partyId,
            partyName: customer.trim(),
            docId: savedDocument.id,
            date: dateForSave,
          });
          await payWithRazorpay({
            order,
            amount,
            partyName: customer.trim(),
            invoiceNumber: savedDocument.number || invoiceNumber,
            onSuccess: (payment) => verifyRazorpayPayment(payment),
          });
        } catch (paymentError) {
          notify("Invoice saved; Razorpay payment not completed", paymentError.message);
        }
      }
      if (showPreviewAfterSave && !skipPreview) {
        setPreviewSaved(true);
        setPreviewInvoice({
          ...savedDocument,
          number: savedDocument.number || invoiceNumber,
          partyName: savedDocument.partyName || customer.trim(),
          billingName: savedDocument.billingName || billingName.trim(),
          billingAddress: savedDocument.billingAddress || billingAddress.trim(),
          phone: savedDocument.phone || phone,
          date: savedDocument.date || invoiceDate,
          items: savedDocument.items || payload.items.map((item) => ({
            ...item,
            amount: item.qty * item.price * (1 + item.taxPct / 100),
          })),
          total: savedDocument.total ?? roundedTotal,
          paid: paymentRecordedAmount || Number(savedDocument.paid) || 0,
          balance: calculateBalance(
            savedDocument.total ?? roundedTotal,
            paymentRecordedAmount || Number(savedDocument.paid) || 0,
          ),
          terms: savedDocument.terms ?? terms,
          termsTitle: savedDocument.termsTitle ?? termsTitle,
          bankDetails: selectedDisplayBankAccount,
        });
      } else {
        finishAfterSave();
      }
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSavingInvoice(false);
    }
  };

  const openDraftPreview = () => {
    const previewItems = rows.filter((row) => row.item.trim() && Number(row.qty) > 0).map((row) => ({
      name: row.item.trim(),
      category: row.category,
      code: row.code,
      hsn: row.hsn,
      description: row.description,
      customFields: row.customFields && typeof row.customFields === "object" ? row.customFields : {},
      mrp: row.mrp,
      serial: row.serial,
      batch: row.batch,
      expiry: row.expiry,
      manufacturingDate: row.manufacturingDate,
      model: row.model,
      size: row.size.trim() || undefined,
      wholesalePrice: row.wholesalePrice,
      discount: row.discount,
      unit: row.unit === "NONE" ? "" : row.unit,
      qty: Number(row.qty),
      price: Number(row.price) || 0,
      taxPct: Number(row.tax) || 0,
      amount: (Number(row.qty) || 0) * (Number(row.price) || 0) * (1 + (Number(row.tax) || 0) / 100),
    }));
    const subTotal = previewItems.reduce((sum, item) => sum + item.qty * item.price, 0);
    const taxTotal = previewItems.reduce((sum, item) => sum + item.qty * item.price * item.taxPct / 100, 0);
    setPreviewSaved(false);
    setPreviewInvoice({
      number: invoiceNumber,
      partyName: customer,
      billingName: billingName.trim(),
      billingAddress: billingAddress.trim(),
      phone,
      date: parseDateDisplay(invoiceDateDraft) || invoiceDate,
      stateOfSupply,
      items: previewItems,
      subTotal,
      taxTotal,
      roundOffAmount: roundedTotal - subTotal - taxTotal,
      total: roundedTotal,
      paid: received,
      balance,
      terms,
      termsTitle,
      bankDetails: selectedDisplayBankAccount,
    });
  };

  const closePreview = (hideAgain, selectedTheme) => {
    if (hideAgain === null) {
      setPreviewInvoice(null);
      if (previewSaved) {
        finishAfterSave();
      }
      return;
    }
    const savedAlready = previewSaved;
    try {
      window.localStorage.setItem(invoiceThemeKey, selectedTheme);
      window.localStorage.setItem(previewPreferenceKey, String(hideAgain));
      setTheme(selectedTheme);
      setShowPreviewAfterSave(!hideAgain);
      setPreviewInvoice(null);
      if (savedAlready) {
        finishAfterSave();
      } else {
        saveInvoice({ skipPreview: true });
      }
    } catch (preferenceError) {
      notify("Preview preferences could not be saved", preferenceError.message);
    }
  };
  const renderTableSettings = () => (
    <div className="sale-table-settings">
      <button
        ref={tableSettingsButtonRef}
        type="button"
        aria-label="More item settings"
        aria-expanded={tableSettingsOpen}
        onClick={toggleTableSettings}
      >
        <Settings size={17} />
      </button>
      <button type="button" aria-label="Add item row" onClick={() => setRows((current) => [...current, createInvoiceRows()[0]])}>
        <Plus size={19} />
      </button>
    </div>
  );
  return (
    <section className={`sale-entry-page${isTabbedEntry ? " sale-entry-page-tabbed" : ""}${isEstimate ? " sale-entry-page-estimate" : ""}`} hidden={!isActive}>
      {dialog}
      <header className="sale-entry-tabs">
        {isTabbedEntry ? tabItems.map((tab) => (
          <div className={`sale-entry-tab-item${tab.id === tabId ? " is-active" : ""}`} key={tab.id}>
            <button
              type="button"
              className="sale-entry-tab"
              aria-current={tab.id === tabId ? "page" : undefined}
              onClick={() => onActivateTab(tab.id)}
            >
              {tab.label}
            </button>
            <button
              type="button"
              className="sale-entry-tab-close"
              aria-label={`Close ${tab.label}`}
              onClick={() => onCloseTab(tab.id)}
            >
              <X size={13} />
            </button>
          </div>
        )) : (
          <>
            <button
              type="button"
              className="sale-entry-tab"
              onClick={requestFormClose}
            >
              {isProforma ? "Proforma Invoice" : "Sale"} #{invoiceNumber} <X size={15} />
            </button>
            <a
              className="sale-entry-new-tab"
              href={isProforma ? "/proforma/add" : "/sale/add"}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open a new ${isProforma ? "proforma" : "sale"} in a new tab`}
              title="Open in a new tab"
            >
              <Plus size={16} />
            </a>
          </>
        )}
        {isTabbedEntry && (
          <button
            type="button"
            className="sale-entry-new-tab"
            onClick={onNewTab}
            aria-label={`Open a new ${isEstimate ? "estimate" : "sale"} tab`}
            title={`New ${isEstimate ? "estimate" : "sale"} tab`}
          >
            <Plus size={16} />
          </button>
        )}
        <div className="sale-entry-tools">
          <SystemCalculatorButton label="Open calculator" />
          <button type="button" aria-label="Invoice item settings" title="Invoice item settings" onClick={() => setTableSettingsOpen(true)}><Settings size={18} /></button>
          <button
            type="button"
            aria-label={isTabbedEntry ? `Close ${isEstimate ? "estimate" : "sale"} tab` : isProforma ? "Close proforma invoice" : "Close sale"}
            title={isTabbedEntry ? `Close ${isEstimate ? "estimate" : "sale"} tab` : isProforma ? "Close proforma invoice" : "Close sale"}
            onClick={() => isTabbedEntry ? onCloseTab(tabId) : navigate(isProforma ? "/proforma-invoice" : "/sale-invoice")}
          >
            <X size={19} />
          </button>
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
          {!isProforma && (
            <label className="sale-company-picker">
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
          )}
          <div className="sale-party-picker" ref={partyPickerRef}>
            <label className="sale-customer-name">
              <span className="visually-hidden">{isQuotation ? "Party" : "Search by name or phone"}</span>
              <input
                value={customer}
                onFocus={() => setPartyMenuOpen(true)}
                onChange={(event) => {
                  setCustomer(event.target.value);
                  setPartyId("");
                  setBillingName(event.target.value);
                  setBillingAddress("");
                  setPartyMenuOpen(true);
                }}
                placeholder={isEstimate ? "Party *" : "Search by Name/Phone *"}
                aria-label={isEstimate ? "Party" : "Customer name or phone"}
                aria-expanded={partyMenuOpen}
                aria-controls={partyOptionsId}
              />
              <ChevronDown size={17} />
            </label>
            {partyMenuOpen && (
              <div className="sale-party-dropdown" id={partyOptionsId}>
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
                      setBillingName(party.billingName || party.name);
                      setBillingAddress(partyBillingAddress(party));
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
          {!isProforma && (
            <>
              <input
                className="sale-billing-name"
                value={billingName}
                onChange={(event) => setBillingName(event.target.value)}
                placeholder="Billing Name (Optional)"
                aria-label="Billing name (optional)"
              />
              <input
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="Phone No."
                aria-label="Phone number"
              />
              <textarea
                className="sale-billing-address"
                value={billingAddress}
                onChange={(event) => setBillingAddress(event.target.value)}
                placeholder="Billing Address"
                aria-label="Billing address"
              />
            </>
          )}
          {!isProforma && (
            <div className="sale-bank-details-card">
              <label htmlFor="sale-display-bank-account">Payment Bank Details</label>
              <select
                id="sale-display-bank-account"
                value={displayBankAccountId}
                onChange={(event) => setDisplayBankAccountId(event.target.value)}
              >
                {bankAccounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
              </select>
              <button
                type="button"
                className="sale-add-bank-details-button"
                onClick={() => {
                  setBankTargetIndex(-1);
                  setBankError("");
                  setBankModalOpen(true);
                }}
              >
                <Plus size={14} /> Add Bank Account
              </button>
              {(() => {
                const account = bankAccounts.find((entry) => entry.id === displayBankAccountId) || bankAccounts[0];
                if (!account) return <small>Add a bank account to show payment details.</small>;
                return (
                  <div>
                    <strong>{account.accountHolderName || account.name}</strong>
                    {account.bankName && <span>{account.bankName}</span>}
                    {account.accountNumber && <span>A/C: {account.accountNumber}</span>}
                    {account.ifscCode && <span>IFSC: {account.ifscCode}</span>}
                    {account.upiId && <span>UPI: {account.upiId}</span>}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
        <div className="sale-entry-bill-fields">
          <label>
            <span>{isProforma || isEstimate ? "Ref No." : "Invoice Number"}</span>
            <input
              value={invoiceNumber}
              aria-label={isProforma || isEstimate ? "Reference number" : "Invoice number"}
              onChange={(event) => setInvoiceNumberDraft(event.target.value)}
            />
          </label>
          <label>
            <span>Invoice Date</span>
            <input
              type="text"
              value={invoiceDateDraft}
              onChange={(event) => {
                const value = event.target.value;
                setInvoiceDateDraft(value);
                const parsed = parseDateDisplay(value);
                if (parsed) setInvoiceDate(parsed);
              }}
              onBlur={() => {
                if (!parseDateDisplay(invoiceDateDraft)) setError("Enter Invoice Date in DD/MM/YYYY format.");
              }}
              placeholder="DD/MM/YYYY"
              aria-label="Invoice date"
            />
            <CalendarDays size={15} />
          </label>
          <label className="sale-entry-state-field">
            <span>State of supply</span>
            <div className="sale-state-picker" ref={statePickerRef}>
              <button
                type="button"
                role="combobox"
                aria-label="State of supply"
                aria-haspopup="listbox"
                aria-expanded={stateMenuOpen}
                aria-controls="sale-state-of-supply-options"
                onClick={() => setStateMenuOpen((open) => !open)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") setStateMenuOpen(false);
                }}
              >
                <span>{stateOfSupply || "None"}</span>
              </button>
              {stateMenuOpen && (
                <div
                  className="sale-state-dropdown"
                  id="sale-state-of-supply-options"
                  role="listbox"
                  aria-label="States and union territories"
                >
                  {stateOfSupplyOptions.map((state) => {
                    const value = state === "None" ? "" : state;
                    return (
                      <button
                        type="button"
                        role="option"
                        aria-selected={stateOfSupply === value}
                        key={state}
                        onClick={() => {
                          setStateOfSupply(value);
                          setStateMenuOpen(false);
                        }}
                      >
                        {state}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <ChevronDown size={15} />
          </label>
        </div>
      </div>

      <div className="sale-entry-table-scroll">
        <table
          className={`sale-entry-table${isProforma ? " sale-proforma-table" : ""}`}
          style={{ minWidth: `${tableMinWidth}px` }}
        >
          <thead>
            {isProforma ? (
              <>
                <tr>
                  <th className="sale-row-number" rowSpan="2">#</th>
                  {columnSettings.category && <th rowSpan="2">Category</th>}
                  {columnSettings.code && <th rowSpan="2">Item Code</th>}
                  <th className="sale-item-heading" rowSpan="2">Item</th>
                  {columnSettings.size && <th className="sale-size-heading" rowSpan="2">{itemLabels.size}</th>}
                  {columnSettings.size && <th className="sale-size-result-heading" rowSpan="2">Calculated Size</th>}
                  {columnSettings.hsn && <th rowSpan="2">HSN/SAC Code</th>}
                  {columnSettings.description && <th rowSpan="2">Description</th>}
                  {showDiscountColumn && <th rowSpan="2">Discount</th>}
                  {itemSettingColumns.filter(([key]) => key !== "size").map(([key, label]) => <th key={key} rowSpan="2">{label}</th>)}
                  {enabledCustomFields.map((field) => <th key={field.key} rowSpan="2">{field.name}</th>)}
                  <th rowSpan="2">Qty</th>
                  <th rowSpan="2">Unit</th>
                  <th rowSpan="2">Price/Unit<small>Without Tax</small></th>
                  <th colSpan="2">Tax</th>
                  <th rowSpan="2">Amount</th>
                  <th className="sale-row-actions" rowSpan="2">
                    {renderTableSettings()}
                  </th>
                </tr>
                <tr>
                  <th>%</th>
                  <th>Amount</th>
                </tr>
              </>
            ) : (
              <tr>
                <th className="sale-row-number">#</th>
                {columnSettings.category && <th>Category</th>}
                {columnSettings.code && <th>Item Code</th>}
                <th className="sale-item-heading">Item</th>
                {columnSettings.size && <th className="sale-size-heading">{itemLabels.size}</th>}
                {columnSettings.size && <th className="sale-size-result-heading">Calculated Size</th>}
                {columnSettings.hsn && <th>HSN/SAC Code</th>}
                {columnSettings.description && <th>Description</th>}
                {showDiscountColumn && <th>Discount</th>}
                {itemSettingColumns.filter(([key]) => key !== "size").map(([key, label]) => <th key={key}>{label}</th>)}
                {enabledCustomFields.map((field) => <th key={field.key}>{field.name}</th>)}
                <th>Qty</th>
                <th>Unit</th>
                <th>Price/Unit<small>Without Tax</small></th>
                <th>Tax<small>%</small></th>
                <th>Amount</th>
                <th className="sale-row-actions">
                  {renderTableSettings()}
                </th>
              </tr>
            )}
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                <td>{index + 1}</td>
                {columnSettings.category && <td>
                  <select value={row.category} onChange={(event) => updateRow(index, "category", event.target.value)} aria-label={`Category for row ${index + 1}`}>
                    <option value="ALL">ALL</option>
                    {itemCategoryNames.map((category) => <option key={category} value={category}>{category}</option>)}
                  </select>
                </td>}
                {columnSettings.code && <td><input value={row.code} onChange={(event) => updateRow(index, "code", event.target.value)} aria-label={`Item code for row ${index + 1}`} /></td>}
                <td>
                  <input
                    list={itemOptionsId}
                    value={row.item}
                    onChange={(event) => updateSaleItem(index, event.target.value)}
                    aria-label={`Item for row ${index + 1}`}
                  />
                  <datalist id={itemOptionsId}>
                    {availableItems.map((item) => <option key={item.id} value={item.name} />)}
                  </datalist>
                </td>
                {columnSettings.size && <td className="sale-size-cell">
                  <input
                    type="text"
                    value={row.size}
                    onChange={(event) => updateRow(index, "size", event.target.value)}
                    placeholder="e.g. 16*16"
                    aria-label={`${itemLabels.size} for row ${index + 1}`}
                  />
                </td>}
                {columnSettings.size && <td className="sale-size-result-cell">
                  <output>{sizeResults[index] || "—"}</output>
                </td>}
                {columnSettings.hsn && <td><input value={row.hsn} onChange={(event) => updateRow(index, "hsn", event.target.value)} aria-label={`HSN code for row ${index + 1}`} /></td>}
                {columnSettings.description && <td>
                  <input value={row.description} onChange={(event) => updateRow(index, "description", event.target.value)} aria-label={`Description for row ${index + 1}`} />
                </td>}
                {showDiscountColumn && <td>
                  <input type="number" min="0" max="100" step="0.01" value={row.discount} onChange={(event) => updateRow(index, "discount", event.target.value)} aria-label={`Discount for row ${index + 1}`} />
                </td>}
                {itemSettingColumns.filter(([key]) => key !== "size").map(([key, label]) => (
                  <td key={key}>
                    <input
                      value={row[key] || ""}
                      onChange={(event) => updateRow(index, key, event.target.value)}
                      aria-label={`${label} for row ${index + 1}`}
                    />
                  </td>
                ))}
                {enabledCustomFields.map((field) => (
                  <td key={field.key}>
                    <input
                      value={row.customFields?.[field.key] || ""}
                      onChange={(event) => setRows((current) => current.map((currentRow, rowIndex) => rowIndex === index
                        ? { ...currentRow, customFields: { ...(currentRow.customFields || {}), [field.key]: event.target.value } }
                        : currentRow))}
                      aria-label={`${field.name} for row ${index + 1}`}
                    />
                  </td>
                ))}
                <td><input type="number" min="0" value={row.qty} onChange={(event) => updateRow(index, "qty", event.target.value)} aria-label={`Quantity for row ${index + 1}`} /></td>
                <td>
                  <div
                    className="sale-unit-picker"
                    ref={(element) => {
                      if (element) unitPickerRefs.current.set(index, element);
                      else unitPickerRefs.current.delete(index);
                    }}
                  >
                    <button
                      type="button"
                      className="sale-unit-trigger"
                      aria-label={`Unit for row ${index + 1}`}
                      aria-expanded={unitDropdownIndex === index}
                      onClick={(event) => toggleUnitDropdown(index, event)}
                    >
                      <span>{row.unit || "NONE"}</span><ChevronDown size={14} />
                    </button>
                  </div>
                </td>
                <td><input type="number" min="0" value={row.price} onChange={(event) => updateRow(index, "price", event.target.value)} aria-label={`Price per unit for row ${index + 1}`} /></td>
                <td>
                  <select value={row.tax} onChange={(event) => updateRow(index, "tax", event.target.value)} aria-label={`Tax for row ${index + 1}`}>
                    <option value="0">Select</option><option value="5">5%</option><option value="12">12%</option><option value="18">18%</option><option value="28">28%</option>
                  </select>
                </td>
                {isProforma && <td className="sale-proforma-tax-amount">{formatCurrency(rowTaxTotals[index])}</td>}
                <td className={isProforma ? "sale-proforma-total-amount" : undefined}>{formatCurrency(rowTotals[index])}</td>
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
              <td colSpan={columnsBeforeQuantity}>
                <button type="button" onClick={() => setRows((current) => [...current, createInvoiceRows()[0]])}>ADD ROW</button>
              </td>
              <td>{rows.reduce((sum, row) => sum + (Number(row.qty) || 0), 0)}</td>
              <td colSpan="3">TOTAL</td>
              {isProforma && <td className="sale-proforma-tax-amount">{formatCurrency(taxTotal)}</td>}
              <td className={isProforma ? "sale-proforma-total-amount" : undefined}>{formatCurrency(total)}</td>
              <td />
            </tr>
          </tbody>
        </table>
      </div>

      <div className={`sale-entry-summary${isQuotation ? "" : " sale-summary-payment"}`}>
        <div className="sale-entry-extra-actions">
          {!isProforma && (
            <button type="button" className="sale-extra-button" onClick={() => setTermsOpen((open) => !open)}>
              <List size={17} /> {termsOpen ? "HIDE TERMS & CONDITIONS" : "ADD TERMS & CONDITIONS"}
            </button>
          )}
          {termsOpen && (
            <div className={`sale-terms-editor${isTermsLibraryEnabled ? " sale-proforma-terms-editor" : ""}`}>
              {isTermsLibraryEnabled && <h3>Terms &amp; Conditions</h3>}
              <label>
                <span>Title</span>
                {isTermsLibraryEnabled ? (
                  <div className="sale-terms-picker">
                    <button
                      type="button"
                      className="sale-terms-picker-trigger"
                      aria-label="Terms title"
                      aria-expanded={termsMenuOpen}
                      aria-haspopup="listbox"
                      onClick={() => setTermsMenuOpen((open) => !open)}
                    >
                      <span>{termsTitle}</span><ChevronDown size={16} />
                    </button>
                    {termsMenuOpen && (
                      <div className="sale-terms-picker-menu" role="listbox" aria-label="Terms options">
                        <button type="button" role="option" onClick={openTermsModal}>
                          <Plus size={15} /> Add Terms &amp; Condition
                        </button>
                        <button type="button" role="option" aria-selected={termsTitle === (isProforma ? "Proforma Invoice" : isEstimate ? "Estimate Quotation" : "Sale Invoice")} onClick={() => chooseTerms(isProforma ? "Proforma Invoice" : isEstimate ? "Estimate Quotation" : "Sale Invoice")}>
                          {isProforma ? "Proforma Invoice" : isEstimate ? "Estimate Quotation" : "Sale Invoice"}
                        </button>
                        {customTerms
                          .filter((entry) => Array.isArray(entry.appliesTo) && entry.appliesTo.includes(documentType))
                          .map((entry) => (
                            <button key={entry.title} type="button" role="option" aria-selected={termsTitle === entry.title} onClick={() => chooseTerms(entry.title)}>
                              {entry.title}
                            </button>
                          ))}
                        <button type="button" role="option" aria-selected={termsTitle === "None"} onClick={() => chooseTerms("None")}>
                          None
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <select value={termsTitle} onChange={(event) => setTermsTitle(event.target.value)} aria-label="Terms title">
                    {isEstimate && <><option>Estimate Quotation</option><option>Estimate/Quotation</option></>}
                    <option>Sale Invoice</option><option>Terms &amp; Conditions</option><option>Custom</option>
                  </select>
                )}
              </label>
              {termsTitle !== "None" && (
                <textarea value={terms} onChange={(event) => setTerms(event.target.value)} placeholder="Enter terms and conditions" aria-label="Terms and conditions" />
              )}
              {isTermsLibraryEnabled && termsState.loading && (
                <p className="sale-terms-save-status" role="status">
                  <LoadingIndicator label="Loading saved terms" /> Loading saved terms...
                </p>
              )}
              {isTermsLibraryEnabled && termsError && <p className="sale-terms-modal-error" role="alert">{termsError}</p>}
              {isTermsLibraryEnabled && termsState.saveMessage && <p className="sale-terms-save-status" role="status">{termsState.saveMessage}</p>}
            </div>
          )}
        </div>
        <div className="sale-entry-attachments" ref={paymentPanelRef}>
          {!isQuotation && (
            <div className="sale-payment-controls">
              {paymentRows.map((payment, index) => (
                <div className="sale-inline-payment-row" key={index}>
                  <div className="sale-inline-payment-picker">
                    <span>Payment Type</span>
                    <button
                      type="button"
                      aria-label={`Payment type ${index + 1}`}
                      aria-haspopup="listbox"
                      aria-expanded={paymentTypeMenuIndex === index}
                      disabled={Boolean(editDocument)}
                      onClick={() => setPaymentTypeMenuIndex((openIndex) => openIndex === index ? null : index)}
                    >
                      <span>{payment.type || "Select Type"}</span>
                      <ChevronDown size={15} />
                    </button>
                    {paymentTypeMenuIndex === index && (
                      <div className="sale-inline-payment-menu" role="listbox" aria-label="Payment types">
                        <button
                          type="button"
                          className="sale-inline-add-bank"
                          role="option"
                          onClick={() => {
                            setPaymentTypeMenuIndex(null);
                            setBankTargetIndex(index);
                            setBankError("");
                            setBankModalOpen(true);
                          }}
                        >
                          <Plus size={14} /> Add Bank A/C
                        </button>
                        {["Cash", "Cheque", "UPI", "Bank Transfer", "Razorpay", "Other"].map((type) => (
                            <button
                              type="button"
                              role="option"
                              aria-selected={payment.type === type}
                              key={type}
                              onClick={() => {
                                setPaymentRows((current) => current.map((row, rowIndex) => (
                                  rowIndex === index
                                    ? { ...row, type, bankAccountId: "" }
                                    : row
                                )));
                                setPaymentTypeMenuIndex(null);
                              }}
                            >
                              {type}
                            </button>
                          ))}
                        {bankAccounts.map((account) => (
                          <button
                            type="button"
                            role="option"
                            aria-selected={payment.bankAccountId === account.id}
                            key={account.id}
                            onClick={() => {
                              setPaymentRows((current) => current.map((row, rowIndex) => (
                                rowIndex === index
                                  ? { ...row, type: account.name, bankAccountId: account.id }
                                  : row
                              )));
                              setPaymentTypeMenuIndex(null);
                            }}
                          >
                            {account.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <label className="sale-inline-payment-amount">
                    <span>Amount</span>
                    <input
                      type="number"
                      min="0"
                      max={roundedTotal}
                      step="0.01"
                      value={payment.amount !== ""
                        ? payment.amount
                        : index === 0 && receivedAmount !== null
                          ? receivedAmount
                          : index === 0 && paymentMode === "Cash"
                            ? roundedTotal
                            : ""}
                      onChange={(event) => updatePaymentRow(index, "amount", event.target.value)}
                      readOnly={Boolean(editDocument)}
                      aria-label={`Payment amount ${index + 1}`}
                    />
                  </label>
                  {paymentRows.length > 1 && (
                    <button
                      type="button"
                      className="sale-inline-remove-payment"
                      aria-label={`Remove payment ${index + 1}`}
                      disabled={Boolean(editDocument)}
                      onClick={() => removePaymentRow(index)}
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              ))}
              <div className="sale-inline-payment-footer">
                <button type="button" className="sale-inline-add-payment" disabled={Boolean(editDocument)} onClick={addPaymentRow}>
                  <Plus size={15} /> Add Payment type
                </button>
                <strong>Total payment: {formatCurrency(paymentTotal)} / {formatCurrency(roundedTotal)}</strong>
              </div>
              {bankAccountsError && <p className="sale-inline-payment-error" role="alert">{bankAccountsError}</p>}
            </div>
          )}
          <div className="sale-entry-attachment-tools">
            <label className="sale-description-field">
              <span><FileText size={16} /> Description</span>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Add a description"
                aria-label="Description"
                rows="3"
              />
            </label>
            <div className="sale-file-actions">
              <div className="sale-file-control">
                <label className="sale-extra-button sale-file-button">
                  <Image size={16} /> <span>Add Image</span>
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    aria-label="Attach image"
                    onChange={(event) => setInvoiceImage(event.target.files?.[0] || null)}
                  />
                </label>
                {invoiceImage && (
                  <div className="sale-file-name">
                    <span title={invoiceImage.name}>{invoiceImage.name}</span>
                    <button
                      type="button"
                      aria-label="Remove attached image"
                      onClick={() => {
                        setInvoiceImage(null);
                        if (imageInputRef.current) imageInputRef.current.value = "";
                      }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>
              <div className="sale-file-control">
                <label className="sale-extra-button sale-file-button">
                  <FileText size={16} /> <span>Add Document</span>
                  <input
                    ref={documentInputRef}
                    type="file"
                    aria-label="Attach document"
                    onChange={(event) => setInvoiceDocument(event.target.files?.[0] || null)}
                  />
                </label>
                {invoiceDocument && (
                  <div className="sale-file-name">
                    <span title={invoiceDocument.name}>{invoiceDocument.name}</span>
                    <button
                      type="button"
                      aria-label="Remove attached document"
                      onClick={() => {
                        setInvoiceDocument(null);
                        if (documentInputRef.current) documentInputRef.current.value = "";
                      }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="sale-entry-grand-total">
          <label><input type="checkbox" checked={roundOff} onChange={(event) => setRoundOff(event.target.checked)} /> Round Off</label>
          <output className="sale-round-off-value" aria-label="Round off amount">{formatCurrency(roundOff ? roundedTotal - total : 0, true)}</output>
          <strong>Total</strong>
          <output>{formatCurrency(roundedTotal)}</output>
          {!isQuotation && <>
            <label className="sale-received-label">Received
              <input
                type="number"
                min="0"
                max={roundedTotal}
                step="0.01"
                value={receivedAmount === null ? (paymentMode === "Cash" ? roundedTotal : "") : receivedAmount}
                onChange={(event) => updatePaymentRow(0, "amount", event.target.value)}
                readOnly={Boolean(editDocument) || paymentRows.length > 1}
                title={editDocument || paymentRows.length > 1 ? "Set amounts in the payment rows above." : "Amount received for this invoice"}
                aria-label="Received amount"
              />
            </label>
          </>}
          <strong>Balance</strong>
          <output aria-label="Balance amount">{formatCurrency(balance)}</output>
        </div>
      </div>

      {error && <p className="sale-entry-error" role="alert">{error}</p>}
      <footer className="sale-entry-footer">
        <span />
        <div className="sale-entry-footer-actions">
          {!isProforma && <button type="button" className="sale-share-button" onClick={openDraftPreview}><Eye size={16} /> Preview</button>}
          <div className="sale-share-wrap">
            <button type="button" className="sale-share-button" aria-expanded={shareOpen} onClick={() => setShareOpen((open) => !open)}>
              Share <ChevronDown size={15} />
            </button>
            {shareOpen && (
              <div className="sale-share-menu">
                <button type="button" onClick={shareInvoice}>Share via device</button>
                <button type="button" onClick={() => { shareViaWhatsApp(shareMessage); setShareOpen(false); }}>Share by WhatsApp</button>
                <button type="button" onClick={() => { shareViaEmail(`${shareTitle} #${nextNumber}`, shareMessage); setShareOpen(false); }}>Share by email</button>
              </div>
            )}
          </div>
          <button type="button" className="sale-save-button" onClick={() => saveInvoice()} disabled={savingInvoice}>
            {savingInvoice && <LoadingIndicator label="Saving invoice" />} {savingInvoice ? "Saving..." : "Save"}
          </button>
        </div>
      </footer>
      {previewInvoice && (
        <InvoicePreviewModal
          invoice={previewInvoice}
          business={business}
          theme={theme}
          onThemeChange={setTheme}
          onSaveClose={closePreview}
          saved={previewSaved}
          documentType={documentType}
          columnSettings={{ ...columnSettings, discount: showDiscountColumn }}
          itemSettingColumns={itemSettingColumns}
          enabledCustomFields={enabledCustomFields}
        />
      )}
      {isAddPartyOpen && (
        <PartyModal
          onClose={() => setIsAddPartyOpen(false)}
          onSave={saveNewParty}
          error={partyModalError}
        />
      )}
      {unitModal && createPortal(
        <AddInvoiceUnitModal
          name={unitModal.name}
          shortName={unitModal.shortName}
          error={unitModalError}
          saving={unitSaving}
          onNameChange={(name) => setUnitModal((current) => ({ ...current, name }))}
          onShortNameChange={(shortName) => setUnitModal((current) => ({ ...current, shortName }))}
          onClose={requestUnitClose}
          onSubmit={saveNewUnit}
        />,
        document.body,
      )}
      {tableSettingsOpen && tableSettingsPosition && createPortal(
        <div
          className="sale-table-settings-menu sale-table-settings-menu-portal"
          role="group"
          aria-label="Invoice item columns"
          ref={tableSettingsMenuRef}
          style={{ top: tableSettingsPosition.top, left: tableSettingsPosition.left }}
        >
          {invoiceColumnOptions.map(([key, label]) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={columnSettings[key] || (key === "discount" && itemSettings.discount === true)}
                onChange={(event) => setColumnSettings((current) => ({ ...current, [key]: event.target.checked }))}
              />
              {label}
            </label>
          ))}
          <button
            type="button"
            className="sale-table-settings-more"
            onClick={() => {
              setTableSettingsOpen(false);
              setTableSettingsPosition(null);
              setItemSettingsOpen(true);
            }}
          >
            <Settings size={16} /> More Settings
          </button>
        </div>,
        document.body,
      )}
      {unitDropdownIndex !== null && unitDropdownPosition && createPortal(
        <div
          className={`sale-unit-menu ${unitDropdownPosition.placement}`}
          ref={unitMenuRef}
          style={{
            top: unitDropdownPosition.top,
            left: unitDropdownPosition.left,
            width: unitDropdownPosition.width,
            maxHeight: unitDropdownPosition.maxHeight,
          }}
        >
          <label className="sale-unit-search">
            <Search size={15} />
            <input
              autoFocus
              value={unitSearch}
              onChange={(event) => setUnitSearch(event.target.value)}
              placeholder="Search"
              aria-label="Search units"
            />
          </label>
          <button
            type="button"
            className="sale-unit-add"
            onClick={() => {
              setUnitModal({ rowIndex: unitDropdownIndex, name: "", shortName: "" });
              setUnitModalError("");
              setUnitDropdownIndex(null);
            }}
          >
            <Plus size={15} /> Add New Unit
          </button>
          <div className="sale-unit-options" role="listbox" aria-label="Units">
            <button
              type="button"
              role="option"
              aria-selected={rows[unitDropdownIndex]?.unit === "NONE"}
              onClick={() => {
                updateRow(unitDropdownIndex, "unit", "NONE");
                setUnitDropdownIndex(null);
              }}
            >
              NONE
            </button>
            {visibleUnitChoices.map((unit) => {
              const value = unitValue(unit);
              return (
                <button
                  type="button"
                  role="option"
                  aria-selected={rows[unitDropdownIndex]?.unit === value}
                  key={`${value}-${unit.name}`}
                  onClick={() => {
                    updateRow(unitDropdownIndex, "unit", value);
                    setUnitDropdownIndex(null);
                  }}
                >
                  {unit.name}{unit.shortName ? ` (${unit.shortName})` : ""}
                </button>
              );
            })}
            {visibleUnitChoices.length === 0 && <p>No units found.</p>}
          </div>
          {unitLoadError && <p className="sale-unit-error" role="alert">{unitLoadError}</p>}
        </div>,
        document.body,
      )}
      {bankModalOpen && (
        <div className="sale-bank-account-backdrop purchase-bank-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !bankSaving) requestBankClose();
        }}>
          <section className="purchase-bank-dialog" role="dialog" aria-modal="true" aria-labelledby="sale-bank-account-title">
            <header>
              <h2 id="sale-bank-account-title">Add Bank Account</h2>
              <button type="button" aria-label="Close bank account dialog" disabled={bankSaving} onClick={requestBankClose}>
                <X size={20} />
              </button>
            </header>
            <div className="purchase-bank-form-grid">
              <label>
                <span>Account Display Name <b>*</b></span>
                <input autoFocus value={bankForm.name} onChange={(event) => updateBankForm("name", event.target.value)} placeholder="Enter Account Display Name" />
              </label>
              <label>
                <span>Opening Balance</span>
                <input type="number" value={bankForm.openingBalance} onChange={(event) => updateBankForm("openingBalance", event.target.value)} placeholder="Enter Opening Balance" />
              </label>
              <label>
                <span>As of Date</span>
                <input type="date" value={bankForm.asOfDate} onChange={(event) => updateBankForm("asOfDate", event.target.value)} />
              </label>
              {showBankFields && (
                <>
                  <label>
                    <span>Account Number</span>
                    <input value={bankForm.accountNumber} onChange={(event) => updateBankForm("accountNumber", event.target.value)} placeholder="Enter Account Number" />
                  </label>
                  <label className="purchase-bank-ifsc">
                    <span>IFSC Code</span>
                    <input value={bankForm.ifscCode} onChange={(event) => updateBankForm("ifscCode", event.target.value)} placeholder="Enter IFSC" />
                    <Search size={16} />
                  </label>
                  <label>
                    <span>UPI ID for QR Code</span>
                    <input value={bankForm.upiId} onChange={(event) => updateBankForm("upiId", event.target.value)} placeholder="Enter UPI ID" />
                  </label>
                  <label>
                    <span>Bank Name</span>
                    <BankNameSelect value={bankForm.bankName} onChange={(event) => updateBankForm("bankName", event.target.value)} />
                  </label>
                  <label>
                    <span>Account Holder Name</span>
                    <input value={bankForm.accountHolderName} onChange={(event) => updateBankForm("accountHolderName", event.target.value)} placeholder="Enter Account Holder Name" />
                  </label>
                </>
              )}
            </div>
            <button type="button" className="purchase-bank-more-fields" onClick={() => setShowBankFields((visible) => !visible)}>
              <Plus size={16} /> {showBankFields ? "Show fewer fields" : "Add more fields"}
            </button>
            <div className="purchase-bank-checks">
              <label>
                <input type="checkbox" checked={bankForm.printOfflineUpiQr} onChange={(event) => updateBankForm("printOfflineUpiQr", event.target.checked)} />
                Print offline UPI QR on Invoices (Only UPI, No automatic reconciliation)
              </label>
              <label>
                <input type="checkbox" checked={bankForm.printBankDetails} onChange={(event) => updateBankForm("printBankDetails", event.target.checked)} />
                Print Bank Details on Invoices
              </label>
            </div>
            {bankError && <p className="purchase-bank-error" role="alert">{bankError}</p>}
            <footer>
              <button type="button" disabled={bankSaving} onClick={requestBankClose}>Cancel</button>
              <button type="button" className="purchase-bank-save" disabled={bankSaving} onClick={saveBankAccount}>
                {bankSaving && <LoadingIndicator label="Saving bank account" />} {bankSaving ? "Saving..." : "Save Details"}
              </button>
            </footer>
          </section>
        </div>
      )}
      {itemSettingsOpen && (
        <div className="sale-item-settings-overlay">
          <SettingsPage initialCategory="Item" onClose={() => setItemSettingsOpen(false)} />
        </div>
      )}
      {termsModalOpen && (
        <div className="sale-terms-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeTermsModal();
        }}>
          <form className={`sale-terms-modal${isEstimate ? " sale-estimate-terms-modal" : ""}`} onSubmit={saveCustomTerms} role="dialog" aria-modal="true" aria-labelledby="sale-terms-modal-title">
            <header>
              <h2 id="sale-terms-modal-title">Add Terms &amp; Conditions</h2>
              <button type="button" aria-label="Close dialog" disabled={termsSaving} onClick={closeTermsModal}><X size={20} /></button>
            </header>
            <label>
              <span>Title</span>
              <input
                autoFocus
                maxLength={80}
                value={termsDraft.title}
                onChange={(event) => setTermsDraft((current) => ({ ...current, title: event.target.value }))}
                placeholder="Enter title"
              />
            </label>
            <label>
              <span>Terms &amp; Conditions</span>
              <textarea
                rows={4}
                value={termsDraft.content}
                onChange={(event) => setTermsDraft((current) => ({ ...current, content: event.target.value }))}
                placeholder="Enter terms and conditions"
              />
            </label>
            <fieldset>
              <legend>Applicable for</legend>
              <div className="sale-terms-applications">
                {termsApplicationOptions.map(([value, label]) => (
                  <label key={value}>
                    <input
                      type="checkbox"
                      checked={termsApplyTo.includes(value)}
                      onChange={(event) => setTermsApplyTo((current) => (
                        event.target.checked
                          ? [...current, value]
                          : current.filter((entry) => entry !== value)
                      ))}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {termsModalError && <p className="sale-terms-modal-error" role="alert">{termsModalError}</p>}
            <footer>
              <button type="button" disabled={termsSaving} onClick={closeTermsModal}>Cancel</button>
              <button type="submit" disabled={termsSaving}>
                {termsSaving && <LoadingIndicator label="Saving terms" />}
                {termsSaving ? "Saving..." : "Save Changes"}
              </button>
            </footer>
          </form>
        </div>
      )}
    </section>
  );
}

function AddInvoiceUnitModal({
  name, shortName, error, saving, onNameChange, onShortNameChange, onClose, onSubmit,
}) {
  return (
    <div
      className="sale-unit-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <form className="sale-unit-modal" onSubmit={onSubmit} role="dialog" aria-modal="true" aria-labelledby="sale-unit-modal-title">
        <header>
          <h2 id="sale-unit-modal-title">Add New Unit</h2>
          <button type="button" aria-label="Close dialog" disabled={saving} onClick={onClose}><X size={20} /></button>
        </header>
        <label className="sale-unit-modal-name">
          <span>Unit Name</span>
          <input
            autoFocus
            required
            maxLength={80}
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
            placeholder="e.g., BUNDLES"
          />
        </label>
        <input
          maxLength={20}
          value={shortName}
          onChange={(event) => onShortNameChange(event.target.value)}
          placeholder="Shortname"
          aria-label="Shortname"
        />
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" disabled={saving} onClick={onClose}>Cancel</button>
          <button type="submit" disabled={saving}>
            {saving && <LoadingIndicator label="Saving unit" />} {saving ? "Saving..." : "Save"}
          </button>
        </footer>
      </form>
    </div>
  );
}
