import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Building2, Globe2, Info, Lock, Pencil, Plus, Search, X } from "lucide-react";
import { createBusiness, setBusinessDefault } from "@/features/businesses/businessApi";
import { businessAddedOrUpdated } from "@/features/businesses/businessSlice";
import {
  getActiveBusinessId, getBusinessDefaultVersion, saveActiveBusinessOverride,
} from "@/features/businesses/businessStorage";
import AddFirmModal from "./AddFirmModal";
import SetDefaultFirmModal from "./SetDefaultFirmModal";
import PrintSettings from "./PrintSettings";
import TransactionSettings from "./TransactionSettings";
import GstSettings from "./GstSettings";
import {
  AccountingSettings, MultiCurrencySettings, PartySettings, ServiceRemindersSettings, TransactionMessageSettings,
} from "./AdditionalSettingsPages";
import useBusinessSettings from "./useBusinessSettings";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";

const MAX_FIRMS = 10;
const multiFirmPreferenceKey = "vyapar-multi-firm-enabled";

function readMultiFirmPreference() {
  try {
    const savedPreference = window.localStorage.getItem(multiFirmPreferenceKey);
    return savedPreference === null ? true : savedPreference === "true";
  } catch {
    return true;
  }
}

const settingCategories = [
  "General",
  "Transaction",
  "Print",
  "Taxes & GST",
  "Transaction Message",
  "Party",
  "Item",
  "Service Reminders",
  "Accounting",
  "Multi Currency",
];

const categoryOptions = {
  Transaction: ["Stop Sale on Negative Stock", "Block New Items from Txn Form", "Block New Parties from Txn Form"],
  Print: ["Show Business Name", "Print Item Description", "Show Terms and Conditions"],
  "Taxes & GST": ["GSTIN Number", "Enable Tax Inclusive Pricing", "Show Tax Summary"],
  "Transaction Message": ["Send SMS after transaction", "Send WhatsApp message", "Include payment reminder"],
  Party: ["Enable Party Credit Limit", "Show Party Balance", "Enable Party Reminder"],
  Item: ["Track Stock Quantity", "Allow Negative Stock", "Show Item Code"],
  "Service Reminders": ["Enable Service Reminders", "Send Reminder Notifications", "Show Upcoming Services"],
  Accounting: ["Enable Audit Trail", "Enable Multi Firm", "Show Account Balances"],
  "Multi Currency": ["Enable Multi Currency", "Show Exchange Rate"],
};

const settingDescriptions = {
  "Enable Item": "Enable or disable items in business transactions.",
  "What do you sell?": "Choose whether your business sells products, services, or both.",
  "Barcode Scan": "Allow items to be found by scanning their barcode.",
  "Stock Maintenance": "Track stock quantities for your items.",
  Manufacturing: "Enable manufacturing details for items.",
  "Show Low Stock Dialog": "Show a warning when an item's stock is low.",
  "Items Unit": "Enable units of measurement for items.",
  "Default Unit": "Choose a default unit for new items.",
  "Item Category": "Organize items into categories.",
  "Party Wise Item Rate": "Set different item rates for different parties.",
  Description: "Show an item description field in transactions.",
  "Item wise Tax": "Set tax rates individually for items.",
  "Item wise Discount": "Apply discounts to individual items.",
  "Update Sale Price from Transaction": "Update an item's sale price from a transaction.",
  Quantity: "Set the number of decimal places used for item quantities.",
  "Wholesale Price": "Enable a separate wholesale price for items.",
  MRP: "Add a maximum retail price field to items.",
  "Calculate Tax based on MRP": "Calculate item tax using its MRP.",
  "Serial No./ IMEI No. etc": "Track unique serial or IMEI numbers for items.",
  "Batch No.": "Track items by batch number.",
  "Exp Date": "Record an item's expiry date.",
  "Mfg Date": "Record an item's manufacturing date.",
  "Model No.": "Add a model number field to items.",
  Size: "Add a size field to items.",
};

function SettingInfo({ label }) {
  const description = settingDescriptions[label] || `Information about ${label}.`;

  return (
    <span
      className="settings-info-tooltip"
      role="img"
      aria-label={`${label} information`}
      aria-description={description}
      data-tooltip={description}
      tabIndex={0}
    >
      <Info size={13} className="settings-info-icon" aria-hidden="true" />
    </span>
  );
}

function SettingCheckbox({ label, checked, onChange, info = true }) {
  return (
    <div className="settings-checkbox-row">
      <label>
        <input type="checkbox" checked={checked} onChange={onChange} />
        <span>{label}</span>
      </label>
      {info && <SettingInfo label={label} />}
    </div>
  );
}

function SectionHeading({ children, info = false }) {
  return (
    <div className="settings-section-heading">
      <h2>
        {children}
        {info && <SettingInfo label={`${children}`} />}
      </h2>
    </div>
  );
}

function GeneralSettings({
  preferences,
  togglePreference,
  businesses,
  activeBusinessId,
  onAddFirm,
  onSelectFirm,
  onSetDefaultFirm,
  firmError,
  firmNotice,
}) {
  const [currency, setCurrency] = useState("₹");
  const [decimalPlaces, setDecimalPlaces] = useState("2");
  const [backupDays, setBackupDays] = useState("2");
  const [zoom, setZoom] = useState("100");
  const ownedFirmCount = businesses.filter((business) => business.role === "owner").length;

  return (
    <div className="settings-grid">
      <section className="settings-group">
        <SectionHeading>Application</SectionHeading>
        <SettingCheckbox
          label="Enable Passcode"
          checked={preferences.passcode}
          onChange={() => togglePreference("passcode")}
          info
        />
        <div className="settings-form-row">
          <label htmlFor="business-currency">Business Currency</label>
          <SettingInfo label="Business Currency" />
          <select
            id="business-currency"
            className="currency-select"
            value={currency}
            onChange={(event) => setCurrency(event.target.value)}
          >
            <option value="₹">₹</option>
            <option value="$">$</option>
            <option value="€">€</option>
            <option value="£">£</option>
          </select>
        </div>
        <div className="settings-form-row amount-row">
          <label htmlFor="decimal-places">
            Amount
            <small>(upto Decimal Places)</small>
          </label>
          <SettingInfo label="Amount" />
          <input
            id="decimal-places"
            className="decimal-input"
            type="number"
            min="0"
            max="4"
            value={decimalPlaces}
            onChange={(event) => setDecimalPlaces(event.target.value)}
          />
          <span className="number-spinner" aria-hidden="true">⌃<br />⌄</span>
          <span className="example-value">e.g. 0.00</span>
        </div>
        <SettingCheckbox
          label="GSTIN Number"
          checked={preferences.gstin}
          onChange={() => togglePreference("gstin")}
          info
        />
        <SettingCheckbox
          label="Stop Sale on Negative Stock"
          checked={preferences.negativeStock}
          onChange={() => togglePreference("negativeStock")}
          info
        />
        <SettingCheckbox
          label="Block New Items from Txn Form"
          checked={preferences.blockItems}
          onChange={() => togglePreference("blockItems")}
          info
        />
        <SettingCheckbox
          label="Block New Parties from Txn Form"
          checked={preferences.blockParties}
          onChange={() => togglePreference("blockParties")}
          info
        />
      </section>

      <section className="settings-group settings-multi-firm-group">
        <div className="settings-section-heading settings-firm-heading">
          <SettingCheckbox
            label="Multi Firm"
            checked={preferences.multiFirm}
            onChange={() => togglePreference("multiFirm")}
            info={false}
          />
          {preferences.multiFirm && (
            <button type="button" className="settings-add-firm" onClick={onAddFirm} disabled={ownedFirmCount >= MAX_FIRMS}>
              <Plus size={14} /> Add Firm
            </button>
          )}
        </div>
        {preferences.multiFirm ? (
          <>
            <div className="firm-list">
              {businesses.map((business) => {
                const active = business.id === activeBusinessId;
                return (
                  <div className={`firm-card${active ? " active" : ""}`} key={business.id}>
                    <button
                      type="button"
                      className="firm-select"
                      aria-pressed={active}
                      onClick={() => onSelectFirm(business.id)}
                    >
                      <span className={`firm-radio${active ? " selected" : ""}`} aria-hidden="true" />
                      <span className="firm-name">{business.name}</span>
                      {business.isDefault && <span className="firm-default">DEFAULT</span>}
                      {business.isDefault && <span className="firm-device-badge"><Globe2 size={11} /> ALL DEVICES</span>}
                    </button>
                    <button
                      type="button"
                      className="firm-edit-button"
                      aria-label={`Set ${business.name} as default`}
                      onClick={() => onSetDefaultFirm(business)}
                    >
                      <Pencil size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
            {ownedFirmCount >= MAX_FIRMS && (
              <p className="firm-limit-message" role="status">You can create up to {MAX_FIRMS} firms.</p>
            )}
            {firmNotice && <p className="firm-notice" role="status">{firmNotice}</p>}
            {firmError && <p className="firm-error" role="alert">{firmError}</p>}
            {businesses.length === 0 && (
              <p className="firm-empty"><Building2 size={15} /> No firms are available yet.</p>
            )}
          </>
        ) : (
          <p className="firm-disabled-message">Enable Multi Firm to add and switch between companies.</p>
        )}
      </section>

      <section className="settings-group">
        <SectionHeading>Backup &amp; History</SectionHeading>
        <SettingCheckbox
          label="Auto Backup"
          checked={preferences.autoBackup}
          onChange={() => togglePreference("autoBackup")}
          info
        />
        <p className="last-backup">
          Last Backup 08/12/2026 | 04:12 PM
          <SettingInfo label="Last Backup" />
        </p>
        <div className="backup-frequency">
          <label htmlFor="backup-days">Auto Backup every</label>
          <input
            id="backup-days"
            type="number"
            min="1"
            value={backupDays}
            onChange={(event) => setBackupDays(event.target.value)}
          />
          <span>days</span>
          <SettingInfo label="Auto Backup every" />
        </div>
        <SettingCheckbox
          label="Audit Trail"
          checked={preferences.auditTrail}
          onChange={() => togglePreference("auditTrail")}
          info
        />
      </section>

      <section className="settings-group">
        <SectionHeading>More Transactions</SectionHeading>
        <SettingCheckbox
          label="Estimate/Quotation"
          checked={preferences.estimate}
          onChange={() => togglePreference("estimate")}
          info
        />
        <SettingCheckbox
          label="Proforma Invoice"
          checked={preferences.proforma}
          onChange={() => togglePreference("proforma")}
          info
        />
        <SettingCheckbox
          label="Sale/Purchase Order"
          checked={preferences.orders}
          onChange={() => togglePreference("orders")}
          info
        />
        <SettingCheckbox
          label="Other Income"
          checked={preferences.otherIncome}
          onChange={() => togglePreference("otherIncome")}
          info
        />
        <SettingCheckbox
          label="Fixed Assets (FA)"
          checked={preferences.fixedAssets}
          onChange={() => togglePreference("fixedAssets")}
          info
        />
        <SettingCheckbox
          label="Delivery Challan"
          checked={preferences.deliveryChallan}
          onChange={() => togglePreference("deliveryChallan")}
          info
        />
      </section>

      <section className="settings-group">
        <SectionHeading>Stock Transfer Between Godowns</SectionHeading>
        <p className="settings-description">
          Manage all your stores/godowns and transfer stock seamlessly between them.
          Using this feature, you can transfer stock between stores/godowns and manage
          your inventory more efficiently.
        </p>
        <SettingCheckbox
          label="Godown management & Stock transfer"
          checked={preferences.godown}
          onChange={() => togglePreference("godown")}
          info
        />
      </section>

      <section className="settings-group customize-group">
        <SectionHeading>Customize Your View</SectionHeading>
        <p className="customize-title">Choose Your Screen Zoom/Scale</p>
        <p className="settings-description">
          You can use this setting to resize the Vyapar screen, making it larger or smaller
          to fit your preferences.
        </p>
        <div className="zoom-control">
          <input
            aria-label="Screen zoom"
            type="range"
            min="70"
            max="130"
            step="10"
            value={zoom}
            onChange={(event) => setZoom(event.target.value)}
          />
          <button type="button">Apply</button>
        </div>
        <div className="zoom-labels">
          {[70, 80, 90, 100, 110, 115, 120, 130].map((value) => (
            <span key={value}>{value}%</span>
          ))}
        </div>
      </section>
    </div>
  );
}

const itemDefaults = {
  enabled: true, type: "Product/Service", barcode: false, stock: true, manufacturing: false,
  lowStock: true, units: true, defaultUnit: false, category: true, partyRate: false,
  description: false, itemTax: true, discount: false, salePrice: false, mrp: false,
  mrpTax: false, wholesalePrice: false, serial: false, batch: false, expiry: false,
  manufacturingDate: false, model: false, size: false, quantityDecimals: 2,
  labels: { mrp: "MRP", serial: "Serial No.", batch: "Batch No.", expiry: "Exp. Date", manufacturingDate: "Mfg. Date", model: "Model No.", size: "Size", description: "Description" },
  expiryFormat: "mm/yy",
  manufacturingDateFormat: "dd/mm/yy",
  customFields: [],
  customFieldAdded: false,
};

const customFieldPlaceholders = ["E.g: Material", "E.g: Mfg. Date", "E.g: Exp. Date", "E.g: Size", "E.g: Brand", "E.g: Color"];
const customFieldDefaults = customFieldPlaceholders.map(() => ({ enabled: false, name: "", showInPrint: false }));

function ItemSettings() {
  const { confirm, dialog } = useConfirmDialog();
  const { saveMessage, settings, updateSetting, updateSettings } = useBusinessSettings("item", itemDefaults);
  const [descriptionEditing, setDescriptionEditing] = useState(false);
  const [customFieldsOpen, setCustomFieldsOpen] = useState(false);
  const [customFieldDraft, setCustomFieldDraft] = useState(customFieldDefaults);
  const [customFieldError, setCustomFieldError] = useState("");
  const toggleOption = (key) => updateSetting(key, !settings[key]);
  const labels = { ...itemDefaults.labels, ...(settings.labels || {}) };
  const openCustomFields = () => {
    const savedFields = Array.isArray(settings.customFields) ? settings.customFields : [];
    setCustomFieldDraft(customFieldDefaults.map((field, index) => ({
      ...field,
      ...(savedFields[index] || {}),
    })));
    setCustomFieldError("");
    setCustomFieldsOpen(true);
  };
  const closeCustomFields = async () => {
    if (await confirm({
      title: "Close Custom Fields?",
      message: "Your unsaved custom field changes will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) setCustomFieldsOpen(false);
  };
  const updateCustomField = (index, changes) => {
    setCustomFieldDraft((fields) => fields.map((field, currentIndex) =>
      currentIndex === index ? { ...field, ...changes } : field));
    setCustomFieldError("");
  };
  const saveCustomFields = (event) => {
    event.preventDefault();
    const invalidEnabledField = customFieldDraft.some((field) => field.enabled && !field.name.trim());
    if (invalidEnabledField) {
      setCustomFieldError("Enter a name for each enabled custom field.");
      return;
    }

    const savedCustomFields = customFieldDraft.map((field) => ({
      ...field,
      name: field.name.trim(),
      showInPrint: field.enabled && field.showInPrint,
    }));
    updateSettings({
      customFields: savedCustomFields,
      customFieldAdded: savedCustomFields.some((field) => field.enabled),
    });
    setCustomFieldsOpen(false);
  };
  const checkbox = (label, key) => (
    <SettingCheckbox label={label} checked={Boolean(settings[key])} onChange={() => toggleOption(key)} info />
  );
  const updateLabel = (key, value) => updateSetting("labels", { ...labels, [key]: value });

  return (
    <div className="item-settings-layout">
      {dialog}
      <section className="settings-group">
        <SectionHeading>Item Settings</SectionHeading>
        {checkbox("Enable Item", "enabled")}
        <div className="item-setting-select-row">
          <label htmlFor="item-type">What do you sell?</label>
          <SettingInfo label="What do you sell?" />
          <select id="item-type" value={settings.type} onChange={(event) => updateSetting("type", event.target.value)}>
            <option>Product/Service</option><option>Product</option><option>Service</option>
          </select>
        </div>
        {checkbox("Barcode Scan", "barcode")}
        {checkbox("Stock Maintenance", "stock")}
        <div className="item-manufacturing-row">
          {checkbox("Manufacturing", "manufacturing")}
          <span className="item-locked-badge"><Lock size={10} /> Locked</span>
        </div>
        {checkbox("Show Low Stock Dialog", "lowStock")}
        {checkbox("Items Unit", "units")}
        {checkbox("Default Unit", "defaultUnit")}
        {checkbox("Item Category", "category")}
        {checkbox("Party Wise Item Rate", "partyRate")}
        <div className="item-description-setting">
          {checkbox("Description", "description")}
          <button type="button" onClick={() => setDescriptionEditing((editing) => !editing)}>
            {descriptionEditing ? "Done" : "Change Text"}
          </button>
        </div>
        {descriptionEditing && (
          <input
            className="item-description-label-input"
            aria-label="Description field label"
            value={labels.description}
            onChange={(event) => updateLabel("description", event.target.value)}
          />
        )}
        {checkbox("Item wise Tax", "itemTax")}
        {checkbox("Item wise Discount", "discount")}
        {checkbox("Update Sale Price from Transaction", "salePrice")}
        <div className="item-setting-quantity">
          <label htmlFor="item-quantity">Quantity<small>(upto Decimal Places)</small></label>
          <SettingInfo label="Quantity" />
          <input id="item-quantity" type="number" value={settings.quantityDecimals} min="0" max="6" onChange={(event) => updateSetting("quantityDecimals", Number(event.target.value))} />
          <span>e.g. 0.00</span>
        </div>
        {checkbox("Wholesale Price", "wholesalePrice")}
      </section>

      <section className="settings-group">
        <SectionHeading>Additional Item Fields</SectionHeading>
        <h3 className="item-settings-subheading">MRP/Price</h3>
        <div className="item-setting-control-row">
          {checkbox("MRP", "mrp")}
          <input aria-label="MRP field label" placeholder="MRP" value={settings.labels.mrp} onChange={(event) => updateLabel("mrp", event.target.value)} />
        </div>
        {checkbox("Calculate Tax based on MRP", "mrpTax")}
        <h3 className="item-settings-subheading">Serial No. Tracking</h3>
        <div className="item-setting-control-row">
          {checkbox("Serial No./ IMEI No. etc", "serial")}
          <input aria-label="Serial number field label" placeholder="Serial No." value={settings.labels.serial} onChange={(event) => updateLabel("serial", event.target.value)} />
        </div>
        <h3 className="item-settings-subheading">Batch Tracking</h3>
        <div className="item-setting-control-row">
          {checkbox("Batch No.", "batch")}
          <input aria-label="Batch number field label" placeholder="Batch No." value={settings.labels.batch} onChange={(event) => updateLabel("batch", event.target.value)} />
        </div>
        <div className="item-setting-control-row">
          {checkbox("Exp Date", "expiry")}
          <select aria-label="Expiry date format" value={settings.expiryFormat} onChange={(event) => updateSetting("expiryFormat", event.target.value)}>
            <option>mm/yy</option><option>dd/mm/yy</option>
          </select>
          <input aria-label="Expiry date field label" placeholder="Exp. Date" value={settings.labels.expiry} onChange={(event) => updateLabel("expiry", event.target.value)} />
        </div>
        <div className="item-setting-control-row">
          {checkbox("Mfg Date", "manufacturingDate")}
          <select aria-label="Manufacturing date format" value={settings.manufacturingDateFormat} onChange={(event) => updateSetting("manufacturingDateFormat", event.target.value)}>
            <option>dd/mm/yy</option><option>mm/yy</option>
          </select>
          <input aria-label="Manufacturing date field label" placeholder="Mfg. Date" value={settings.labels.manufacturingDate} onChange={(event) => updateLabel("manufacturingDate", event.target.value)} />
        </div>
        <div className="item-setting-control-row">
          {checkbox("Model No.", "model")}
          <input aria-label="Model number field label" placeholder="Model No." value={settings.labels.model} onChange={(event) => updateLabel("model", event.target.value)} />
        </div>
        <div className="item-setting-control-row">
          {checkbox("Size", "size")}
          <input aria-label="Size field label" placeholder="Size" value={settings.labels.size} onChange={(event) => updateLabel("size", event.target.value)} />
        </div>
      </section>

      <section className="settings-group">
        <SectionHeading info>Item Custom Fields</SectionHeading>
        <button type="button" className="item-custom-fields-button" onClick={openCustomFields}>
          Add Custom Fields &gt;
        </button>
      </section>
      <p className="settings-save-status" role="status">{saveMessage}</p>
      {customFieldsOpen && (
        <div className="settings-dialog-overlay item-custom-fields-overlay" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeCustomFields();
        }}>
          <form
            className="settings-dialog-card item-custom-fields-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="item-custom-fields-title"
            onSubmit={saveCustomFields}
          >
            <header>
              <h2 id="item-custom-fields-title">Add Custom Fields</h2>
              <button type="button" aria-label="Close custom fields" onClick={closeCustomFields}>
                <X size={20} />
              </button>
            </header>
            <div className="item-custom-fields-list">
              {customFieldDraft.map((field, index) => (
                <div className="item-custom-field-row" key={index}>
                  <input
                    type="checkbox"
                    aria-label={`Enable custom field ${index + 1}`}
                    checked={field.enabled}
                    onChange={(event) => updateCustomField(index, { enabled: event.target.checked })}
                  />
                  <div className="item-custom-field-input">
                    <label htmlFor={`item-custom-field-${index}`}>
                      Custom Field {index + 1}<span aria-hidden="true">*</span>
                    </label>
                    <input
                      id={`item-custom-field-${index}`}
                      aria-label={`Custom field ${index + 1} name`}
                      aria-invalid={Boolean(customFieldError && field.enabled && !field.name.trim())}
                      placeholder={customFieldPlaceholders[index]}
                      value={field.name}
                      onChange={(event) => updateCustomField(index, { name: event.target.value })}
                    />
                  </div>
                  <label className="item-custom-field-print">
                    <input
                      type="checkbox"
                      checked={Boolean(field.showInPrint)}
                      disabled={!field.enabled}
                      onChange={(event) => updateCustomField(index, { showInPrint: event.target.checked })}
                    />
                    <span>Show in print</span>
                  </label>
                </div>
              ))}
            </div>
            {customFieldError && <p className="item-custom-fields-error" role="alert">{customFieldError}</p>}
            <footer>
              <button type="button" onClick={closeCustomFields}>Cancel</button>
              <button type="submit">Save</button>
            </footer>
          </form>
        </div>
      )}
    </div>
  );
}

export default function SettingsPage({ onClose, initialCategory = "General" }) {
  const { confirm, dialog } = useConfirmDialog();
  const dispatch = useDispatch();
  const businesses = useSelector((state) => state.businesses);
  const [activeCategory, setActiveCategory] = useState(initialCategory);
  const [searchOpen, setSearchOpen] = useState(false);
  const [categoryQuery, setCategoryQuery] = useState("");
  const [preferences, setPreferences] = useState(() => ({
    passcode: false,
    gstin: true,
    negativeStock: false,
    blockItems: false,
    blockParties: false,
    multiFirm: readMultiFirmPreference(),
    autoBackup: true,
    auditTrail: true,
    estimate: true,
    proforma: true,
    orders: true,
    otherIncome: false,
    fixedAssets: false,
    deliveryChallan: true,
    godown: false,
  }));
  const [addFirmOpen, setAddFirmOpen] = useState(false);
  const [defaultFirm, setDefaultFirm] = useState(null);
  const [firmError, setFirmError] = useState("");
  const [firmNotice, setFirmNotice] = useState("");
  const activeBusinessId = getActiveBusinessId();

  const togglePreference = (key) => {
    const nextValue = !preferences[key];
    setPreferences((previous) => ({ ...previous, [key]: nextValue }));
    if (key === "multiFirm") {
      try {
        window.localStorage.setItem(multiFirmPreferenceKey, String(nextValue));
      } catch {
        setFirmError("The Multi Firm preference could not be saved in this browser.");
      }
    }
  };
  const addFirm = async (businessDetails) => {
    if (businesses.filter((business) => business.role === "owner").length >= MAX_FIRMS) {
      throw new Error(`You can create up to ${MAX_FIRMS} firms.`);
    }
    const business = await createBusiness(businessDetails);
    dispatch(businessAddedOrUpdated(business));
    setFirmError("");
    setFirmNotice(`${business.name} was added. Select it to start using its separate data.`);
  };
  const selectFirm = (businessId) => {
    if (businessId === activeBusinessId) return;
    try {
      saveActiveBusinessOverride(businessId, getBusinessDefaultVersion(businesses));
      window.location.reload();
    } catch (error) {
      setFirmError(error.message);
    }
  };
  const setFirmDefault = async (business, scope) => {
    if (scope === "all") {
      await setBusinessDefault(business.id);
    } else {
      saveActiveBusinessOverride(business.id, getBusinessDefaultVersion(businesses));
    }
    window.location.reload();
  };
  const visibleCategories = settingCategories.filter((category) =>
    category.toLowerCase().includes(categoryQuery.toLowerCase()),
  );
  const requestClose = async () => {
    if (!onClose) return;
    if (await confirm({
      title: "Close Settings?",
      message: "Your unsaved settings changes will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) onClose();
  };

  return (
    <section className="settings-screen">
      {dialog}
      <aside className="settings-sidebar">
        <header className="settings-sidebar-header">
          {searchOpen ? (
            <input
              autoFocus
              aria-label="Search settings"
              placeholder="Search settings"
              value={categoryQuery}
              onChange={(event) => setCategoryQuery(event.target.value)}
            />
          ) : (
            <h1>Settings</h1>
          )}
          <button
            type="button"
            aria-label={searchOpen ? "Close settings search" : "Search settings"}
            onClick={() => {
              setSearchOpen((open) => !open);
              setCategoryQuery("");
            }}
          >
            <Search size={19} />
          </button>
        </header>
        <nav className="settings-navigation" aria-label="Settings categories">
          {visibleCategories.map((category) => (
            <button
              className={activeCategory === category ? "active" : ""}
              key={category}
              onClick={() => setActiveCategory(category)}
            >
              {category}
            </button>
          ))}
        </nav>
      </aside>

      <section className="settings-content">
        <button className="settings-close" type="button" aria-label="Close settings" onClick={requestClose}>
          <X size={20} />
        </button>
        {activeCategory === "Transaction" ? (
          <TransactionSettings />
        ) : activeCategory === "Print" ? (
          <PrintSettings />
        ) : activeCategory === "Taxes & GST" ? (
          <GstSettings />
        ) : activeCategory === "Transaction Message" ? (
          <TransactionMessageSettings />
        ) : activeCategory === "Party" ? (
          <PartySettings />
        ) : activeCategory === "Service Reminders" ? (
          <ServiceRemindersSettings />
        ) : activeCategory === "Accounting" ? (
          <AccountingSettings />
        ) : activeCategory === "Multi Currency" ? (
          <MultiCurrencySettings />
        ) : activeCategory === "Item" ? (
          <ItemSettings />
        ) : activeCategory === "General" ? (
          <GeneralSettings
            preferences={preferences}
            togglePreference={togglePreference}
            businesses={businesses}
            activeBusinessId={activeBusinessId}
            onAddFirm={() => {
              setFirmError("");
              setFirmNotice("");
              setAddFirmOpen(true);
            }}
            onSelectFirm={selectFirm}
            onSetDefaultFirm={(business) => setDefaultFirm(business)}
            firmError={firmError}
            firmNotice={firmNotice}
          />
        ) : (
          <section className="settings-group other-settings-group">
            <SectionHeading>{activeCategory}</SectionHeading>
            {(categoryOptions[activeCategory] || []).map((label, index) => {
              const key = `${activeCategory}-${index}`;
              return (
                <SettingCheckbox
                  key={key}
                  label={label}
                  checked={Boolean(preferences[key])}
                  onChange={() => togglePreference(key)}
                  info
                />
              );
            })}
          </section>
        )}
      </section>
      {addFirmOpen && <AddFirmModal onClose={() => setAddFirmOpen(false)} onCreate={addFirm} />}
      {defaultFirm && (
        <SetDefaultFirmModal
          business={defaultFirm}
          onClose={() => setDefaultFirm(null)}
          onSetDefault={setFirmDefault}
        />
      )}
    </section>
  );
}
