import { useState } from "react";
import { useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import SystemCalculatorButton from "@/shared/components/SystemCalculatorButton";
import { getActiveBusinessId } from "@/features/businesses/businessStorage";
import SettingsPage from "@/features/settings/SettingsPage";
import { shareViaEmail, shareViaWhatsApp } from "@/shared/utils/sharing";
import {
  BadgeCheck,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  FileText,
  Image,
  Plus,
  Settings,
  Truck,
  X,
} from "lucide-react";

const STORAGE_KEY = "vyapar-delivery-challans";

function readChallans() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return { challans: [], error: "" };
    const challans = JSON.parse(stored);
    if (!Array.isArray(challans)) throw new Error("Saved delivery challan data is invalid.");
    return { challans, error: "" };
  } catch {
    return {
      challans: [],
      error: "Delivery challans could not be loaded. Please check this browser's storage.",
    };
  }
}

function dateInputValue(date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

function formatAmount(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
}

function createRows() {
  return [
    { category: "ALL", item: "", code: "", hsn: "", description: "", customFields: {}, discount: "", mrp: "", serial: "", batch: "", expiry: "", manufacturingDate: "", model: "", size: "", qty: "", unit: "NONE", price: "", tax: "0" },
    { category: "ALL", item: "", code: "", hsn: "", description: "", customFields: {}, discount: "", mrp: "", serial: "", batch: "", expiry: "", manufacturingDate: "", model: "", size: "", qty: "", unit: "NONE", price: "", tax: "0" },
  ];
}

export default function DeliveryChallanPage() {
  const navigate = useNavigate();
  const [stored] = useState(readChallans);
  const openNewChallan = () => navigate("/delivery-challan/add");

  return (
    <section className="delivery-challan-page">
      <header className="delivery-challan-heading">DELIVERY CHALLAN</header>
      <section className="delivery-challan-panel">
        {stored.error && <p className="sales-storage-error" role="alert">{stored.error}</p>}
        {stored.challans.length === 0 ? (
          <div className="delivery-challan-empty">
            <span className="delivery-challan-illustration" aria-hidden="true">
              <span className="delivery-challan-paper"><ClipboardCheck size={56} /></span>
              <span className="delivery-challan-truck"><Truck size={66} /></span>
              <BadgeCheck className="delivery-challan-check" size={32} />
            </span>
            <p>Make &amp; share delivery challan with your customers &amp; convert it to sale whenever you want.</p>
            <button type="button" className="delivery-challan-first-button" onClick={openNewChallan}>
              Add Your First Delivery Challan
            </button>
          </div>
        ) : (
          <div className="delivery-challan-list">
            <div className="delivery-challan-list-heading">
              <h1>Delivery Challans</h1>
              <button type="button" className="delivery-challan-first-button" onClick={openNewChallan}>
                <Plus size={16} /> Add Delivery Challan
              </button>
            </div>
            {stored.challans.map((challan) => (
              <article className="delivery-challan-row" key={challan.id}>
                <div>
                  <strong>Delivery Challan #{challan.number}</strong>
                  <span>{challan.party} · {challan.invoiceDate} · Due {challan.dueDate}</span>
                </div>
                <strong>{formatAmount(challan.total)}</strong>
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}

export function DeliveryChallanForm() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const settingsBusiness = useSelector((store) => {
    const activeId = getActiveBusinessId();
    return (store.businesses || []).find((entry) => entry.id === activeId)
      || (store.businesses || [])[0]
      || null;
  });
  const itemSettings = settingsBusiness?.settings?.item || {};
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
  const enabledCustomFields = Array.isArray(itemSettings.customFields)
    ? itemSettings.customFields
      .map((field, index) => ({ ...field, key: `customField_${index}` }))
      .filter((field) => field.enabled && String(field.name || "").trim())
    : [];
  const sourceInvoice = state?.sourceInvoice;
  const [party, setParty] = useState(sourceInvoice?.partyName || "");
  const [invoiceDate, setInvoiceDate] = useState(sourceInvoice?.date
    ? String(sourceInvoice.date).slice(0, 10)
    : dateInputValue(new Date()));
  const [dueDate, setDueDate] = useState(sourceInvoice?.dueDate
    ? String(sourceInvoice.dueDate).slice(0, 10)
    : dateInputValue(new Date()));
  const [stateOfSupply, setStateOfSupply] = useState(sourceInvoice?.stateOfSupply || "");
  const [rows, setRows] = useState(() => {
    if (!sourceInvoice?.items?.length) return createRows();
    return [
      ...sourceInvoice.items.map((item) => ({
        ...createRows()[0],
        ...item,
        category: item.category || "ALL",
        item: item.name || "",
        hsn: item.hsn || "",
        customFields: item.customFields && typeof item.customFields === "object" ? item.customFields : {},
        qty: String(item.qty ?? ""),
        unit: item.unit || "NONE",
        price: String(item.price ?? ""),
        tax: String(item.taxPct ?? 0),
      })),
      createRows()[0],
    ];
  });
  const [columnSettings, setColumnSettings] = useState({
    category: true,
    code: false,
    hsn: false,
    description: true,
    discount: false,
  });
  const [tableSettingsOpen, setTableSettingsOpen] = useState(false);
  const [itemSettingsOpen, setItemSettingsOpen] = useState(false);
  const [roundOff, setRoundOff] = useState(true);
  const [roundOffValue, setRoundOffValue] = useState("");
  const [terms, setTerms] = useState(sourceInvoice?.terms || "");
  const [termsOpen, setTermsOpen] = useState(false);
  const [description, setDescription] = useState(sourceInvoice?.description || "");
  const [shareOpen, setShareOpen] = useState(false);
  const [error, setError] = useState("");
  const stored = readChallans();
  const challanNumber = stored.challans.reduce(
    (largest, challan) => Math.max(largest, Number(challan.number) || 0),
    0,
  ) + 1;
  const rowAmounts = rows.map((row) => {
    const subtotal = (Number(row.qty) || 0) * (Number(row.price) || 0);
    return subtotal + subtotal * ((Number(row.tax) || 0) / 100);
  });
  const subtotal = rowAmounts.reduce((total, amount) => total + amount, 0);
  const total = roundOff ? Math.round(subtotal + (Number(roundOffValue) || 0)) : subtotal;
  const showCategory = columnSettings.category && itemSettings.category !== false;
  const showDescription = columnSettings.description && itemSettings.description === true;
  const showDiscount = columnSettings.discount || itemSettings.discount === true;
  const leadingColumnCount = 1 + Number(showCategory) + Number(columnSettings.code) + 1
    + Number(columnSettings.hsn) + Number(showDescription) + itemSettingColumns.length + enabledCustomFields.length;
  const customColumnOptions = [
    ["category", "Item Category"],
    ["code", "Item Code"],
    ["hsn", "HSN/SAC Code"],
    ["description", itemLabels.description],
    ["discount", "Discount"],
  ];
  const shareTitle = `Delivery Challan #${challanNumber}`;
  const shareMessage = `${shareTitle}\nParty: ${party.trim() || "Not selected"}\nTotal: ${formatAmount(total)}`;

  const updateRow = (rowIndex, field, value) => {
    setRows((current) => current.map((row, index) =>
      index === rowIndex ? { ...row, [field]: value } : row,
    ));
  };

  const saveChallan = () => {
    if (stored.error) {
      setError(stored.error);
      return;
    }
    if (!party.trim()) {
      setError("Enter a customer name before saving the delivery challan.");
      return;
    }
    const items = rows.filter((row) => row.item.trim() && Number(row.qty) > 0);
    if (items.length === 0) {
      setError("Add at least one item with a quantity greater than zero.");
      return;
    }

    const challan = {
      id: `delivery-challan-${challanNumber}`,
      number: challanNumber,
      party: party.trim(),
      invoiceDate,
      dueDate,
      stateOfSupply,
      description: description.trim(),
      terms: terms.trim(),
      total,
      items: items.map((row) => ({ ...row })),
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify([challan, ...stored.challans]));
      navigate("/delivery-challan");
    } catch {
      setError("The delivery challan could not be saved to this browser. Check available storage and try again.");
    }
  };

  return (
    <section className="sale-entry-page">
      <header className="sale-entry-tabs">
        <button type="button" className="sale-entry-tab" onClick={() => navigate("/delivery-challan")}>
          Delivery Challan #{challanNumber} <X size={15} />
        </button>
        <span className="sale-entry-new-tab" aria-hidden="true"><Plus size={16} /></span>
        <div className="sale-entry-tools">
          <SystemCalculatorButton label="Open calculator" />
          <button type="button" aria-label="Challan settings" title="Challan settings"><Settings size={18} /></button>
          <button type="button" aria-label="Close delivery challan" title="Close delivery challan" onClick={() => navigate("/delivery-challan")}><X size={19} /></button>
        </div>
      </header>

      <header className="sale-entry-heading">
        <h1>Delivery Challan</h1>
      </header>

      <div className="sale-entry-details delivery-challan-details">
        <div className="sale-entry-customer">
          <label className="sale-customer-name">
            <span className="visually-hidden">Search by name or phone</span>
            <input value={party} onChange={(event) => setParty(event.target.value)} placeholder="Search by Name/Phone *" aria-label="Customer name or phone" />
            <ChevronDown size={17} />
          </label>
        </div>
        <div className="sale-entry-bill-fields">
          <label>
            <span>Challan No.</span>
            <input value={challanNumber} aria-label="Challan number" readOnly />
          </label>
          <label>
            <span>Invoice Date</span>
            <input type="date" value={invoiceDate} onChange={(event) => setInvoiceDate(event.target.value)} aria-label="Invoice date" />
            <CalendarDays size={15} />
          </label>
          <label>
            <span>Due Date</span>
            <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} aria-label="Due date" />
            <CalendarDays size={15} />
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
              {showCategory && <th>Category</th>}
              {columnSettings.code && <th>Item Code</th>}
              <th className="sale-item-heading">Item</th>
              {columnSettings.hsn && <th>HSN/SAC Code</th>}
              {showDescription && <th>{itemLabels.description}</th>}
              {itemSettingColumns.map(([key, label]) => <th key={key}>{label}</th>)}
              {enabledCustomFields.map((field) => <th key={field.key}>{field.name}</th>)}
              <th>Qty</th>
              <th>Unit</th>
              <th>Price/Unit<small>Without Tax</small></th>
              <th>Tax<small>%</small></th>
              {showDiscount && <th>Discount<small>%</small></th>}
              <th>Amount</th>
              <th className="sale-row-actions">
                <div className="sale-table-settings">
                  <button type="button" aria-label="More item settings" aria-expanded={tableSettingsOpen} onClick={() => setTableSettingsOpen((open) => !open)}>
                    <Settings size={17} />
                  </button>
                  {tableSettingsOpen && (
                    <div className="sale-table-settings-menu" role="group" aria-label="Delivery challan item columns">
                      {customColumnOptions.map(([key, label]) => (
                        <label key={key}>
                          <input
                            type="checkbox"
                            checked={key === "category"
                              ? showCategory
                              : key === "description"
                                ? showDescription
                                : key === "discount"
                                  ? showDiscount
                                  : Boolean(columnSettings[key])}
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
                          setItemSettingsOpen(true);
                        }}
                      >
                        <Settings size={16} /> More Settings
                      </button>
                    </div>
                  )}
                  <button type="button" aria-label="Add item row" onClick={() => setRows((current) => [...current, createRows()[0]])}>
                    <Plus size={19} />
                  </button>
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                <td>{index + 1}</td>
                {showCategory && <td>
                  <select value={row.category} onChange={(event) => updateRow(index, "category", event.target.value)} aria-label={`Category for row ${index + 1}`}>
                    <option>ALL</option><option>Goods</option><option>Services</option>
                  </select>
                </td>}
                {columnSettings.code && <td><input value={row.code || ""} onChange={(event) => updateRow(index, "code", event.target.value)} aria-label={`Item code for row ${index + 1}`} /></td>}
                <td><input value={row.item} onChange={(event) => updateRow(index, "item", event.target.value)} aria-label={`Item for row ${index + 1}`} /></td>
                {columnSettings.hsn && <td><input value={row.hsn || ""} onChange={(event) => updateRow(index, "hsn", event.target.value)} aria-label={`HSN/SAC code for row ${index + 1}`} /></td>}
                {showDescription && <td><input value={row.description || ""} onChange={(event) => updateRow(index, "description", event.target.value)} aria-label={`${itemLabels.description} for row ${index + 1}`} /></td>}
                {itemSettingColumns.map(([key, label]) => (
                  <td key={key}>
                    <input
                      value={row[key] || ""}
                      placeholder={key === "expiry" ? itemSettings.expiryFormat || "mm/yy" : key === "manufacturingDate" ? itemSettings.manufacturingDateFormat || "dd/mm/yy" : undefined}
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
                {showDiscount && <td><input type="number" min="0" value={row.discount || ""} onChange={(event) => updateRow(index, "discount", event.target.value)} aria-label={`Discount for row ${index + 1}`} /></td>}
                <td>{formatAmount(rowAmounts[index])}</td>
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
              <td colSpan={leadingColumnCount}><button type="button" onClick={() => setRows((current) => [...current, createRows()[0]])}>ADD ROW</button></td>
              <td>{rows.reduce((count, row) => count + (Number(row.qty) || 0), 0)}</td>
              <td colSpan={3 + Number(showDiscount)}>TOTAL</td>
              <td>{formatAmount(subtotal)}</td>
              <td />
            </tr>
          </tbody>
        </table>
      </div>

      <div className="sale-entry-summary delivery-challan-summary">
        <div className="sale-entry-extra-actions">
          <button type="button" className="sale-extra-button" onClick={() => setTermsOpen((open) => !open)}>
            <FileText size={17} /> {termsOpen ? "HIDE TERMS & CONDITIONS" : "ADD TERMS & CONDITIONS"}
          </button>
          {termsOpen && <textarea value={terms} onChange={(event) => setTerms(event.target.value)} placeholder="Enter terms and conditions" aria-label="Terms and conditions" />}
        </div>
        <div className="sale-entry-attachments delivery-challan-attachments">
          <label className="sale-extra-button delivery-challan-description">
            <FileText size={16} /> ADD DESCRIPTION
            <input type="text" value={description} onChange={(event) => setDescription(event.target.value)} aria-label="Description" />
          </label>
          <label className="sale-extra-button sale-file-button">
            <Image size={16} /> ADD IMAGE
            <input type="file" accept="image/*" aria-label="Add image" />
          </label>
          <label className="sale-extra-button sale-file-button">
            <FileText size={16} /> ADD DOCUMENT
            <input type="file" aria-label="Add document" />
          </label>
        </div>
        <div className="sale-entry-grand-total">
          <label><input type="checkbox" checked={roundOff} onChange={(event) => setRoundOff(event.target.checked)} /> Round Off</label>
          <input type="number" value={roundOffValue} onChange={(event) => setRoundOffValue(event.target.value)} aria-label="Round off adjustment" />
          <strong>Total</strong>
          <output>{formatAmount(total)}</output>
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
                <button type="button" onClick={() => { shareViaWhatsApp(shareMessage); setShareOpen(false); }}>Share by WhatsApp</button>
                <button type="button" onClick={() => { shareViaEmail(shareTitle, shareMessage); setShareOpen(false); }}>Share by email</button>
              </div>
            )}
          </div>
          <button type="button" className="sale-save-button" onClick={saveChallan}>Save</button>
        </div>
      </footer>
      {itemSettingsOpen && (
        <div className="sale-item-settings-overlay">
          <SettingsPage initialCategory="Item" onClose={() => setItemSettingsOpen(false)} />
        </div>
      )}
    </section>
  );
}
