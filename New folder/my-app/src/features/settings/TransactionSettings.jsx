import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { SectionHeading, SettingCheckbox, SettingInfo } from "./SettingsControls";
import useBusinessSettings from "./useBusinessSettings";

const transactionDefaults = {
  invoiceNumber: true,
  addTime: false,
  cashSale: false,
  billingName: false,
  customerPo: false,
  inclusiveTaxRate: true,
  displayPurchasePrice: true,
  recentSalePrices: false,
  recentPurchasePrices: false,
  freeItemQuantity: false,
  countEnabled: false,
  countText: "Count",
  transactionTax: false,
  transactionDiscount: false,
  roundOff: true,
  roundMode: "Nearest",
  roundTo: "1",
  eWayBill: false,
  quickEntry: false,
  hideInvoicePreview: false,
  repeatInvoices: false,
  passcodeEditDelete: false,
  discountDuringPayments: false,
  linkPayments: false,
  dueDates: false,
  showProfit: false,
  termsAndConditions: true,
  termsText: "Thanks for doing business with us!",
  additionalFields: "",
  transportationDetails: "",
  additionalCharges: "",
  salePrefix: "None",
  creditNotePrefix: "None",
  saleOrderPrefix: "None",
  purchaseOrderPrefix: "None",
  estimatePrefix: "None",
  proformaPrefix: "None",
  deliveryChallanPrefix: "None",
  paymentInPrefix: "None",
  billingType: "Full Sale",
};

const prefixFields = [
  ["Sale", "salePrefix"],
  ["Credit Note", "creditNotePrefix"],
  ["Sale Order", "saleOrderPrefix"],
  ["Purchase Order", "purchaseOrderPrefix"],
  ["Estimate", "estimatePrefix"],
  ["Proforma Invoice", "proformaPrefix"],
  ["Delivery Challan", "deliveryChallanPrefix"],
  ["Payment In", "paymentInPrefix"],
];
const prefixOptions = ["None", "Prefix 1", "Prefix 2", "Prefix 3"];

function TransactionToggle({ label, settingKey, settings, updateSetting, info = true }) {
  return (
    <SettingCheckbox
      label={label}
      checked={Boolean(settings[settingKey])}
      onChange={(event) => updateSetting(settingKey, event.target.checked)}
      info={info}
    />
  );
}

function TransactionSelect({ id, label, value, onChange, options, disabled = false }) {
  return (
    <label className="transaction-select-field" htmlFor={id}>
      <span>{label}</span>
      <select id={id} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => <option key={option}>{option}</option>)}
      </select>
      <ChevronDown size={14} aria-hidden="true" />
    </label>
  );
}

export default function TransactionSettings() {
  const { business, saveMessage, settings, updateSetting } = useBusinessSettings("transaction", transactionDefaults);
  const [expandedDetail, setExpandedDetail] = useState("");

  const toggleDetail = (detail) => {
    setExpandedDetail((current) => current === detail ? "" : detail);
  };

  return (
    <div className="transaction-settings">
      <div className="transaction-settings-grid">
        <section className="transaction-settings-column">
          <div className="transaction-settings-group">
            <SectionHeading>Transaction Header</SectionHeading>
            <TransactionToggle label="Invoice/Bill No." settingKey="invoiceNumber" settings={settings} updateSetting={updateSetting} />
            <TransactionToggle label="Add Time on Transactions" settingKey="addTime" settings={settings} updateSetting={updateSetting} />
            <TransactionToggle label="Cash Sale by default" settingKey="cashSale" settings={settings} updateSetting={updateSetting} />
            <TransactionToggle label="Billing Name of Parties" settingKey="billingName" settings={settings} updateSetting={updateSetting} />
            <TransactionToggle label="Customers P.O. Details on Transactions" settingKey="customerPo" settings={settings} updateSetting={updateSetting} />
          </div>

          <div className="transaction-settings-group">
            <SectionHeading>More Transaction Features</SectionHeading>
            <TransactionToggle label="E-way bill no" settingKey="eWayBill" settings={settings} updateSetting={updateSetting} />
            <TransactionToggle label="Quick Entry" settingKey="quickEntry" settings={settings} updateSetting={updateSetting} />
            <TransactionToggle label="Do not Show Invoice Preview" settingKey="hideInvoicePreview" settings={settings} updateSetting={updateSetting} />
            <TransactionToggle label="Repeat Invoices" settingKey="repeatInvoices" settings={settings} updateSetting={updateSetting} />
            <TransactionToggle label="Enable Passcode for transaction edit/delete" settingKey="passcodeEditDelete" settings={settings} updateSetting={updateSetting} />
            <TransactionToggle label="Discount During Payments" settingKey="discountDuringPayments" settings={settings} updateSetting={updateSetting} />
            <TransactionToggle label="Link Payments to Invoices" settingKey="linkPayments" settings={settings} updateSetting={updateSetting} />
            <TransactionToggle label="Due Dates and Payment Terms" settingKey="dueDates" settings={settings} updateSetting={updateSetting} />
            <TransactionToggle label="Show Profit while making Sale Invoice" settingKey="showProfit" settings={settings} updateSetting={updateSetting} />
            <TransactionToggle label="Terms and Conditions" settingKey="termsAndConditions" settings={settings} updateSetting={updateSetting} />
            {settings.termsAndConditions && (
              <>
                <button type="button" className="transaction-settings-link" onClick={() => toggleDetail("terms")}>
                  Set Terms and Conditions
                </button>
                {expandedDetail === "terms" && (
                  <textarea
                    className="transaction-settings-textarea"
                    aria-label="Terms and conditions"
                    value={settings.termsText}
                    onChange={(event) => updateSetting("termsText", event.target.value)}
                  />
                )}
              </>
            )}
            {[
              ["Additional Fields", "additionalFields"],
              ["Transportation Details", "transportationDetails"],
              ["Additional Charges", "additionalCharges"],
            ].map(([label, key]) => (
              <div className="transaction-settings-extra" key={key}>
                <button type="button" className="transaction-settings-link" onClick={() => toggleDetail(key)}>
                  {label} &gt;
                </button>
                {expandedDetail === key && (
                  <input
                    aria-label={label}
                    placeholder={`Enter ${label.toLowerCase()}`}
                    value={settings[key]}
                    onChange={(event) => updateSetting(key, event.target.value)}
                  />
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="transaction-settings-column">
          <div className="transaction-settings-group">
            <SectionHeading>Items Table</SectionHeading>
            <TransactionToggle label="Inclusive/Exclusive Tax on Rate (Price/Unit)" settingKey="inclusiveTaxRate" settings={settings} updateSetting={updateSetting} />
            <TransactionToggle label="Display Purchase Price of Items" settingKey="displayPurchasePrice" settings={settings} updateSetting={updateSetting} />
            <TransactionToggle label="Show last 5 Sale Price of Items" settingKey="recentSalePrices" settings={settings} updateSetting={updateSetting} />
            <TransactionToggle label="Show last 5 Purchase Price of Items" settingKey="recentPurchasePrices" settings={settings} updateSetting={updateSetting} />
            <TransactionToggle label="Free Item Quantity" settingKey="freeItemQuantity" settings={settings} updateSetting={updateSetting} />
            <div className="transaction-count-row">
              <TransactionToggle label={settings.countText || "Count"} settingKey="countEnabled" settings={settings} updateSetting={updateSetting} info={false} />
              <SettingInfo label="Count" />
              <button type="button" disabled={!settings.countEnabled} onClick={() => toggleDetail("count")}>Change Text</button>
            </div>
            {expandedDetail === "count" && settings.countEnabled && (
              <input
                className="transaction-count-input"
                aria-label="Count field label"
                value={settings.countText}
                onChange={(event) => updateSetting("countText", event.target.value)}
              />
            )}
          </div>

          <div className="transaction-settings-group">
            <SectionHeading>Transaction Prefixes</SectionHeading>
            <div className="transaction-prefix-firm">
              <label htmlFor="transaction-prefix-firm">Firm</label>
              <select id="transaction-prefix-firm" value={business?.name || "Current firm"} disabled>
                <option>{business?.name || "Current firm"}</option>
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </div>
            <fieldset className="transaction-prefixes">
              <legend>Prefixes</legend>
              <div>
                {prefixFields.map(([label, key]) => (
                  <TransactionSelect
                    key={key}
                    id={`transaction-prefix-${key}`}
                    label={label}
                    value={settings[key]}
                    onChange={(value) => updateSetting(key, value)}
                    options={prefixOptions}
                  />
                ))}
              </div>
            </fieldset>
          </div>
        </section>

        <section className="transaction-settings-column">
          <div className="transaction-settings-group">
            <SectionHeading>Taxes, Discount &amp; Totals</SectionHeading>
            <TransactionToggle label="Transaction wise Tax" settingKey="transactionTax" settings={settings} updateSetting={updateSetting} />
            <TransactionToggle label="Transaction wise Discount" settingKey="transactionDiscount" settings={settings} updateSetting={updateSetting} />
            <TransactionToggle label="Round Off Total" settingKey="roundOff" settings={settings} updateSetting={updateSetting} />
            <div className="transaction-rounding-row">
              <TransactionSelect
                id="transaction-rounding-mode"
                label=""
                value={settings.roundMode}
                onChange={(value) => updateSetting("roundMode", value)}
                options={["Nearest", "Round Up", "Round Down"]}
                disabled={!settings.roundOff}
              />
              <span>To</span>
              <select
                aria-label="Round total to"
                value={settings.roundTo}
                disabled={!settings.roundOff}
                onChange={(event) => updateSetting("roundTo", event.target.value)}
              >
                {["1", "5", "10", "50", "100"].map((value) => <option key={value}>{value}</option>)}
              </select>
            </div>
          </div>

          <div className="transaction-settings-group transaction-billing-type">
            <SectionHeading>Billing Type</SectionHeading>
            {["Lite Sale", "Full Sale"].map((type) => (
              <label key={type}>
                <input
                  type="radio"
                  name="transaction-billing-type"
                  checked={settings.billingType === type}
                  onChange={() => updateSetting("billingType", type)}
                />
                <span>{type}</span>
              </label>
            ))}
          </div>
        </section>
      </div>
      <p className="business-settings-save-status" role="status">{saveMessage}</p>
    </div>
  );
}
