import { Info } from "lucide-react";

const settingDescriptions = {
  "Invoice/Bill No.": "Show the invoice number field on transactions.",
  "Add Time on Transactions": "Include the transaction time on invoices.",
  "Cash Sale by default": "Select cash as the default party for new sales.",
  "Billing Name of Parties": "Use a party's billing name on the invoice.",
  "Customers P.O. Details on Transactions": "Record customer purchase-order details.",
  "Inclusive/Exclusive Tax on Rate (Price/Unit)": "Choose whether item rates include tax.",
  "Display Purchase Price of Items": "Show item purchase prices while creating a transaction.",
  "Show last 5 Sale Price of Items": "Show recent sale rates when selecting an item.",
  "Show last 5 Purchase Price of Items": "Show recent purchase rates when selecting an item.",
  "Free Item Quantity": "Allow free quantities on transaction items.",
  "Transaction wise Tax": "Apply tax to the entire transaction.",
  "Transaction wise Discount": "Apply a discount to the entire transaction.",
  "Round Off Total": "Round the final transaction total.",
  "E-way bill no": "Add an e-way bill number to transactions.",
  "Quick Entry": "Use a compact transaction-entry workflow.",
  "Do not Show Invoice Preview": "Skip the invoice preview after saving a transaction.",
  "Repeat Invoices": "Create recurring invoices.",
  "Enable Passcode for transaction edit/delete": "Require a passcode before editing or deleting transactions.",
  "Discount During Payments": "Allow discounts while recording payments.",
  "Link Payments to Invoices": "Associate payments with their invoices.",
  "Due Dates and Payment Terms": "Set due dates and payment terms for invoices.",
  "Show Profit while making Sale Invoice": "Show estimated profit while creating a sale.",
  "Terms and Conditions": "Include terms and conditions on transactions.",
};

export function SettingInfo({ label }) {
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

export function SettingCheckbox({ label, checked, onChange, info = true }) {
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

export function SectionHeading({ children, info = false }) {
  return (
    <div className="settings-section-heading">
      <h2>
        {children}
        {info && <SettingInfo label={`${children}`} />}
      </h2>
    </div>
  );
}
