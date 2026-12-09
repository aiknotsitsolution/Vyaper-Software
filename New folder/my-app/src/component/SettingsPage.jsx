import { useState } from "react";
import { Info, Pencil, Search, X } from "lucide-react";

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

function SettingCheckbox({ label, checked, onChange, info = false }) {
  return (
    <label className="settings-checkbox-row">
      <input type="checkbox" checked={checked} onChange={onChange} />
      <span>{label}</span>
      {info && <Info size={13} className="settings-info-icon" />}
    </label>
  );
}

function SectionHeading({ children }) {
  return (
    <div className="settings-section-heading">
      <h2>{children}</h2>
    </div>
  );
}

function GeneralSettings({ preferences, togglePreference }) {
  const [currency, setCurrency] = useState("₹");
  const [decimalPlaces, setDecimalPlaces] = useState("2");
  const [backupDays, setBackupDays] = useState("2");
  const [zoom, setZoom] = useState("100");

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
          <Info size={13} className="settings-info-icon" />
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
          <Info size={13} className="settings-info-icon" />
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

      <section className="settings-group">
        <SectionHeading>Multi Firm</SectionHeading>
        <SettingCheckbox
          label="Multi Firm"
          checked={preferences.multiFirm}
          onChange={() => togglePreference("multiFirm")}
        />
        <div className="firm-card">
          <span className="firm-radio" />
          <span className="firm-name">Aditya Software</span>
          <span className="firm-default">DEFAULT</span>
          <button type="button" aria-label="Edit firm"><Pencil size={14} /></button>
        </div>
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
          <Info size={13} className="settings-info-icon" />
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
          <Info size={13} className="settings-info-icon" />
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

export default function SettingsPage({ onClose }) {
  const [activeCategory, setActiveCategory] = useState("General");
  const [searchOpen, setSearchOpen] = useState(false);
  const [categoryQuery, setCategoryQuery] = useState("");
  const [preferences, setPreferences] = useState({
    passcode: false,
    gstin: true,
    negativeStock: false,
    blockItems: false,
    blockParties: false,
    multiFirm: false,
    autoBackup: true,
    auditTrail: true,
    estimate: true,
    proforma: true,
    orders: true,
    otherIncome: false,
    fixedAssets: false,
    deliveryChallan: true,
    godown: false,
  });

  const togglePreference = (key) => {
    setPreferences((previous) => ({ ...previous, [key]: !previous[key] }));
  };
  const visibleCategories = settingCategories.filter((category) =>
    category.toLowerCase().includes(categoryQuery.toLowerCase()),
  );

  return (
    <main className="settings-screen">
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
        <button className="settings-close" type="button" aria-label="Close settings" onClick={onClose}>
          <X size={20} />
        </button>
        {activeCategory === "General" ? (
          <GeneralSettings preferences={preferences} togglePreference={togglePreference} />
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
    </main>
  );
}
