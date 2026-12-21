import { useState } from "react";
import { useSelector } from "react-redux";
import { Check, ChevronDown, ChevronRight, Paperclip, Plus, RotateCw, X } from "lucide-react";
import { SectionHeading, SettingCheckbox, SettingInfo } from "./SettingsControls";
import useBusinessSettings from "./useBusinessSettings";

const transactionTypes = [
  "Sales", "Purchase", "Sales Return", "Purchase Return", "Payment In", "Payment Out",
  "Sale Order", "Purchase Order", "Estimate", "Proforma Invoice", "Delivery Challan", "Cancelled Invoice",
];
const transactionMessageDefaults = {
  sendVia: "Vyapar",
  sendToParty: true,
  sendCopyToSelf: false,
  transactionUpdateMessage: false,
  autoShare: false,
  partyBalance: false,
  webInvoiceLink: true,
  paymentLink: false,
  enabledTypes: Object.fromEntries(transactionTypes.map((type) => [type, !["Purchase Order", "Estimate", "Proforma Invoice", "Delivery Challan"].includes(type)])),
  selectedType: "Sales",
  templates: {},
  footer: "",
};

const defaultMessage = "Thanks for your purchase with us!!\nPurchase Details:";
const defaultDetails = "Invoice Amount: 792\nReceived: 300\nBalance: 492\nTotal Balance: 800";

function FirmSettingsStatus({ children }) {
  return <p className="settings-save-status" role="status">{children}</p>;
}

function MessageCheckbox({ label, settingKey, settings, updateSetting }) {
  return (
    <SettingCheckbox
      label={label}
      checked={Boolean(settings[settingKey])}
      onChange={(event) => updateSetting(settingKey, event.target.checked)}
    />
  );
}

export function TransactionMessageSettings() {
  const { saveMessage, settings, updateSetting } = useBusinessSettings("transactionMessage", transactionMessageDefaults);
  const template = settings.templates?.[settings.selectedType] || { heading: defaultMessage, details: defaultDetails };
  const updateTemplate = (key, value) => updateSetting("templates", {
    ...(settings.templates || {}),
    [settings.selectedType]: { ...template, [key]: value },
  });

  return (
    <div className="transaction-message-screen">
      <section className="transaction-message-edit">
        <SectionHeading>Transaction Message</SectionHeading>
        <div className="transaction-message-panel">
          <h3>Select Message Type:</h3>
          <div className="transaction-message-provider">
            <button type="button" className={settings.sendVia === "Vyapar" ? "selected" : ""} onClick={() => updateSetting("sendVia", "Vyapar")}>
              <span className="vyapar-mark">▼</span> Send via Vyapar {settings.sendVia === "Vyapar" && <Check size={14} />}
            </button>
            <button type="button" className={settings.sendVia === "WhatsApp" ? "selected" : ""} onClick={() => updateSetting("sendVia", "WhatsApp")}>
              <span className="whatsapp-mark">◉</span> Send via Personal WhatsApp
              <span className="transaction-message-login">Login</span>
            </button>
          </div>
          <h3>Message Recipient Settings:</h3>
          <div className="transaction-message-checkbox-grid">
            <MessageCheckbox label="Send Message to Party" settingKey="sendToParty" settings={settings} updateSetting={updateSetting} />
            <MessageCheckbox label="Send Transaction Update Message" settingKey="transactionUpdateMessage" settings={settings} updateSetting={updateSetting} />
            <MessageCheckbox label="Send Message Copy to Self" settingKey="sendCopyToSelf" settings={settings} updateSetting={updateSetting} />
            <MessageCheckbox label="Auto Share Invoices on Vyapar Network" settingKey="autoShare" settings={settings} updateSetting={updateSetting} />
          </div>
          <button type="button" className="transaction-message-credits">⭐ &nbsp;300 CREDITS <ChevronRight size={14} /></button>
          <p className="transaction-message-sync">Last synced: now <RotateCw size={13} /></p>
        </div>
        <div className="transaction-message-panel transaction-message-options">
          <h3>Message Content:</h3>
          <div className="transaction-message-checkbox-grid">
            <MessageCheckbox label="Party Current Balance in Message" settingKey="partyBalance" settings={settings} updateSetting={updateSetting} />
            <MessageCheckbox label="Web invoice link in Message" settingKey="webInvoiceLink" settings={settings} updateSetting={updateSetting} />
            <MessageCheckbox label="Send payment link in Message" settingKey="paymentLink" settings={settings} updateSetting={updateSetting} />
          </div>
          <h3>Send Automatic Message for:</h3>
          <div className="transaction-message-type-list">
            {transactionTypes.map((type) => (
              <label key={type}>
                <input
                  type="checkbox"
                  checked={Boolean(settings.enabledTypes?.[type])}
                  onChange={(event) => updateSetting("enabledTypes", {
                    ...(settings.enabledTypes || {}),
                    [type]: event.target.checked,
                  })}
                />
                <span>{type}</span>
              </label>
            ))}
          </div>
        </div>
      </section>
      <section className="transaction-message-preview">
        <label htmlFor="message-transaction-type">Transaction Type:</label>
        <div className="transaction-message-type-select">
          <select
            id="message-transaction-type"
            value={settings.selectedType}
            onChange={(event) => updateSetting("selectedType", event.target.value)}
          >
            {transactionTypes.map((type) => <option key={type}>{type}</option>)}
          </select>
          <ChevronDown size={14} />
        </div>
        <h3>Edit Message</h3>
        <div className="message-editor-card">
          <textarea aria-label="Message heading" value={template.heading} onChange={(event) => updateTemplate("heading", event.target.value)} />
          <textarea aria-label="Transaction details message" value={template.details} onChange={(event) => updateTemplate("details", event.target.value)} />
          <input aria-label="Message footer" placeholder="Footer" value={settings.footer} onChange={(event) => updateSetting("footer", event.target.value)} />
        </div>
        <h3>Message Preview</h3>
        <div className="message-preview-bubble">
          <strong><Paperclip size={14} /> Transaction Image Attached</strong>
          <p>{template.heading}{settings.partyBalance ? "\nParty Current Balance: 800" : ""}{"\n"}{template.details}{settings.webInvoiceLink ? "\nWeb invoice link" : ""}{settings.paymentLink ? "\nPayment link" : ""}{settings.footer ? `\n${settings.footer}` : ""}</p>
        </div>
        <FirmSettingsStatus>{saveMessage}</FirmSettingsStatus>
      </section>
    </div>
  );
}

const partyDefaults = {
  grouping: false,
  shippingAddress: false,
  partyStatus: false,
  paymentReminder: true,
  reminderDays: "1",
  reminderMessage: "",
  loyaltyPoint: false,
  additionalFields: Array.from({ length: 4 }, (_, index) => ({
    enabled: false,
    name: "",
    type: index === 3 ? "Date" : "Text",
    showInPrint: false,
  })),
};

export function PartySettings() {
  const { saveMessage, settings, updateSetting, updateSettings } = useBusinessSettings("party", partyDefaults);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [draftReminder, setDraftReminder] = useState("");
  const additionalFields = Array.isArray(settings.additionalFields) ? settings.additionalFields : partyDefaults.additionalFields;
  const updateField = (index, changes) => {
    updateSetting("additionalFields", additionalFields.map((field, current) =>
      current === index ? { ...field, ...changes } : field));
  };

  return (
    <div className="party-settings-layout">
      <section>
        <SectionHeading>Party Settings</SectionHeading>
        <MessageCheckbox label="Party Grouping" settingKey="grouping" settings={settings} updateSetting={updateSetting} />
        <MessageCheckbox label="Shipping Address" settingKey="shippingAddress" settings={settings} updateSetting={updateSetting} />
        <MessageCheckbox label="Manage Party Status" settingKey="partyStatus" settings={settings} updateSetting={updateSetting} />
        <MessageCheckbox label="Enable Payment Reminder" settingKey="paymentReminder" settings={settings} updateSetting={updateSetting} />
        {settings.paymentReminder && (
          <>
            <label className="party-reminder-days" htmlFor="party-reminder-days">
              Remind me for payment due in
              <input id="party-reminder-days" type="number" min="0" max="365" value={settings.reminderDays} onChange={(event) => updateSetting("reminderDays", event.target.value)} />
              (days)
              <SettingInfo label="Payment reminder days" />
            </label>
            <button type="button" className="party-settings-link" onClick={() => {
              setDraftReminder(settings.reminderMessage || "");
              setReminderOpen(true);
            }}>Reminder Message &gt;</button>
          </>
        )}
      </section>
      <section>
        <SectionHeading info>Additional fields</SectionHeading>
        <div className="party-additional-fields">
          {additionalFields.map((field, index) => (
            <div className="party-additional-field" key={index}>
              <input
                type="checkbox"
                aria-label={`Enable additional field ${index + 1}`}
                checked={field.enabled}
                onChange={(event) => updateField(index, { enabled: event.target.checked })}
              />
              <input
                aria-label={`Additional field ${index + 1} name`}
                placeholder={`Additional Field ${index + 1}`}
                value={field.name}
                onChange={(event) => updateField(index, { name: event.target.value })}
              />
              {field.type === "Date" && (
                <select aria-label={`Additional field ${index + 1} date format`} value={field.dateFormat || "dd/mm/yy"} onChange={(event) => updateField(index, { dateFormat: event.target.value })}>
                  <option>dd/mm/yy</option>
                  <option>mm/yy</option>
                  <option>dd/mm/yyyy</option>
                </select>
              )}
              <label className="party-show-print">
                <input type="checkbox" checked={field.showInPrint} onChange={(event) => updateField(index, { showInPrint: event.target.checked })} />
                <span>Show In Print</span>
              </label>
            </div>
          ))}
        </div>
      </section>
      <section>
        <SectionHeading>Enable Loyalty Point</SectionHeading>
        <MessageCheckbox label="Enable Loyalty Point" settingKey="loyaltyPoint" settings={settings} updateSetting={updateSetting} />
      </section>
      <FirmSettingsStatus>{saveMessage}</FirmSettingsStatus>
      {reminderOpen && (
        <div className="settings-dialog-overlay" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setReminderOpen(false);
        }}>
          <form className="settings-dialog-card" onSubmit={(event) => {
            event.preventDefault();
            updateSettings({ reminderMessage: draftReminder });
            setReminderOpen(false);
          }}>
            <header><h2>Add/Edit Reminder Message</h2><button type="button" aria-label="Close reminder editor" onClick={() => setReminderOpen(false)}><X size={20} /></button></header>
            <p>Dear, [Party Name]<br />Your payment of [Amount] is pending with [Business Name]</p>
            <textarea aria-label="Additional reminder message" placeholder="Type additional message" value={draftReminder} onChange={(event) => setDraftReminder(event.target.value)} />
            <p>If you have already made the payment, kindly ignore this message.</p>
            <footer>
              <button type="button" onClick={() => setReminderOpen(false)}>Cancel</button>
              <button type="button" onClick={() => setDraftReminder("")}>Reset Default</button>
              <button type="submit">Save</button>
            </footer>
          </form>
        </div>
      )}
    </div>
  );
}

export function ServiceRemindersSettings() {
  const serviceDefaults = { enabled: false, reminderBeforeDays: "1", reminderAfterDays: "0" };
  const { saveMessage, settings, updateSetting } = useBusinessSettings("serviceReminders", serviceDefaults);

  return (
    <div className="service-reminders-settings">
      <div className="service-reminders-banner">
        <div>
          <h2>How does Service Reminders feature work in Vyapar?</h2>
          <p>Watch the video and see how you can grow your business using Service Reminders.</p>
        </div>
        <button type="button">▷ &nbsp; Play Video</button>
      </div>
      {!settings.enabled ? (
        <div className="service-reminders-empty">
          <div className="service-reminders-illustration" aria-hidden="true">
            <span>🔔</span><span>🛠️</span><span>📋</span><strong>V</strong>
          </div>
          <h2>Service Reminders <span>New</span></h2>
          <p>⏰ Remind your parties &nbsp; | &nbsp; 👥 Don’t lose customers &nbsp; | &nbsp; 📈 Grow your Business</p>
          <button type="button" onClick={() => updateSetting("enabled", true)}>♧ &nbsp; Enable Service Reminders</button>
        </div>
      ) : (
        <div className="service-reminders-enabled">
          <SectionHeading>Service Reminders</SectionHeading>
          <p>Configure when customers should receive service reminders.</p>
          <label>Remind before service due (days)
            <input type="number" min="0" max="365" value={settings.reminderBeforeDays} onChange={(event) => updateSetting("reminderBeforeDays", event.target.value)} />
          </label>
          <label>Remind after service due (days)
            <input type="number" min="0" max="365" value={settings.reminderAfterDays} onChange={(event) => updateSetting("reminderAfterDays", event.target.value)} />
          </label>
          <button type="button" onClick={() => updateSetting("enabled", false)}>Disable Service Reminders</button>
        </div>
      )}
      <FirmSettingsStatus>{saveMessage}</FirmSettingsStatus>
    </div>
  );
}

const accountingDefaults = { enabled: false, showGstr1Errors: true };

export function AccountingSettings() {
  const { saveMessage, settings, updateSetting } = useBusinessSettings("accounting", accountingDefaults);
  return (
    <section className="settings-group accounting-settings">
      <SectionHeading>Accounting</SectionHeading>
      <MessageCheckbox label="Enable Accounting module" settingKey="enabled" settings={settings} updateSetting={updateSetting} />
      <MessageCheckbox label="Show GSTR-1 Errors" settingKey="showGstr1Errors" settings={settings} updateSetting={updateSetting} />
      <FirmSettingsStatus>{saveMessage}</FirmSettingsStatus>
    </section>
  );
}

const currencyDefaults = { baseCurrency: "", liveExchangeRate: false, currencies: [] };
const currencyOptions = [
  { name: "Indian Rupee", code: "INR", symbol: "₹" },
  { name: "US Dollar", code: "USD", symbol: "$" },
  { name: "Euro", code: "EUR", symbol: "€" },
  { name: "British Pound", code: "GBP", symbol: "£" },
  { name: "United Arab Emirates Dirham", code: "AED", symbol: "د.إ" },
  { name: "Canadian Dollar", code: "CAD", symbol: "C$" },
  { name: "Australian Dollar", code: "AUD", symbol: "A$" },
  { name: "Japanese Yen", code: "JPY", symbol: "¥" },
  { name: "Singapore Dollar", code: "SGD", symbol: "S$" },
];

export function MultiCurrencySettings() {
  const { saveMessage, settings, updateSetting } = useBusinessSettings("multiCurrency", currencyDefaults);
  const [modal, setModal] = useState("");
  const [currencyCode, setCurrencyCode] = useState("");
  const [exchangeRate, setExchangeRate] = useState("1");
  const currencies = Array.isArray(settings.currencies) ? settings.currencies : [];
  const businesses = useSelector((state) => state.businesses);
  const baseCurrency = currencyOptions.find((entry) => entry.code === settings.baseCurrency);

  const saveCurrency = (event) => {
    event.preventDefault();
    const option = currencyOptions.find((entry) => entry.code === currencyCode);
    if (!option) return;
    const existing = currencies.find((entry) => entry.code === option.code);
    const currency = {
      ...option,
      rate: Number(exchangeRate),
      setOnDate: new Date().toISOString().slice(0, 10),
    };
    updateSetting("currencies", existing
      ? currencies.map((entry) => entry.code === option.code ? currency : entry)
      : [...currencies, currency]);
    setModal("");
  };

  return (
    <div className="multi-currency-settings">
      <header className="multi-currency-title"><h2>Multi-Currency</h2></header>
      <p className="multi-currency-banner">✨ Vyapar now supports <strong>Multi-Currency</strong>, so you can manage all your bills &amp; transactions in any currency you need!</p>
      {baseCurrency && (
        <div className="multi-currency-actions">
          <label className="multi-currency-live-toggle">
            <input type="checkbox" checked={settings.liveExchangeRate} onChange={(event) => updateSetting("liveExchangeRate", event.target.checked)} />
            <span>Get Live Exchange Rate</span><SettingInfo label="Live exchange rate preference" />
          </label>
          <button type="button" disabled={!settings.baseCurrency} onClick={() => { setCurrencyCode(""); setExchangeRate("1"); setModal("currency"); }}>
            <Plus size={15} /> Add New Currency
          </button>
        </div>
      )}
      <div className="multi-currency-table">
        <div className="multi-currency-table-header">
          <span>Name</span><span>Symbol</span><span>Exchange Rate</span><span>Set on Date</span><span>Actions</span>
        </div>
        {currencies.map((currency) => (
          <div className="multi-currency-table-row" key={currency.code}>
            <span>{currency.name}</span><span>{currency.symbol}</span><span>{currency.rate}</span><span>{currency.setOnDate}</span>
            <span>
              <button type="button" aria-label={`Edit ${currency.name}`} onClick={() => {
                setCurrencyCode(currency.code);
                setExchangeRate(String(currency.rate));
                setModal("currency");
              }}>✎</button>
              <button type="button" aria-label={`Remove ${currency.name}`} onClick={() => updateSetting("currencies", currencies.filter((entry) => entry.code !== currency.code))}>×</button>
            </span>
          </div>
        ))}
        {!baseCurrency && currencies.length === 0 && (
          <div className="multi-currency-empty">
            <span className="multi-currency-plane" aria-hidden="true">➤</span>
            <strong>No Currencies to show</strong>
            <p>Add your Base currency to start adding more currencies.</p>
            <button type="button" onClick={() => setModal("base")}>＋ Add Base Currency</button>
          </div>
        )}
      </div>
      <FirmSettingsStatus>{saveMessage}</FirmSettingsStatus>
      {modal && (
        <div className="settings-dialog-overlay" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setModal("");
        }}>
          {modal === "base" ? (
            <form className="settings-dialog-card multi-currency-dialog" onSubmit={(event) => {
              event.preventDefault();
              if (!currencyCode) return;
              updateSetting("baseCurrency", currencyCode);
              setModal("");
            }}>
              <header><h2>Add Base Currency</h2><button type="button" aria-label="Close dialog" onClick={() => setModal("")}><X size={20} /></button></header>
              <label htmlFor="base-currency-select">Base currency</label>
              <select id="base-currency-select" value={currencyCode} onChange={(event) => setCurrencyCode(event.target.value)}>
                <option value="">Select currency</option>
                {currencyOptions.map((option) => <option key={option.code} value={option.code}>{option.name} ({option.code})</option>)}
              </select>
              <footer><button type="button" onClick={() => setModal("")}>Cancel</button><button type="submit" disabled={!currencyCode}>Save</button></footer>
            </form>
          ) : (
            <form className="settings-dialog-card multi-currency-dialog" onSubmit={saveCurrency}>
              <header><h2>{currencies.some((entry) => entry.code === currencyCode) ? "Edit Currency" : "Add New Currency"}</h2><button type="button" aria-label="Close dialog" onClick={() => setModal("")}><X size={20} /></button></header>
              <label htmlFor="currency-select">Currency</label>
              <select id="currency-select" value={currencyCode} onChange={(event) => setCurrencyCode(event.target.value)}>
                <option value="">Select currency</option>
                {currencyOptions.filter((option) => option.code !== settings.baseCurrency).map((option) => <option key={option.code} value={option.code}>{option.name} ({option.code})</option>)}
              </select>
              <label htmlFor="currency-rate">Exchange rate ({baseCurrency?.code || businesses[0]?.currency || "base"} per 1)</label>
              <input id="currency-rate" type="number" min="0.000001" step="any" value={exchangeRate} onChange={(event) => setExchangeRate(event.target.value)} />
              <footer><button type="button" onClick={() => setModal("")}>Cancel</button><button type="submit" disabled={!currencyCode || Number(exchangeRate) <= 0}>Save</button></footer>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
