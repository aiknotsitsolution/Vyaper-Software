import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import SystemCalculatorButton from "@/shared/components/SystemCalculatorButton";
import { PartyModal } from "@/features/parties/PartiesPage";
import { createParty, listParties } from "@/features/parties/partiesApi";
import {
  getActiveBusinessId,
  getBusinessDefaultVersion,
  saveActiveBusinessOverride,
} from "@/features/businesses/businessStorage";
import SettingsPage from "@/features/settings/SettingsPage";
import { createUnit, listUnits } from "@/features/items/itemsApi";
import { useItemCategories } from "@/features/items/useItemCategories";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";
import { LoadingIndicator } from "@/shared/components/LoadingIndicator";
import { notify } from "@/shared/notifications/toastQueue";
import { InvoicePreviewModal } from "@/features/sales/SalesPage";
import { shareViaDevice, shareViaEmail, shareViaWhatsApp } from "@/shared/utils/sharing";
import {
  BadgeCheck,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  FileText,
  Image,
  MoreVertical,
  Plus,
  Search,
  Settings,
  Truck,
  X,
} from "lucide-react";

const STORAGE_KEY = "vyapar-delivery-challans";
const PREVIEW_PREFERENCE_KEY = "vyapar-hide-invoice-preview";
const RETURN_DIALOG_PREFERENCE_KEY = "vyapar-delivery-challan-skip-return-goods";

const defaultUnits = [
  { name: "BAGS", shortName: "Bag" },
  { name: "BOTTLES", shortName: "Btl" },
  { name: "BOX", shortName: "Box" },
  { name: "BUNDLES", shortName: "Bdl" },
  { name: "CANS", shortName: "Can" },
  { name: "CARTONS", shortName: "Ctn" },
  { name: "CUBIC METER", shortName: "Mtq" },
  { name: "DAY", shortName: "Day" },
  { name: "DOZENS", shortName: "Dzn" },
  { name: "GRAMMES", shortName: "Gm" },
  { name: "HOUR", shortName: "Hur" },
  { name: "KILOGRAMS", shortName: "Kg" },
  { name: "KILOMETER", shortName: "Kmt" },
  { name: "LITRE", shortName: "Ltr" },
  { name: "METERS", shortName: "Mtr" },
  { name: "MILILITRE", shortName: "Ml" },
  { name: "NUMBERS", shortName: "Nos" },
  { name: "PACKS", shortName: "Pac" },
  { name: "PAIRS", shortName: "Prs" },
  { name: "PIECES", shortName: "Pcs" },
  { name: "QUINTAL", shortName: "Qtl" },
  { name: "ROLLS", shortName: "Rol" },
  { name: "SERVICE", shortName: "Ser" },
  { name: "SET", shortName: "Set" },
  { name: "SQUARE FEET", shortName: "Sqf" },
  { name: "SQUARE METERS", shortName: "Sqm" },
  { name: "TABLETS", shortName: "Tbs" },
  { name: "TON / METRIC TON", shortName: "Ton" },
  { name: "UNIT", shortName: "Unit" },
];

function unitValue(unit) {
  return unit.shortName || unit.name;
}

function preferenceIsEnabled(key) {
  try {
    return window.localStorage.getItem(key) === "true";
  } catch {
    return false;
  }
}

function readPreviewTheme() {
  try {
    return window.localStorage.getItem("vyapar-invoice-theme") || "tally";
  } catch {
    return "tally";
  }
}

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

function calculateSizeExpression(value) {
  const factors = String(value || "").split("*").map((factor) => factor.trim());
  if (factors.length < 2 || factors.some((factor) => !/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(factor))) return "";

  const result = factors.reduce((product, factor) => product * Number(factor), 1);
  if (!Number.isFinite(result)) return "";

  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 4 }).format(result);
}

function formatAmount(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
}

function buildSaleSource(challans, returnQuantities = {}) {
  const firstChallan = challans[0];
  const items = challans.flatMap((challan) => (challan.items || []).map((item, index) => {
    const shipped = Number(item.qty) || 0;
    const returned = Number(returnQuantities[challan.id]?.[index]) || 0;
    return {
      ...item,
      name: item.item || item.name || "",
      qty: Math.max(0, shipped - returned),
      taxPct: Number(item.taxPct ?? item.tax) || 0,
    };
  })).filter((item) => item.name.trim() && item.qty > 0);

  return {
    id: `delivery-challan-${challans.map((challan) => challan.id).join("-")}`,
    partyName: firstChallan.party,
    partyId: firstChallan.partyId || "",
    date: firstChallan.invoiceDate,
    dueDate: firstChallan.dueDate,
    stateOfSupply: firstChallan.stateOfSupply,
    terms: firstChallan.terms,
    termsTitle: "Delivery Challan",
    items,
    deliveryChallanIds: challans.map((challan) => challan.id),
  };
}

function buildPreviewInvoice(challan) {
  const items = (challan.items || []).map((item) => ({
    ...item,
    name: item.item || item.name || "",
    taxPct: Number(item.taxPct ?? item.tax) || 0,
  }));
  const subTotal = items.reduce((sum, item) => sum + (Number(item.qty) || 0) * (Number(item.price) || 0), 0);
  const taxTotal = items.reduce((sum, item) => (
    sum + (Number(item.qty) || 0) * (Number(item.price) || 0) * (Number(item.taxPct) || 0) / 100
  ), 0);
  return {
    ...challan,
    partyName: challan.party,
    date: challan.invoiceDate,
    subTotal,
    taxTotal,
    items,
  };
}

function createRows() {
  return [
    { category: "ALL", item: "", code: "", hsn: "", description: "", customFields: {}, discount: "", mrp: "", serial: "", batch: "", expiry: "", manufacturingDate: "", model: "", size: "", qty: "", unit: "NONE", price: "", tax: "0" },
    { category: "ALL", item: "", code: "", hsn: "", description: "", customFields: {}, discount: "", mrp: "", serial: "", batch: "", expiry: "", manufacturingDate: "", model: "", size: "", qty: "", unit: "NONE", price: "", tax: "0" },
  ];
}

export default function DeliveryChallanPage() {
  const { confirm, dialog } = useConfirmDialog();
  const navigate = useNavigate();
  const location = useLocation();
  const [stored, setStored] = useState(readChallans);
  const [previewChallan, setPreviewChallan] = useState(() => location.state?.previewChallan || null);
  const [previewTheme, setPreviewTheme] = useState(readPreviewTheme);
  const [actionMenuId, setActionMenuId] = useState(null);
  const [actionMenuPosition, setActionMenuPosition] = useState(null);
  const [returnChallan, setReturnChallan] = useState(null);
  const [returnQuantities, setReturnQuantities] = useState({});
  const [returnError, setReturnError] = useState("");
  const [hideReturnDialog, setHideReturnDialog] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkCustomer, setBulkCustomer] = useState("");
  const [bulkDates, setBulkDates] = useState(() => {
    const now = new Date();
    return {
      from: dateInputValue(new Date(now.getFullYear(), now.getMonth(), 1)),
      to: dateInputValue(now),
    };
  });
  const [bulkSelectedIds, setBulkSelectedIds] = useState([]);
  const [bulkError, setBulkError] = useState("");
  const [search, setSearch] = useState("");
  const actionMenuRef = useRef(null);
  const actionButtonRefs = useRef(new Map());
  const business = useSelector((store) => {
    const activeId = getActiveBusinessId();
    return (store.businesses || []).find((entry) => entry.id === activeId)
      || (store.businesses || [])[0]
      || null;
  });
  const filteredChallans = stored.challans.filter((challan) =>
    `${challan.party} ${challan.number} ${challan.invoiceDate}`.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const bulkCustomers = [...new Set(stored.challans.map((challan) => challan.party).filter(Boolean))];
  const filteredBulkChallans = bulkCustomer
    ? stored.challans.filter((challan) => (
      challan.party === bulkCustomer
      && (!bulkDates.from || challan.invoiceDate >= bulkDates.from)
      && (!bulkDates.to || challan.invoiceDate <= bulkDates.to)
    ))
    : [];
  const previewInvoice = previewChallan ? buildPreviewInvoice(previewChallan) : null;
  const activeActionChallan = stored.challans.find((challan) => challan.id === actionMenuId);
  const openNewChallan = () => navigate("/delivery-challan/add");
  const closeActionMenu = () => {
    setActionMenuId(null);
    setActionMenuPosition(null);
  };
  const requestBulkClose = async () => {
    if (await confirm({
      title: "Close Bulk Delivery Challans?",
      message: "Your selection changes will be lost.",
      confirmLabel: "Discard selection",
      destructive: true,
    })) setBulkOpen(false);
  };
  const toggleActionMenu = (challanId, event) => {
    if (actionMenuId === challanId) {
      closeActionMenu();
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const menuWidth = 176;
    const menuHeight = 238;
    const top = rect.bottom + menuHeight < window.innerHeight - 8
      ? rect.bottom + 4
      : Math.max(8, rect.top - menuHeight);
    setActionMenuPosition({
      top,
      left: Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8)),
    });
    setActionMenuId(challanId);
  };
  const persistChallans = (challans) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(challans));
      setStored({ challans, error: "" });
      return true;
    } catch {
      setStored((current) => ({
        ...current,
        error: "The delivery challans could not be updated in this browser. Check available storage and try again.",
      }));
      return false;
    }
  };
  const closePreview = (hideAgain, selectedTheme) => {
    if (hideAgain !== null) {
      try {
        window.localStorage.setItem(PREVIEW_PREFERENCE_KEY, String(hideAgain));
        window.localStorage.setItem("vyapar-invoice-theme", selectedTheme);
        setPreviewTheme(selectedTheme);
      } catch {
        setStored((current) => ({
          ...current,
          error: "The preview preferences could not be saved in this browser.",
        }));
      }
    }
    setPreviewChallan(null);
    navigate("/delivery-challan", { replace: true, state: null });
  };
  const openConvertDialog = (challan) => {
    if (preferenceIsEnabled(RETURN_DIALOG_PREFERENCE_KEY)) {
      navigate("/sale/add", { state: { duplicateDocument: buildSaleSource([challan]) } });
      return;
    }
    setReturnQuantities({});
    setReturnError("");
    setHideReturnDialog(false);
    setReturnChallan(challan);
  };
  const requestReturnClose = async () => {
    if (await confirm({
      title: "Discard Return Details?",
      message: "Your returned quantity entries will be lost.",
      confirmLabel: "Discard details",
      destructive: true,
    })) {
      setReturnChallan(null);
    }
  };
  const completeSingleConversion = () => {
    const returnForChallan = returnQuantities[returnChallan.id] || {};
    const hasInvalidReturn = (returnChallan.items || []).some((item, index) => {
      const returned = Number(returnForChallan[index]) || 0;
      return returned < 0 || returned > (Number(item.qty) || 0);
    });
    if (hasInvalidReturn) {
      setReturnError("Returned quantity must be between zero and the shipped quantity.");
      return;
    }
    const saleSource = buildSaleSource([returnChallan], returnQuantities);
    if (saleSource.items.length === 0) {
      setReturnError("At least one item must remain for the sale.");
      return;
    }
    if (hideReturnDialog) {
      try {
        window.localStorage.setItem(RETURN_DIALOG_PREFERENCE_KEY, "true");
      } catch {
        setReturnError("The preference could not be saved. Please try again.");
        return;
      }
    }
    navigate("/sale/add", { state: { duplicateDocument: saleSource } });
  };
  const completeBulkConversion = () => {
    const selected = filteredBulkChallans.filter((challan) => bulkSelectedIds.includes(challan.id));
    if (selected.length === 0) {
      setBulkError("Select at least one delivery challan to attach.");
      return;
    }
    navigate("/sale/add", { state: { duplicateDocument: buildSaleSource(selected) } });
  };
  const deleteChallan = async (challan) => {
    if (!await confirm({
      title: "Delete Delivery Challan?",
      message: `Delete challan #${challan.number}?`,
      confirmLabel: "Delete challan",
      destructive: true,
    })) return;
    persistChallans(stored.challans.filter((entry) => entry.id !== challan.id));
    closeActionMenu();
  };

  useEffect(() => {
    if (!actionMenuId) return undefined;
    const closeOnOutsideClick = (event) => {
      const onTrigger = [...actionButtonRefs.current.values()].some((element) => element.contains(event.target));
      if (!onTrigger && !actionMenuRef.current?.contains(event.target)) closeActionMenu();
    };
    const closeOnScroll = () => closeActionMenu();
    document.addEventListener("mousedown", closeOnOutsideClick);
    window.addEventListener("scroll", closeOnScroll, true);
    window.addEventListener("resize", closeOnScroll);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      window.removeEventListener("scroll", closeOnScroll, true);
      window.removeEventListener("resize", closeOnScroll);
    };
  }, [actionMenuId]);

  return (
    <section className="delivery-challan-page">
      {dialog}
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
              <h1>TRANSACTIONS</h1>
              <div>
                <button type="button" className="delivery-challan-bulk-button" onClick={() => {
                  setBulkSelectedIds([]);
                  setBulkError("");
                  setBulkOpen(true);
                }}>
                  Bulk Convert To Sale
                </button>
                <button type="button" className="delivery-challan-first-button" onClick={openNewChallan}>
                <Plus size={16} /> Add Delivery Challan
                </button>
              </div>
            </div>
            <label className="delivery-challan-search">
              <Search size={16} />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search transactions" aria-label="Search delivery challans" />
            </label>
            <div className="delivery-challan-table-wrap">
              <table className="delivery-challan-list-table">
                <thead>
                  <tr><th>DATE</th><th>PARTY</th><th>CHALLAN NO.</th><th>DUE DATE</th><th>TOTAL AMOUNT</th><th>STATUS</th><th>ACTION</th><th aria-label="More actions" /></tr>
                </thead>
                <tbody>
                  {filteredChallans.map((challan) => (
                    <tr key={challan.id}>
                      <td>{challan.invoiceDate}</td>
                      <td>{challan.party}</td>
                      <td>{challan.number}</td>
                      <td>{challan.dueDate}</td>
                      <td>{formatAmount(challan.total)}</td>
                      <td>{challan.status || "Open"}</td>
                      <td><button type="button" className="delivery-challan-convert-button" onClick={() => openConvertDialog(challan)}>CONVERT TO SALE</button></td>
                      <td className="delivery-challan-action-cell">
                        <button
                          type="button"
                          aria-label={`More actions for challan ${challan.number}`}
                          aria-expanded={actionMenuId === challan.id}
                          ref={(element) => {
                            if (element) actionButtonRefs.current.set(challan.id, element);
                            else actionButtonRefs.current.delete(challan.id);
                          }}
                          onClick={(event) => toggleActionMenu(challan.id, event)}
                        >
                          <MoreVertical size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredChallans.length === 0 && <tr><td className="delivery-challan-no-results" colSpan="8">No delivery challans found.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
      {activeActionChallan && actionMenuPosition && createPortal(
        <div
          className="delivery-challan-action-menu"
          role="menu"
          ref={actionMenuRef}
          style={{ top: actionMenuPosition.top, left: actionMenuPosition.left }}
        >
          <button type="button" role="menuitem" onClick={() => { closeActionMenu(); navigate("/delivery-challan/add", { state: { editChallan: activeActionChallan } }); }}>View/Edit</button>
          <button type="button" role="menuitem" onClick={() => deleteChallan(activeActionChallan)}>Delete</button>
          <button type="button" role="menuitem" onClick={() => { closeActionMenu(); navigate("/delivery-challan/add", { state: { duplicateChallan: activeActionChallan } }); }}>Duplicate</button>
          <button type="button" role="menuitem" onClick={() => { closeActionMenu(); setPreviewChallan(activeActionChallan); }}>Open PDF</button>
          <button type="button" role="menuitem" onClick={() => { closeActionMenu(); setPreviewChallan(activeActionChallan); }}>Preview</button>
          <button type="button" role="menuitem" onClick={() => { closeActionMenu(); setPreviewChallan(activeActionChallan); window.setTimeout(() => window.print(), 100); }}>Print</button>
        </div>,
        document.body,
      )}
      {previewInvoice && (
        <InvoicePreviewModal
          invoice={previewInvoice}
          business={business}
          theme={previewTheme}
          onThemeChange={setPreviewTheme}
          onSaveClose={closePreview}
          saved={false}
          documentType="delivery-challan"
        />
      )}
      {returnChallan && (
        <div className="delivery-challan-dialog-backdrop">
          <section className="delivery-challan-return-dialog" role="dialog" aria-modal="true" aria-labelledby="delivery-challan-return-title">
            <header><h2 id="delivery-challan-return-title">Return Goods</h2><button type="button" aria-label="Close dialog" onClick={requestReturnClose}><X size={18} /></button></header>
            <p>List of Items on Challan</p>
            <div className="delivery-challan-return-table-wrap">
              <table>
                <thead><tr><th>Items</th><th>Shipped</th><th>Unit</th><th>Returned Quantity</th></tr></thead>
                <tbody>
                  {(returnChallan.items || []).map((item, index) => (
                    <tr key={`${item.item || item.name}-${index}`}>
                      <td>{item.item || item.name}</td>
                      <td>{item.qty}</td>
                      <td>{item.unit || "NONE"}</td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max={Number(item.qty) || 0}
                          value={returnQuantities[returnChallan.id]?.[index] || ""}
                          onChange={(event) => setReturnQuantities((current) => ({
                            ...current,
                            [returnChallan.id]: { ...(current[returnChallan.id] || {}), [index]: event.target.value },
                          }))}
                          aria-label={`Returned quantity for ${item.item || item.name}`}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {returnError && <p className="delivery-challan-modal-error" role="alert">{returnError}</p>}
            <footer>
              <label><input type="checkbox" checked={hideReturnDialog} onChange={(event) => setHideReturnDialog(event.target.checked)} /> Do not show this dialog in future.</label>
              <button type="button" onClick={completeSingleConversion}>DONE</button>
            </footer>
          </section>
        </div>
      )}
      {bulkOpen && (
        <div className="delivery-challan-dialog-backdrop">
          <section className="delivery-challan-bulk-dialog" role="dialog" aria-modal="true" aria-labelledby="delivery-challan-bulk-title">
            <header>
              <h2 id="delivery-challan-bulk-title">Select challans to attach</h2>
              <label>Firm: {business?.name || "All Firms"}</label>
              <button type="button" aria-label="Close dialog" onClick={requestBulkClose}><X size={20} /></button>
            </header>
            <label className="delivery-challan-bulk-customer">
              <span>Customer *</span>
              <select value={bulkCustomer} onChange={(event) => { setBulkCustomer(event.target.value); setBulkSelectedIds([]); setBulkError(""); }}>
                <option value="">Select customer</option>
                {bulkCustomers.map((customerName) => <option key={customerName}>{customerName}</option>)}
              </select>
            </label>
            <div className="delivery-challan-bulk-filter">
              <strong>Filter By:</strong>
              <label>Between <input type="date" value={bulkDates.from} onChange={(event) => setBulkDates((current) => ({ ...current, from: event.target.value }))} /></label>
              <span>To</span>
              <input type="date" value={bulkDates.to} onChange={(event) => setBulkDates((current) => ({ ...current, to: event.target.value }))} />
            </div>
            <div className="delivery-challan-bulk-results">
              {filteredBulkChallans.map((challan) => (
                <label key={challan.id}>
                  <input
                    type="checkbox"
                    checked={bulkSelectedIds.includes(challan.id)}
                    onChange={(event) => setBulkSelectedIds((current) => event.target.checked
                      ? [...current, challan.id]
                      : current.filter((id) => id !== challan.id))}
                  />
                  <span>{challan.invoiceDate}</span><span>Delivery Challan #{challan.number}</span><strong>{formatAmount(challan.total)}</strong>
                </label>
              ))}
              {bulkCustomer && filteredBulkChallans.length === 0 && <p>No challans found for this customer and date range.</p>}
            </div>
            {bulkError && <p className="delivery-challan-modal-error" role="alert">{bulkError}</p>}
            <footer>
              <button type="button" onClick={requestBulkClose}>Cancel</button>
              <button type="button" disabled={bulkSelectedIds.length === 0} onClick={completeBulkConversion}>Attach {bulkSelectedIds.length} Challans</button>
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}

export function DeliveryChallanForm() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const editingChallan = state?.editChallan || null;
  const duplicateChallan = state?.duplicateChallan || null;
  const sourceInvoice = state?.sourceInvoice || null;
  const sourceDocument = sourceInvoice || editingChallan || duplicateChallan;
  const businesses = useSelector((store) => store.businesses || []);
  const activeBusinessId = getActiveBusinessId();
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
  ].filter(([key, , enabled]) => key !== "size" && enabled);
  const enabledCustomFields = Array.isArray(itemSettings.customFields)
    ? itemSettings.customFields
      .map((field, index) => ({ ...field, key: `customField_${index}` }))
      .filter((field) => field.enabled && String(field.name || "").trim())
    : [];
  const [party, setParty] = useState(sourceInvoice?.partyName || sourceDocument?.party || "");
  const [partyId, setPartyId] = useState(sourceDocument?.partyId || "");
  const [partyState, setPartyState] = useState({ parties: [], storageError: "" });
  const { parties, storageError: partyStorageError } = partyState;
  const [partyMenuOpen, setPartyMenuOpen] = useState(false);
  const [isAddPartyOpen, setIsAddPartyOpen] = useState(false);
  const [partyModalError, setPartyModalError] = useState("");
  const partyPickerRef = useRef(null);
  const initialDate = sourceDocument?.date || sourceDocument?.invoiceDate;
  const [invoiceDate, setInvoiceDate] = useState(initialDate
    ? String(initialDate).slice(0, 10)
    : dateInputValue(new Date()));
  const [dueDate, setDueDate] = useState(sourceDocument?.dueDate
    ? String(sourceDocument.dueDate).slice(0, 10)
    : dateInputValue(new Date()));
  const [stateOfSupply, setStateOfSupply] = useState(sourceDocument?.stateOfSupply || "");
  const stored = readChallans();
  const nextChallanNumber = stored.challans.reduce(
    (largest, challan) => Math.max(largest, Number(challan.number) || 0),
    0,
  ) + 1;
  const [challanNumber, setChallanNumber] = useState(
    () => editingChallan?.number || nextChallanNumber,
  );
  const [rows, setRows] = useState(() => {
    if (!sourceDocument?.items?.length) return createRows();
    return [
      ...sourceDocument.items.map((item) => ({
        ...createRows()[0],
        ...item,
        category: item.category || "ALL",
        item: item.name || item.item || "",
        hsn: item.hsn || "",
        customFields: item.customFields && typeof item.customFields === "object" ? item.customFields : {},
        qty: String(item.qty ?? ""),
        unit: item.unit || "NONE",
        price: String(item.price ?? ""),
        tax: String(item.taxPct ?? item.tax ?? 0),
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
    size: itemSettings.size === true,
  });
  const [tableSettingsOpen, setTableSettingsOpen] = useState(false);
  const [tableSettingsPosition, setTableSettingsPosition] = useState(null);
  const [itemSettingsOpen, setItemSettingsOpen] = useState(false);
  const [units, setUnits] = useState([]);
  const [unitDropdownIndex, setUnitDropdownIndex] = useState(null);
  const [unitDropdownPosition, setUnitDropdownPosition] = useState(null);
  const [unitSearch, setUnitSearch] = useState("");
  const [unitLoadError, setUnitLoadError] = useState("");
  const [unitModal, setUnitModal] = useState(null);
  const [unitModalError, setUnitModalError] = useState("");
  const [unitSaving, setUnitSaving] = useState(false);
  const unitPickerRefs = useRef(new Map());
  const unitMenuRef = useRef(null);
  const tableSettingsButtonRef = useRef(null);
  const tableSettingsMenuRef = useRef(null);
  const [roundOff, setRoundOff] = useState(true);
  const [roundOffValue, setRoundOffValue] = useState("");
  const [terms, setTerms] = useState(sourceDocument?.terms || "");
  const [termsOpen, setTermsOpen] = useState(false);
  const [description, setDescription] = useState(sourceDocument?.description || "");
  const [shareOpen, setShareOpen] = useState(false);
  const [error, setError] = useState("");
  const { confirm, dialog } = useConfirmDialog();
  const requestClose = async () => {
    if (await confirm({
      title: "Close Delivery Challan?",
      message: "Your unsaved delivery challan changes will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) {
      navigate("/delivery-challan");
    }
  };
  const itemCategoryNames = useItemCategories(rows, setError);
  const rowAmounts = rows.map((row) => {
    const subtotal = (Number(row.qty) || 0) * (Number(row.price) || 0);
    return subtotal + subtotal * ((Number(row.tax) || 0) / 100);
  });
  const subtotal = rowAmounts.reduce((total, amount) => total + amount, 0);
  const total = roundOff ? Math.round(subtotal + (Number(roundOffValue) || 0)) : subtotal;
  const showCategory = columnSettings.category && itemSettings.category !== false;
  const showDescription = columnSettings.description && itemSettings.description === true;
  const showDiscount = columnSettings.discount || itemSettings.discount === true;
  const showSize = columnSettings.size;
  const leadingColumnCount = 1 + Number(showCategory) + Number(columnSettings.code) + 1
    + Number(columnSettings.hsn) + Number(showDescription) + itemSettingColumns.length
    + enabledCustomFields.length + Number(showSize);
  const customColumnOptions = [
    ["category", "Item Category"],
    ["code", "Item Code"],
    ["hsn", "HSN/SAC Code"],
    ["description", itemLabels.description],
    ["discount", "Discount"],
    ["size", "Size"],
  ];
  const unitChoices = useMemo(() => {
    const choicesByValue = new Map();
    [...defaultUnits, ...units].forEach((unit) => {
      const value = unitValue(unit);
      if (value && !choicesByValue.has(value.toUpperCase())) choicesByValue.set(value.toUpperCase(), unit);
    });
    return [...choicesByValue.values()];
  }, [units]);
  const visibleUnitChoices = unitChoices.filter((unit) =>
    `${unit.name} ${unit.shortName || ""}`.toLowerCase().includes(unitSearch.trim().toLowerCase()),
  );
  const shareTitle = `Delivery Challan #${challanNumber}`;
  const shareMessage = `${shareTitle}\nParty: ${party.trim() || "Not selected"}\nTotal: ${formatAmount(total)}`;
  const shareChallan = async () => {
    setShareOpen(false);
    try {
      await shareViaDevice(shareTitle, shareMessage);
    } catch (error) {
      if (error.name !== "AbortError") notify("Could not share delivery challan", error.message);
    }
  };
  const selectedParty = parties.find((entry) => entry.id === partyId)
    || parties.find((entry) => entry.name === party)
    || null;
  const selectedPartyAddress = selectedParty
    ? [
      selectedParty.billingAddressLine1,
      selectedParty.billingAddressLine2,
      selectedParty.billingAddressCity,
      selectedParty.billingAddressState,
      selectedParty.billingAddressPincode,
    ].filter(Boolean).join(", ") || (selectedParty.billingAddress === "India" ? "" : selectedParty.billingAddress || "")
    : "";
  const visiblePartyOptions = parties.filter((entry) =>
    entry.name.toLowerCase().includes(party.trim().toLowerCase())
    || (entry.phone || "").includes(party.trim()),
  );

  useEffect(() => {
    const controller = new AbortController();
    listParties({}, controller.signal)
      .then((result) => {
        setPartyState({
          parties: result.data.map((entry) => ({
            ...entry,
            amount: Number(entry.balance || 0).toFixed(2),
          })),
          storageError: "",
        });
      })
      .catch((loadError) => {
        if (loadError.name !== "AbortError") {
          setPartyState((previous) => ({ ...previous, storageError: loadError.message }));
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const closePartyMenu = (event) => {
      if (!partyPickerRef.current?.contains(event.target)) setPartyMenuOpen(false);
    };
    document.addEventListener("mousedown", closePartyMenu);
    return () => document.removeEventListener("mousedown", closePartyMenu);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    listUnits(controller.signal)
      .then((result) => {
        setUnits(result.data);
        setUnitLoadError("");
      })
      .catch((loadError) => {
        if (loadError.name !== "AbortError") setUnitLoadError(loadError.message);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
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
  }, []);

  useEffect(() => {
    if (!tableSettingsOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (tableSettingsButtonRef.current?.contains(event.target) || tableSettingsMenuRef.current?.contains(event.target)) return;
      setTableSettingsOpen(false);
    };
    const closeOnScroll = () => setTableSettingsOpen(false);
    document.addEventListener("mousedown", closeOnOutsideClick);
    window.addEventListener("scroll", closeOnScroll, true);
    window.addEventListener("resize", closeOnScroll);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      window.removeEventListener("scroll", closeOnScroll, true);
      window.removeEventListener("resize", closeOnScroll);
    };
  }, [tableSettingsOpen]);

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
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const menuWidth = 190;
    const menuHeight = 235;
    const top = rect.bottom + menuHeight < window.innerHeight - 8
      ? rect.bottom + 6
      : Math.max(8, rect.top - menuHeight);
    setTableSettingsPosition({
      top,
      left: Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8)),
    });
    setTableSettingsOpen(true);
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
      setRows((current) => current.map((row, index) => (
        index === unitModal.rowIndex ? { ...row, unit: unitValue(savedUnit) } : row
      )));
      setUnitModal(null);
      setUnitSearch("");
    } catch (saveError) {
      setUnitModalError(saveError.message || "The unit could not be saved.");
    } finally {
      setUnitSaving(false);
    }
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

  const saveNewParty = async (newParty, keepOpen) => {
    try {
      const payload = {
        ...newParty,
        additionalFields: newParty.additionalFields
          .filter((field) => field.enabled && field.name.trim())
          .map(({ name }) => ({ name: name.trim(), value: "" })),
      };
      const savedParty = await createParty(payload);
      setPartyState((previous) => ({
        parties: [...previous.parties, { ...savedParty, amount: Number(savedParty.balance || 0).toFixed(2) }],
        storageError: "",
      }));
      setParty(savedParty.name);
      setPartyId(savedParty.id);
      setPartyModalError("");
      if (!keepOpen) setIsAddPartyOpen(false);
      return true;
    } catch (saveError) {
      setPartyModalError(saveError.message || "The party could not be saved.");
      return false;
    }
  };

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
    const normalizedChallanNumber = String(challanNumber).trim();
    if (!normalizedChallanNumber) {
      setError("Enter a challan number.");
      return;
    }
    const numberExists = stored.challans.some((entry) =>
      entry.id !== editingChallan?.id
      && String(entry.number).trim().toLowerCase() === normalizedChallanNumber.toLowerCase(),
    );
    if (numberExists) {
      setError("Challan number must be unique. Enter a different number.");
      return;
    }
    const items = rows.filter((row) => row.item.trim() && Number(row.qty) > 0);
    if (items.length === 0) {
      setError("Add at least one item with a quantity greater than zero.");
      return;
    }

    const challan = {
      id: editingChallan?.id || `delivery-challan-${normalizedChallanNumber}`,
      number: normalizedChallanNumber,
      party: party.trim(),
      partyId,
      invoiceDate,
      dueDate,
      stateOfSupply,
      description: description.trim(),
      terms: terms.trim(),
      total,
      items: items.map((row) => ({ ...row })),
      status: editingChallan?.status || "Open",
    };
    try {
      const challans = editingChallan
        ? stored.challans.map((entry) => entry.id === editingChallan.id ? challan : entry)
        : [challan, ...stored.challans];
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(challans));
      navigate("/delivery-challan", {
        state: preferenceIsEnabled(PREVIEW_PREFERENCE_KEY) ? null : { previewChallan: challan },
      });
    } catch {
      setError("The delivery challan could not be saved to this browser. Check available storage and try again.");
    }
  };

  return (
    <section className="sale-entry-page">
      {dialog}
      <header className="sale-entry-tabs">
        <button type="button" className="sale-entry-tab" onClick={requestClose}>
          Delivery Challan #{challanNumber} <X size={15} />
        </button>
        <span className="sale-entry-new-tab" aria-hidden="true"><Plus size={16} /></span>
        <div className="sale-entry-tools">
          <SystemCalculatorButton label="Open calculator" />
          <button type="button" aria-label="Challan settings" title="Challan settings"><Settings size={18} /></button>
          <button type="button" aria-label="Close delivery challan" title="Close delivery challan" onClick={requestClose}><X size={19} /></button>
        </div>
      </header>

      <header className="sale-entry-heading">
        <h1>Delivery Challan</h1>
        <label className="delivery-challan-company-picker">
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
      </header>

      <div className="sale-entry-details delivery-challan-details">
        <div className="sale-entry-customer">
          <div className="delivery-challan-party">
            <div className="sale-party-picker" ref={partyPickerRef}>
              <label className="sale-customer-name">
                <span className="visually-hidden">Party</span>
                <input
                  value={party}
                  onFocus={() => setPartyMenuOpen(true)}
                  onChange={(event) => {
                    setParty(event.target.value);
                    setPartyId("");
                    setPartyMenuOpen(true);
                  }}
                  placeholder="Party *"
                  aria-label="Party"
                  aria-expanded={partyMenuOpen}
                />
                <ChevronDown size={17} />
              </label>
              {partyMenuOpen && (
                <div className="sale-party-dropdown">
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
                  {visiblePartyOptions.map((entry) => (
                    <button
                      className="sale-party-option"
                      key={entry.id}
                      type="button"
                      role="option"
                      aria-selected={partyId === entry.id || party === entry.name}
                      onClick={() => {
                        setParty(entry.name);
                        setPartyId(entry.id);
                        setPartyMenuOpen(false);
                      }}
                    >
                      <span>{entry.name}</span>
                      <span>{entry.amount || "0.00"}</span>
                    </button>
                  ))}
                  {visiblePartyOptions.length === 0 && <p className="sale-party-empty">No parties found.</p>}
                </div>
              )}
            </div>
            {selectedParty && (
              <>
                <span className="delivery-challan-party-balance">BAL: {selectedParty.amount || "0.00"}</span>
                <div className="delivery-challan-billing-address">
                  <strong>Billing Address</strong>
                  {selectedPartyAddress && <span>{selectedPartyAddress}</span>}
                </div>
              </>
            )}
          </div>
        </div>
        <div className="sale-entry-bill-fields">
          <label>
            <span>Challan No.</span>
            <input
              value={challanNumber}
              onChange={(event) => setChallanNumber(event.target.value)}
              aria-label="Challan number"
            />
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

      <div className="sale-entry-table-scroll delivery-challan-table-scroll">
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
              {showSize && <th className="sale-size-heading">Size</th>}
              {showSize && <th className="sale-size-result-heading">Calculated Size</th>}
              <th>Qty</th>
              <th>Unit</th>
              <th>Price/Unit<small>Without Tax</small></th>
              <th>Tax<small>%</small></th>
              {showDiscount && <th>Discount<small>%</small></th>}
              <th>Amount</th>
              <th className="sale-row-actions">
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
                    <option value="ALL">ALL</option>
                    {itemCategoryNames.map((category) => <option key={category} value={category}>{category}</option>)}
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
                {showSize && <td className="sale-size-cell">
                  <input
                    type="text"
                    value={row.size || ""}
                    placeholder="e.g. 16*16"
                    onChange={(event) => updateRow(index, "size", event.target.value)}
                    aria-label={`Size for row ${index + 1}`}
                  />
                </td>}
                {showSize && <td className="sale-size-result-cell">
                  <output>{calculateSizeExpression(row.size) || "—"}</output>
                </td>}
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
                <button type="button" onClick={shareChallan}>Share via device</button>
                <button type="button" onClick={() => { shareViaWhatsApp(shareMessage); setShareOpen(false); }}>Share by WhatsApp</button>
                <button type="button" onClick={() => { shareViaEmail(shareTitle, shareMessage); setShareOpen(false); }}>Share by email</button>
              </div>
            )}
          </div>
          <button type="button" className="sale-save-button" onClick={saveChallan}>Save</button>
        </div>
      </footer>
      {tableSettingsOpen && tableSettingsPosition && createPortal(
        <div
          className="delivery-challan-column-menu"
          role="group"
          aria-label="Delivery challan item columns"
          ref={tableSettingsMenuRef}
          style={{ top: tableSettingsPosition.top, left: tableSettingsPosition.left }}
        >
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
        </div>,
        document.body,
      )}
      {isAddPartyOpen && (
        <PartyModal
          onClose={() => setIsAddPartyOpen(false)}
          onSave={saveNewParty}
          error={partyModalError}
        />
      )}
      {unitModal && createPortal(
        <div
          className="sale-unit-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !unitSaving) requestUnitClose();
          }}
        >
          <form className="sale-unit-modal" onSubmit={saveNewUnit} role="dialog" aria-modal="true" aria-labelledby="delivery-unit-modal-title">
            <header>
              <h2 id="delivery-unit-modal-title">Add New Unit</h2>
              <button type="button" aria-label="Close dialog" disabled={unitSaving} onClick={requestUnitClose}><X size={20} /></button>
            </header>
            <label className="sale-unit-modal-name">
              <span>Unit Name</span>
              <input
                autoFocus
                required
                maxLength={80}
                value={unitModal.name}
                onChange={(event) => setUnitModal((current) => ({ ...current, name: event.target.value }))}
                placeholder="e.g., BUNDLES"
              />
            </label>
            <input
              maxLength={20}
              value={unitModal.shortName}
              onChange={(event) => setUnitModal((current) => ({ ...current, shortName: event.target.value }))}
              placeholder="Shortname"
              aria-label="Shortname"
            />
            {unitModalError && <p role="alert">{unitModalError}</p>}
            <footer>
              <button type="button" disabled={unitSaving} onClick={requestUnitClose}>Cancel</button>
              <button type="submit" disabled={unitSaving}>
                {unitSaving && <LoadingIndicator label="Saving unit" />} {unitSaving ? "Saving..." : "Save"}
              </button>
            </footer>
          </form>
        </div>,
        document.body,
      )}
      {unitDropdownIndex !== null && unitDropdownPosition && createPortal(
        <div
          className={`sale-unit-menu delivery-challan-unit-menu ${unitDropdownPosition.placement}`}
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
      {itemSettingsOpen && (
        <div className="sale-item-settings-overlay">
          <SettingsPage initialCategory="Item" onClose={() => setItemSettingsOpen(false)} />
        </div>
      )}
    </section>
  );
}
