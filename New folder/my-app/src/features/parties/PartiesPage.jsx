import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  CalendarDays,
  ChevronDown,
  FileSpreadsheet,
  Filter,
  Info,
  MessageCircle,
  MoreVertical,
  Package,
  Pencil,
  Phone,
  Plus,
  Printer,
  Search,
  Settings,
  X,
} from "lucide-react";
import { createParty, listParties, updateParty as updatePartyRequest } from "./partiesApi";
import { listSalesDocuments } from "@/features/sales/salesApi";
import { listPurchaseDocuments } from "@/features/purchases/purchasesApi";
import { getItemImages } from "@/features/items/itemsApi";
import { LoadingIndicator } from "@/shared/components/LoadingIndicator";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";

const emptyParty = {
  name: "",
  gstin: "",
  phone: "",
  gstType: "Unregistered/Consumer",
  state: "",
  email: "",
  billingAddress: "India",
  billingAddressLine1: "",
  billingAddressLine2: "",
  billingAddressCity: "",
  billingAddressState: "",
  billingAddressPincode: "",
  shippingAddress: "",
  shippingAddressLine1: "",
  shippingAddressLine2: "",
  shippingAddressCity: "",
  shippingAddressState: "",
  shippingAddressPincode: "",
  creditLimit: "",
  creditLimitUnlimited: true,
  openingBalance: "",
  balanceAsOf: "",
  balanceType: "toCollect",
  creditPeriod: "",
  additionalFields: [
    { enabled: false, name: "", type: "Text" },
    { enabled: false, name: "", type: "Text" },
    { enabled: false, name: "", type: "Text" },
    { enabled: false, name: "", type: "Date" },
  ],
};

function partyFormValues(source) {
  const savedFields = Array.isArray(source.additionalFields) ? source.additionalFields : [];
  const additionalFields = Array.from(
    { length: Math.max(emptyParty.additionalFields.length, savedFields.length) },
    (_, index) => {
      const defaults = emptyParty.additionalFields[index] || { enabled: false, name: "", type: "Text", value: "" };
      const saved = savedFields[index];
      return {
        ...defaults,
        ...saved,
        enabled: Boolean(saved) || defaults.enabled,
        name: saved?.name || defaults.name,
        value: saved?.value || "",
      };
    },
  );

  return {
    ...emptyParty,
    ...source,
    creditLimit: source.creditLimit == null ? "" : String(source.creditLimit),
    openingBalance: source.openingBalance == null ? "" : String(source.openingBalance),
    balanceAsOf: source.balanceAsOf ? String(source.balanceAsOf).slice(0, 10) : "",
    balanceType: source.balanceType || "toCollect",
    additionalFields,
  };
}

function partyPayloadFromForm(party) {
  const values = Object.fromEntries(
    Object.keys(emptyParty)
      .filter((key) => key !== "additionalFields")
      .map((key) => [key, party[key]]),
  );
  return {
    ...values,
    additionalFields: party.additionalFields
      .filter((field) => field.enabled && field.name.trim())
      .map(({ name, value }) => ({ name: name.trim(), value: value || "" })),
  };
}

function getOpeningBalance(party) {
  const openingBalance = Math.abs(Number(party.openingBalance ?? party.balance ?? 0) || 0);
  return party.balanceType === "toPay" ? -openingBalance : openingBalance;
}

function summarizePartyDocuments(party, salesDocuments, purchaseDocuments) {
  const partyId = String(party.id);
  const sales = salesDocuments.filter((document) => String(document.partyId || "") === partyId);
  const purchases = purchaseDocuments.filter((document) => String(document.partyId || "") === partyId);
  const documentTotal = (document) => Number(document.total || 0) || 0;
  const documentBalance = (document) => {
    const balance = Number(document.balance);
    if (Number.isFinite(balance)) return Math.max(0, balance);
    return Math.max(0, documentTotal(document) - (Number(document.paid || document.received) || 0));
  };
  const amount = [...sales, ...purchases].reduce((sum, document) => sum + documentTotal(document), 0);
  const salePending = sales.reduce((sum, document) => sum + documentBalance(document), 0);
  const purchasePending = purchases.reduce((sum, document) => sum + documentBalance(document), 0);

  return {
    amount: amount.toFixed(2),
    pendingBalance: (getOpeningBalance(party) + salePending - purchasePending).toFixed(2),
  };
}

async function listAllDocuments(listDocuments, type, signal) {
  const pageSize = 200;
  const allDocuments = [];
  let page = 1;
  let pages;

  do {
    const result = await listDocuments(type, { page, limit: pageSize }, signal);
    allDocuments.push(...(result.data || []));
    pages = Number(result.pagination?.pages) || 1;
    page += 1;
  } while (page <= pages);

  return allDocuments;
}

const transactionColumns = [
  { key: "type", label: "Type", inputType: "search" },
  { key: "number", label: "Number", inputType: "search" },
  { key: "date", label: "Date", inputType: "date" },
  { key: "items", label: "Items", inputType: "search" },
  { key: "total", label: "Total", inputType: "number" },
  { key: "balance", label: "Balance", inputType: "number" },
];

function createDefaultPartySettings() {
  return {
    partyGrouping: false,
    shippingAddress: false,
    managePartyStatus: false,
    paymentReminder: true,
    reminderDays: "1",
    additionalFields: Array.from({ length: 4 }, () => ({
      enabled: false,
      name: "",
      showInPrint: true,
    })),
  };
}

export function PartyModal({ initialParty = null, onClose, onSave, onOpenSettings, error = "" }) {
  const { confirm, dialog } = useConfirmDialog();
  const isEditing = Boolean(initialParty);
  const [party, setParty] = useState(() => initialParty ? partyFormValues(initialParty) : emptyParty);
  const [activeTab, setActiveTab] = useState("GST & Address");
  const [showShippingAddress, setShowShippingAddress] = useState(false);
  const [showDetailedAddress, setShowDetailedAddress] = useState(false);
  const [showShippingDetailedAddress, setShowShippingDetailedAddress] = useState(false);
  const [saving, setSaving] = useState(false);
  const formRef = useRef(null);
  const requestClose = async () => {
    if (saving) return;
    if (await confirm({
      title: `Close ${isEditing ? "Party Editor" : "Party Form"}?`,
      message: "Your unsaved party changes will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) onClose();
  };

  const updateParty = (key, value) => {
    setParty((previous) => ({ ...previous, [key]: value }));
  };

  const submit = async (keepOpen = false) => {
    if (saving || !formRef.current.reportValidity()) return;
    setSaving(true);
    try {
      const saved = await onSave(party, keepOpen);
      if (saved === false) return;
      if (keepOpen && saved !== false) {
        setParty(emptyParty);
        setActiveTab("GST & Address");
        setShowShippingAddress(false);
        setShowDetailedAddress(false);
        setShowShippingDetailedAddress(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const renderDetailedAddress = (kind) => (
    <div className="party-detailed-address">
      {["Line1", "Line2", "City", "State", "Pincode"].map((field) => {
        const key = `${kind}${field}`;
        const label = field === "Line1" ? "Address Line 1" : field === "Line2" ? "Address Line 2" : field;
        return (
          <input
            key={key}
            placeholder={label}
            aria-label={`${kind} ${label}`}
            value={party[key]}
            onChange={(event) => updateParty(key, event.target.value)}
          />
        );
      })}
    </div>
  );

  return (
    <div
      className="party-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      {dialog}
      <section
        className="party-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="party-modal-title"
      >
        <header className="party-modal-header">
          <h2 id="party-modal-title">{isEditing ? "Edit Party" : "Add Party"}</h2>
          <button type="button" aria-label="Party settings" onClick={onOpenSettings}>
            <Settings size={20} />
          </button>
          <button type="button" aria-label="Close dialog" onClick={requestClose} disabled={saving}>
            <X size={22} />
          </button>
        </header>

        <form
          ref={formRef}
          className="party-modal-form"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <div className="party-primary-fields">
            <input
              autoFocus
              required
              placeholder="Party Name *"
              aria-label="Party Name"
              value={party.name}
              onChange={(event) => updateParty("name", event.target.value)}
            />
            <div className="party-input-with-info">
              <input
                placeholder="GSTIN"
                aria-label="GSTIN"
                value={party.gstin}
                onChange={(event) => updateParty("gstin", event.target.value)}
              />
              <Info size={13} />
            </div>
            <input
              type="tel"
              placeholder="Phone Number"
              aria-label="Phone Number"
              value={party.phone}
              onChange={(event) => updateParty("phone", event.target.value)}
            />
          </div>
          {error && <p className="party-modal-error" role="alert">{error}</p>}

          <div className="party-modal-tabs" role="tablist" aria-label="Party information">
            {["GST & Address", "Credit & Balance", "Additional Fields"].map((tab) => (
              <button
                className={activeTab === tab ? "active" : ""}
                key={tab}
                role="tab"
                aria-selected={activeTab === tab}
                type="button"
                onClick={() => setActiveTab(tab)}
              >
                {tab}
                {tab === "Credit & Balance" && <span className="party-new-badge">New</span>}
              </button>
            ))}
          </div>

          {activeTab === "GST & Address" && (
            <div className="party-address-layout">
              <div className="party-tax-fields">
                <label className="party-floating-select">
                  <span>GST Type</span>
                  <select
                    value={party.gstType}
                    onChange={(event) => updateParty("gstType", event.target.value)}
                  >
                    <option>Unregistered/Consumer</option>
                    <option>Registered Business - Regular</option>
                    <option>Registered Business - Composition</option>
                    <option>Overseas</option>
                  </select>
                </label>
                <select
                  aria-label="State"
                  value={party.state}
                  onChange={(event) => updateParty("state", event.target.value)}
                >
                  <option value="">State</option>
                  <option>Delhi</option>
                  <option>Haryana</option>
                  <option>Rajasthan</option>
                  <option>Uttar Pradesh</option>
                </select>
                <input
                  type="email"
                  placeholder="Email ID"
                  aria-label="Email ID"
                  value={party.email}
                  onChange={(event) => updateParty("email", event.target.value)}
                />
              </div>

              <div className="party-address-fields">
                <h3>Billing Address</h3>
                <textarea
                  placeholder="Billing Address"
                  aria-label="Billing Address"
                  value={party.billingAddress}
                  onChange={(event) => updateParty("billingAddress", event.target.value)}
                />
                <button
                  className="party-detail-address-toggle"
                  type="button"
                  onClick={() => setShowDetailedAddress((show) => !show)}
                >
                  <span aria-hidden="true">◉</span>
                  {showDetailedAddress ? "Hide Detailed Address" : "Show Detailed Address"}
                </button>
                {showDetailedAddress && renderDetailedAddress("billingAddress")}
              </div>

              <div className="party-shipping-fields">
                <h3>Shipping Address</h3>
                {!showShippingAddress ? (
                  <button
                    type="button"
                    onClick={() => setShowShippingAddress(true)}
                  >
                    + Add New Address
                  </button>
                ) : (
                  <>
                    <textarea
                      placeholder="Shipping Address"
                      aria-label="Shipping Address"
                      value={party.shippingAddress}
                      onChange={(event) => updateParty("shippingAddress", event.target.value)}
                    />
                    <button
                      className="party-detail-address-toggle"
                      type="button"
                      onClick={() => setShowShippingDetailedAddress((show) => !show)}
                    >
                      {showShippingDetailedAddress ? "Hide Detailed Address" : "Show Detailed Address"}
                    </button>
                    {showShippingDetailedAddress && renderDetailedAddress("shippingAddress")}
                  </>
                )}
              </div>
            </div>
          )}

          {activeTab === "Credit & Balance" && (
            <div className="party-credit-balance-fields">
              <div className="party-credit-balance-row">
                <label>
                  Opening Balance
                  <input
                    type="number"
                    value={party.openingBalance}
                    onChange={(event) => updateParty("openingBalance", event.target.value)}
                  />
                </label>
                <label>
                  As Of Date
                  <span className="party-date-input">
                    <input
                      type="date"
                      aria-label="Balance as of"
                      value={party.balanceAsOf}
                      onChange={(event) => updateParty("balanceAsOf", event.target.value)}
                    />
                    <CalendarDays size={16} />
                  </span>
                </label>
              </div>
              <div className="party-credit-limit-control">
                <strong>Credit Limit <Info size={14} /></strong>
                <div className="party-credit-limit-options">
                  <span className={party.creditLimitUnlimited ? "selected" : ""}>No Limit</span>
                  <button
                    type="button"
                    role="switch"
                    aria-label="Credit limit"
                    aria-checked={!party.creditLimitUnlimited}
                    onClick={() => updateParty("creditLimitUnlimited", !party.creditLimitUnlimited)}
                  >
                    <span />
                  </button>
                  <span className={!party.creditLimitUnlimited ? "selected" : ""}>Custom Limit</span>
                </div>
                {!party.creditLimitUnlimited && (
                  <input
                    type="number"
                    min="0"
                    aria-label="Credit Limit"
                    placeholder="Credit Limit"
                    value={party.creditLimit}
                    onChange={(event) => updateParty("creditLimit", event.target.value)}
                  />
                )}
              </div>
            </div>
          )}

          {activeTab === "Additional Fields" && (
            <div className="party-additional-fields">
              {party.additionalFields.map((field, index) => (
                <div className="party-additional-field-row" key={`additional-field-${index + 1}`}>
                  <input
                    type="checkbox"
                    aria-label={`Enable additional field ${index + 1}`}
                    checked={field.enabled}
                    onChange={(event) => {
                      const additionalFields = party.additionalFields.map((current, currentIndex) => (
                        currentIndex === index ? { ...current, enabled: event.target.checked } : current
                      ));
                      updateParty("additionalFields", additionalFields);
                    }}
                  />
                  <input
                    aria-label={`Additional Field ${index + 1} Name`}
                    placeholder={`Additional Field ${index + 1} Name`}
                    value={field.name}
                    onChange={(event) => {
                      const additionalFields = party.additionalFields.map((current, currentIndex) => (
                        currentIndex === index ? { ...current, name: event.target.value } : current
                      ));
                      updateParty("additionalFields", additionalFields);
                    }}
                  />
                  {index === 3 && (
                    <select
                      aria-label="Additional Field 4 Type"
                      value={field.type}
                      onChange={(event) => {
                        const additionalFields = party.additionalFields.map((current, currentIndex) => (
                          currentIndex === index ? { ...current, type: event.target.value } : current
                        ));
                        updateParty("additionalFields", additionalFields);
                      }}
                    >
                      <option value="Date">dd/mm/yy</option>
                      <option value="Text">Text</option>
                    </select>
                  )}
                </div>
              ))}
            </div>
          )}

          {activeTab === "GST & Address" && (
            <div className="party-inline-actions">
              <button type="button" onClick={requestClose}>Cancel</button>
              <button type="button" onClick={() => submit()} disabled={saving}>
                {saving && <LoadingIndicator label="Saving party" />} {saving ? "Saving..." : isEditing ? "Update" : "Save"}
              </button>
            </div>
          )}
        </form>

        <footer className="party-modal-footer">
          {!isEditing && (
            <button className="party-save-new" type="button" onClick={() => submit(true)} disabled={saving}>
              {saving && <LoadingIndicator label="Saving party" />}
              Save &amp; New
            </button>
          )}
          <button className="party-save" type="button" onClick={() => submit()} disabled={saving}>
            {saving && <LoadingIndicator label="Saving party" />} {saving ? "Saving..." : isEditing ? "Update" : "Save"}
          </button>
        </footer>
      </section>
    </div>
  );
}

function PartySettingsPanel({ settings, onSettingChange, onFieldChange, onClose }) {
  const generalSettings = [
    ["partyGrouping", "Party Grouping"],
    ["shippingAddress", "Shipping Address"],
    ["managePartyStatus", "Manage Party Status"],
    ["paymentReminder", "Enable Payment Reminder"],
  ];

  return createPortal(
    <div
      className="party-settings-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside
        className="party-settings-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="party-settings-title"
      >
        <header className="party-settings-header">
          <h2 id="party-settings-title">Party Settings</h2>
          <button type="button" aria-label="Close party settings" onClick={onClose}>
            <X size={19} />
          </button>
        </header>
        <div className="party-settings-content">
          <section className="party-settings-section">
            <h3>General</h3>
            {generalSettings.map(([key, label]) => (
              <label className="party-settings-checkbox" key={key}>
                <input
                  type="checkbox"
                  checked={settings[key]}
                  onChange={(event) => onSettingChange(key, event.target.checked)}
                />
                <span>{label}</span>
                <Info size={14} aria-hidden="true" />
              </label>
            ))}
            {settings.paymentReminder && (
              <label className="party-reminder-days">
                <span>Remind me for payment due in <Info size={13} aria-hidden="true" /></span>
                <div>
                  <input
                    type="number"
                    min="0"
                    value={settings.reminderDays}
                    onChange={(event) => onSettingChange("reminderDays", event.target.value)}
                    aria-label="Payment reminder days"
                  />
                  <span>(Days)</span>
                </div>
              </label>
            )}
          </section>
          <section className="party-settings-section party-settings-additional">
            <h3>Additional fields <Info size={14} aria-hidden="true" /></h3>
            {settings.additionalFields.map((field, index) => (
              <div className="party-settings-field" key={`party-setting-field-${index + 1}`}>
                <label className="party-settings-checkbox">
                  <input
                    type="checkbox"
                    checked={field.enabled}
                    onChange={(event) => onFieldChange(index, "enabled", event.target.checked)}
                  />
                  <span>Additional Field {index + 1}</span>
                </label>
                <input
                  type="text"
                  value={field.name}
                  onChange={(event) => onFieldChange(index, "name", event.target.value)}
                  placeholder="Enter Field Name"
                  aria-label={`Additional field ${index + 1} name`}
                />
                <label className="party-settings-print">
                  <span>Show In Print</span>
                  <input
                    type="checkbox"
                    checked={field.showInPrint}
                    onChange={(event) => onFieldChange(index, "showInPrint", event.target.checked)}
                    aria-label={`Show additional field ${index + 1} in print`}
                  />
                </label>
              </div>
            ))}
          </section>
        </div>
        <footer className="party-settings-footer">
          <Settings size={16} />
          <span>More Settings</span>
        </footer>
      </aside>
    </div>,
    document.body,
  );
}

function PartiesPage() {
  const [partyState, setPartyState] = useState({ parties: [], selectedId: null, storageError: "" });
  const { parties, selectedId, storageError: partyStorageError } = partyState;
  const [search, setSearch] = useState("");
  const [partyBalanceFilter, setPartyBalanceFilter] = useState("all");
  const [isPartyFilterOpen, setIsPartyFilterOpen] = useState(false);
  const [transactionSearch, setTransactionSearch] = useState("");
  const [columnFilters, setColumnFilters] = useState({});
  const [openColumnFilter, setOpenColumnFilter] = useState(null);
  const [transactionState, setTransactionState] = useState({ partyId: null, rows: [], loading: false, error: "" });
  const [isAddPartyOpen, setIsAddPartyOpen] = useState(false);
  const [editingParty, setEditingParty] = useState(null);
  const [partyModalError, setPartyModalError] = useState("");
  const [isPartySettingsOpen, setIsPartySettingsOpen] = useState(false);
  const [partySettings, setPartySettings] = useState(createDefaultPartySettings);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      listParties({}, controller.signal),
      listAllDocuments(listSalesDocuments, "sale-invoice", controller.signal),
      listAllDocuments(listPurchaseDocuments, "purchase-bill", controller.signal),
    ])
      .then(([partyResult, salesDocuments, purchaseDocuments]) => {
        const loadedParties = partyResult.data.map((party) => {
          const summary = summarizePartyDocuments(party, salesDocuments, purchaseDocuments);
          return { ...party, ...summary, transactions: [] };
        });
        setPartyState({
          parties: loadedParties,
          selectedId: loadedParties[0]?.id ?? null,
          storageError: "",
        });
      })
      .catch((error) => {
        if (error.name !== "AbortError") {
          setPartyState((previous) => ({ ...previous, storageError: error.message }));
        }
      });
    return () => controller.abort();
  }, []);

  const visibleParties = useMemo(
    () => parties.filter((party) => {
      const matchesName = party.name.toLowerCase().includes(search.toLowerCase());
      const balance = Number(party.pendingBalance || 0);
      const matchesBalance = partyBalanceFilter === "all"
        || (partyBalanceFilter === "toCollect" && balance > 0)
        || (partyBalanceFilter === "toPay" && balance < 0)
        || (partyBalanceFilter === "settled" && balance === 0);
      return matchesName && matchesBalance;
    }),
    [parties, partyBalanceFilter, search],
  );
  const selectedParty = parties.find((party) => party.id === selectedId);
  const selectedPartyId = selectedParty?.id;

  useEffect(() => {
    if (!selectedPartyId) return undefined;

    const controller = new AbortController();
    Promise.all([
      listAllDocuments(
        (type, params, signal) => listSalesDocuments(type, { ...params, partyId: selectedPartyId }, signal),
        "sale-invoice",
        controller.signal,
      ),
      listAllDocuments(
        (type, params, signal) => listPurchaseDocuments(type, { ...params, partyId: selectedPartyId }, signal),
        "purchase-bill",
        controller.signal,
      ),
    ])
      .then(async ([salesDocuments, purchaseDocuments]) => {
        const rows = [
          ...salesDocuments.map((document) => ({ ...document, type: "Sale Invoice" })),
          ...purchaseDocuments.map((document) => ({ ...document, type: "Purchase Bill" })),
        ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        const itemIds = [...new Set(rows.flatMap((transaction) => (
          transaction.items || []
        ).map((item) => item.itemId).filter(Boolean)))].slice(0, 100);
        const images = itemIds.length
          ? await getItemImages(itemIds, controller.signal)
          : { data: [] };
        const imageById = new Map(images.data.map((item) => [item.id, item.imageUrl]));
        const rowsWithImages = rows.map((transaction) => ({
          ...transaction,
          items: (transaction.items || []).map((item) => ({
            ...item,
            imageUrl: item.imageUrl || imageById.get(item.itemId) || "",
          })),
        }));
        setTransactionState({ partyId: selectedPartyId, rows: rowsWithImages, loading: false, error: "" });
        setPartyState((previous) => ({
          ...previous,
          parties: previous.parties.map((party) => {
            if (String(party.id) !== String(selectedPartyId)) return party;
            const summary = summarizePartyDocuments(party, salesDocuments, purchaseDocuments);
            return { ...party, ...summary };
          }),
        }));
      })
      .catch((error) => {
        if (error.name !== "AbortError") {
          setTransactionState({ partyId: selectedPartyId, rows: [], loading: false, error: error.message });
        }
      });

    return () => controller.abort();
  }, [selectedPartyId]);

  const currentTransactionState = transactionState.partyId === selectedPartyId
    ? transactionState
    : { rows: [], loading: Boolean(selectedPartyId), error: "" };
  const visibleTransactions = useMemo(() => {
    const query = transactionSearch.trim().toLowerCase();
    return currentTransactionState.rows.filter((transaction) => {
      const itemNames = (transaction.items || []).map((item) => item.name).join(" ");
      const searchableText = `${transaction.type} ${transaction.number} ${itemNames} ${transaction.date}`.toLowerCase();
      if (query && !searchableText.includes(query)) return false;

      return Object.entries(columnFilters).every(([column, value]) => {
        if (!value) return true;
        if (column === "total" || column === "balance") {
          return Number(transaction[column] || 0) >= Number(value);
        }
        const content = column === "items"
          ? itemNames
          : column === "date"
            ? String(transaction.date || "").slice(0, 10)
            : String(transaction[column] || "");
        return content.toLowerCase().includes(value.toLowerCase());
      });
    });
  }, [columnFilters, transactionSearch, currentTransactionState.rows]);
  const activeFilterColumn = transactionColumns.find((column) => column.key === openColumnFilter);

  const saveParty = async (party, keepOpen) => {
    try {
      const payload = partyPayloadFromForm(party);
      const savedParty = await createParty(payload);
      const newParty = {
        ...savedParty,
        amount: "0.00",
        pendingBalance: getOpeningBalance(savedParty).toFixed(2),
        transactions: [],
      };
      setPartyState((previous) => ({
        ...previous,
        parties: [...previous.parties, newParty],
        selectedId: newParty.id,
        storageError: "",
      }));
      setPartyModalError("");
      if (!keepOpen) setIsAddPartyOpen(false);
      return true;
    } catch (saveError) {
      setPartyModalError(saveError.message);
      return false;
    }
  };

  const saveEditedParty = async (party) => {
    if (!editingParty?.id) {
      setPartyModalError("Select a party to update.");
      return false;
    }

    try {
      const updatedParty = await updatePartyRequest(editingParty.id, partyPayloadFromForm(party));
      setPartyState((previous) => ({
        ...previous,
        parties: previous.parties.map((current) => (
          String(current.id) === String(editingParty.id)
            ? {
              ...current,
              ...updatedParty,
              amount: current.amount,
              pendingBalance: (
                Number(current.pendingBalance || 0)
                - getOpeningBalance(current)
                + getOpeningBalance(updatedParty)
              ).toFixed(2),
              transactions: current.transactions || [],
            }
            : current
        )),
        selectedId: updatedParty.id,
        storageError: "",
      }));
      setPartyModalError("");
      setEditingParty(null);
      return true;
    } catch (saveError) {
      setPartyModalError(saveError.message);
      return false;
    }
  };

  return (
    <div className="parties-page">
      <header className="parties-page-header">
        <button className="parties-page-title">
          Parties <ChevronDown size={17} />
        </button>
        <div className="parties-header-actions">
          <button className="add-party-button" onClick={() => { setPartyModalError(""); setEditingParty(null); setIsAddPartyOpen(true); }}>
            <Plus size={17} /> Add Party
          </button>
          <button
            type="button"
            className="party-header-icon"
            aria-label="Party settings"
            aria-expanded={isPartySettingsOpen}
            onClick={() => setIsPartySettingsOpen(true)}
          >
            <Settings size={19} />
          </button>
          <button className="party-header-icon" aria-label="More party actions"><MoreVertical size={19} /></button>
        </div>
      </header>

      {partyStorageError && <p className="party-storage-error" role="alert">{partyStorageError}</p>}
      <div className="parties-workspace">
        <aside className="party-list-panel">
          <label className="party-list-search">
            <Search size={17} />
            <input
              placeholder="Search Party Name"
              aria-label="Search Party Name"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <div className="party-list-table-heading">
            <span>Party Name</span>
            <button
              type="button"
              aria-label="Filter parties by balance"
              aria-expanded={isPartyFilterOpen}
              className={partyBalanceFilter !== "all" ? "active" : ""}
              onClick={() => setIsPartyFilterOpen((open) => !open)}
            >
              <Filter size={14} />
            </button>
            {isPartyFilterOpen && (
              <label className="party-balance-filter">
                <span>Balance status</span>
                <select
                  value={partyBalanceFilter}
                  onChange={(event) => {
                    setPartyBalanceFilter(event.target.value);
                    setIsPartyFilterOpen(false);
                  }}
                >
                  <option value="all">All parties</option>
                  <option value="toCollect">To collect</option>
                  <option value="toPay">To pay</option>
                  <option value="settled">Settled</option>
                </select>
              </label>
            )}
            <span>Amount</span>
            <span>Pending Balance</span>
          </div>
          <div className="party-list-rows">
            {visibleParties.map((party) => (
              <button
                className={`party-list-row${selectedId === party.id ? " selected" : ""}`}
                key={party.id}
                onClick={() => setPartyState((previous) => ({ ...previous, selectedId: party.id }))}
              >
                <span>{party.name}</span>
                <span>{party.amount}</span>
                <span className={Number(party.pendingBalance) < 0 ? "to-pay" : ""}>{party.pendingBalance}</span>
              </button>
            ))}
            {visibleParties.length === 0 && <p className="party-empty-list">No parties found.</p>}
          </div>
          <div className="party-contacts-card">
            <span className="party-contacts-icon"><Phone size={19} /></span>
            <p>Use contacts from your Phone or Gmail to <strong>quickly create parties.</strong></p>
            <ChevronDown size={16} />
          </div>
        </aside>

        <section className="party-details-panel">
          <header className="party-profile-header">
            <div className="party-profile-name">
              <h1>{selectedParty?.name || "Select a party"}</h1>
              {selectedParty && (
                <button
                  type="button"
                  aria-label="Edit party"
                  onClick={() => {
                    setPartyModalError("");
                    setIsAddPartyOpen(false);
                    setEditingParty(selectedParty);
                  }}
                >
                  <Pencil size={16} />
                </button>
              )}
            </div>
            <div className="party-profile-actions">
              <button className="party-chat-action" aria-label="Send message"><MessageCircle size={16} /></button>
              <button className="party-whatsapp-action" aria-label="WhatsApp"><MessageCircle size={17} /></button>
              <button className="party-call-action" aria-label="Call party"><Phone size={17} /></button>
            </div>
          </header>

          <section className="party-transactions">
            <div className="party-transactions-heading">
              <h2>Transactions</h2>
              <label className="party-transaction-search">
                <Search size={18} />
                <input
                  aria-label="Search party transactions"
                  value={transactionSearch}
                  onChange={(event) => setTransactionSearch(event.target.value)}
                />
              </label>
              <button aria-label="Print transactions"><Printer size={18} /></button>
              <button aria-label="Export transactions"><FileSpreadsheet size={18} /></button>
            </div>
            <div className="party-transactions-table-wrap">
              <table className="party-transactions-table">
                <thead>
                  <tr>
                    {transactionColumns.map((column) => (
                      <th key={column.key}>
                        <span>{column.label}</span>
                        <button
                          type="button"
                          className={columnFilters[column.key] ? "active" : ""}
                          aria-label={`Filter by ${column.label.toLowerCase()}`}
                          aria-expanded={openColumnFilter === column.key}
                          onClick={() => setOpenColumnFilter((current) => current === column.key ? null : column.key)}
                        >
                          <Filter size={13} />
                        </button>
                      </th>
                    ))}
                  </tr>
                  {activeFilterColumn && (
                    <tr className="party-column-filter-row">
                      <td colSpan={transactionColumns.length}>
                        <label>
                          <span>{activeFilterColumn.inputType === "number" ? `Minimum ${activeFilterColumn.label.toLowerCase()}` : `Search ${activeFilterColumn.label.toLowerCase()}`}</span>
                          <input
                            autoFocus
                            type={activeFilterColumn.inputType}
                            min={activeFilterColumn.inputType === "number" ? "0" : undefined}
                            value={columnFilters[activeFilterColumn.key] || ""}
                            onChange={(event) => setColumnFilters((current) => ({
                              ...current,
                              [activeFilterColumn.key]: event.target.value,
                            }))}
                            onKeyDown={(event) => {
                              if (event.key === "Escape") setOpenColumnFilter(null);
                            }}
                          />
                        </label>
                        {columnFilters[activeFilterColumn.key] && (
                          <button
                            type="button"
                            className="party-column-filter-clear"
                            onClick={() => setColumnFilters((current) => ({ ...current, [activeFilterColumn.key]: "" }))}
                          >
                            Clear filter
                          </button>
                        )}
                      </td>
                    </tr>
                  )}
                </thead>
                <tbody>
                  {visibleTransactions.map((transaction) => {
                    const itemNames = (transaction.items || []).map((item) => item.name).filter(Boolean);
                    return (
                      <tr key={`${transaction.id}-${transaction.type}`}>
                        <td>{transaction.type}</td>
                        <td>{transaction.number || "—"}</td>
                        <td>{transaction.date ? new Date(transaction.date).toLocaleDateString("en-IN") : "—"}</td>
                        <td className="party-transaction-items" title={itemNames.join(", ")}>
                          {transaction.items?.length ? (
                            <div className="party-transaction-item-list">
                              {transaction.items.map((item, index) => (
                                <span className="party-transaction-item" key={`${item.itemId || item.name}-${index}`}>
                                  {item.imageUrl
                                    ? <img src={item.imageUrl} alt="" />
                                    : <span className="party-transaction-item-placeholder"><Package size={15} aria-hidden="true" /></span>}
                                  <span>{item.name}</span>
                                </span>
                              ))}
                            </div>
                          ) : "No item details"}
                        </td>
                        <td>₹{Number(transaction.total || 0).toFixed(2)}</td>
                        <td>₹{Math.max(0, Number(transaction.balance || 0)).toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {currentTransactionState.loading ? (
              <p className="party-transaction-status" role="status">Loading party transactions...</p>
            ) : currentTransactionState.error ? (
              <p className="party-transaction-status error" role="alert">{currentTransactionState.error}</p>
            ) : visibleTransactions.length === 0 ? (
              <div className="party-no-transactions">
                <div className="party-empty-illustration">
                  <FileSpreadsheet size={37} />
                </div>
                <h3>{currentTransactionState.rows.length ? "No transactions match these filters" : "No Transactions to show"}</h3>
                <p>{currentTransactionState.rows.length ? "Try changing the search or filters." : "You haven’t added any transactions yet."}</p>
                {currentTransactionState.rows.length > 0 && (
                  <button
                    type="button"
                    className="party-clear-all-filters"
                    onClick={() => {
                      setTransactionSearch("");
                      setColumnFilters({});
                      setOpenColumnFilter(null);
                    }}
                  >
                    Clear filters
                  </button>
                )}
              </div>
            ) : null}
          </section>
        </section>
      </div>

      {(isAddPartyOpen || editingParty) && (
        <PartyModal
          key={editingParty ? `edit-${editingParty.id}` : "add-party"}
          initialParty={editingParty}
          onClose={() => {
            setIsAddPartyOpen(false);
            setEditingParty(null);
          }}
          onSave={editingParty ? saveEditedParty : saveParty}
          onOpenSettings={() => setIsPartySettingsOpen(true)}
          error={partyModalError}
        />
      )}
      {isPartySettingsOpen && (
        <PartySettingsPanel
          settings={partySettings}
          onSettingChange={(key, value) => {
            setPartySettings((current) => ({ ...current, [key]: value }));
          }}
          onFieldChange={(index, key, value) => {
            setPartySettings((current) => ({
              ...current,
              additionalFields: current.additionalFields.map((field, fieldIndex) => (
                fieldIndex === index ? { ...field, [key]: value } : field
              )),
            }));
          }}
          onClose={() => setIsPartySettingsOpen(false)}
        />
      )}
    </div>
  );
}

export default PartiesPage;
