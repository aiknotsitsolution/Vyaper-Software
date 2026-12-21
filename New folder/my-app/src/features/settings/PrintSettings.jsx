import { useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { resizeImageForUpload } from "@/shared/utils/imageUpload";
import { SectionHeading, SettingCheckbox, SettingInfo } from "./SettingsControls";
import useBusinessSettings from "./useBusinessSettings";

const printDefaults = {
  layout: "Tally Theme",
  accentColor: "#3778e5",
  alternateLanguage: "None",
  regularDefault: true,
  repeatHeader: true,
  companyNameEnabled: true,
  companyName: "",
  companyLogoEnabled: true,
  companyLogo: "",
  addressEnabled: true,
  address: "",
  emailEnabled: true,
  email: "",
  phoneEnabled: true,
  phone: "",
  saleGstinEnabled: true,
  purchaseGstinEnabled: true,
  paperSize: "A4",
  orientation: "Portrait",
  companyNameSize: "Large",
  invoiceTextSize: "Medium",
  originalDuplicate: false,
  extraTopSpace: 0,
  expandItemTable: false,
  minimumRows: 0,
  itemHsn: true,
  itemQuantity: true,
  itemPrice: true,
  itemAmount: true,
  totalItemQuantity: true,
  amountWithDecimal: true,
  receivedAmount: true,
  balanceAmount: true,
  currentPartyBalance: false,
  taxDetails: true,
  youSaved: true,
  groupAmounts: true,
  amountLanguage: "Indian",
  printDescription: true,
  printTerms: true,
  printReceivedBy: true,
  printDeliveredBy: true,
  signatureEnabled: true,
  signatureText: "Authorized Signatory",
  paymentMode: false,
  acknowledgement: false,
  pageNumbers: false,
  transactionTitle: "Tax Invoice",
  thermalPaperWidth: "80 mm",
  thermalFontSize: "Normal",
};

const layouts = ["Tally Theme", "Landscape Theme 1", "Landscape Theme 2", "GST Theme 1"];
const colors = [
  "#3778e5", "#0f8ab2", "#a9a9a9", "#737373", "#97985c", "#4b81e8", "#13b4d7", "#07862c",
  "#88bf2a", "#63311a", "#94158d", "#a32b64", "#a83e17", "#b25312", "#aa3fd1", "#d0007f",
  "#e0ae62", "#d79948", "#ed85bd", "#ff8c18", "#cf0010", "#f34219", "#562b1d", "#ffffff",
];

function PrintSelect({ label, value, options, onChange, id }) {
  return (
    <label className="print-select-field" htmlFor={id}>
      <span>{label}</span>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => <option key={option}>{option}</option>)}
      </select>
      <SettingInfo label={label} />
    </label>
  );
}

function PrintInvoicePreview({ business, settings, thermal }) {
  const accent = settings.accentColor;
  const title = settings.transactionTitle || "Tax Invoice";
  const companyName = settings.companyName || business?.name || "Your business";
  const phone = settings.phone || business?.phone || "";
  const address = settings.address || [
    business?.address?.line1,
    business?.address?.city,
    business?.address?.state,
  ].filter(Boolean).join(", ");
  const logo = settings.companyLogo || business?.logoUrl;
  const layoutClass = settings.layout.toLowerCase().replaceAll(" ", "-");
  const paperClass = `print-paper-${settings.paperSize.toLowerCase()}`;
  const orientationClass = settings.orientation.toLowerCase();
  const companyNameSize = { Small: 14, Medium: 17, Large: 20 }[settings.companyNameSize];
  const invoiceTextSize = { Small: 8, Medium: 9, Large: 11 }[settings.invoiceTextSize];
  const firstItemPrice = settings.amountWithDecimal ? "₹ 10.00" : "₹ 10";
  const secondItemAmount = settings.amountWithDecimal ? "₹ 35.40" : "₹ 35";
  const totalItemAmount = settings.amountWithDecimal ? "₹ 45.40" : "₹ 45";
  const columns = [
    settings.itemHsn && ["HSN/SAC", "1234"],
    settings.itemQuantity && ["Quantity", "1"],
    settings.itemPrice && ["Price/Unit", firstItemPrice],
    settings.itemAmount && ["Amount", firstItemPrice],
  ].filter(Boolean);

  return (
    <div className={`print-preview-frame${thermal ? " thermal" : ""}`}>
      <article
        className={`print-invoice-preview print-layout-${layoutClass} ${paperClass} print-orientation-${orientationClass}`}
        style={{
          "--print-accent": accent,
          "--company-name-size": `${companyNameSize}px`,
          "--invoice-text-size": `${invoiceTextSize}px`,
          paddingTop: `${Math.min(Number(settings.extraTopSpace) || 0, 100)}px`,
        }}
      >
        <h2>{title}</h2>
        {settings.originalDuplicate && <div className="print-preview-copy-label">Original / Duplicate</div>}
        <header className="print-preview-company">
          {settings.companyLogoEnabled && (
            <div className="print-preview-logo">
              {logo ? <img src={logo} alt="" /> : <ImagePlus size={24} aria-hidden="true" />}
            </div>
          )}
          <div>
            {settings.companyNameEnabled && <strong>{companyName}</strong>}
            {settings.phoneEnabled && phone && <small>Phone: {phone}</small>}
            {settings.addressEnabled && address && <small>{address}</small>}
            {settings.emailEnabled && (settings.email || business?.email) && (
              <small>{settings.email || business.email}</small>
            )}
          </div>
        </header>
        <div className="print-preview-details">
          <div><strong>Bill To:</strong><span>Classic Enterprises</span><span>Shop No. 8, Bengaluru</span></div>
          <div><strong>Invoice Details:</strong><span>Invoice No.: 101</span><span>Date: 21-12-2026</span></div>
        </div>
        <div className="print-preview-ship"><strong>Ship To:</strong><span>Mehta Textiles, Bengaluru</span></div>
        <table className="print-preview-items">
          <thead><tr><th>#</th><th>Item name</th>{columns.map(([label]) => <th key={label}>{label}</th>)}</tr></thead>
          <tbody>
            <tr><td>1</td><td>ITEM 1</td>{columns.map(([label, value]) => <td key={label}>{value}</td>)}</tr>
            <tr><td>2</td><td>ITEM 2</td>{columns.map(([label, value]) => <td key={label}>{label === "Amount" ? secondItemAmount : value}</td>)}</tr>
            <tr className="print-preview-total"><td colSpan="2">Total</td>{columns.map(([label]) => <td key={label}>{label === "Amount" ? totalItemAmount : ""}</td>)}</tr>
          </tbody>
        </table>
        <div className="print-preview-summary">
          {settings.taxDetails && (
            <div className="print-preview-tax">
              <strong>Tax Summary</strong>
              <span>HSN/SAC&nbsp;&nbsp;&nbsp; Taxable&nbsp;&nbsp;&nbsp; Rate&nbsp;&nbsp;&nbsp; Amount</span>
              <span>1234&nbsp;&nbsp;&nbsp; ₹ 10.00&nbsp;&nbsp;&nbsp; 5%&nbsp;&nbsp;&nbsp; ₹ 0.50</span>
            </div>
          )}
          <div className="print-preview-totals">
            <span>Sub Total <b>₹ 40.00</b></span>
            <span>Tax <b>₹ 5.40</b></span>
            {settings.youSaved && <span>You Saved <b>₹ 1.10</b></span>}
            <strong>Total <b>₹ 45.40</b></strong>
            {settings.receivedAmount && <span>Received <b>₹ 12.00</b></span>}
            {settings.balanceAmount && <span>Balance <b>₹ 33.40</b></span>}
          </div>
        </div>
        <footer className="print-preview-footer">
          {settings.printDescription && <div><strong>Description:</strong><span>Sample invoice description</span></div>}
          {settings.printTerms && <div><strong>Terms and Conditions:</strong><span>Thanks for doing business with us!</span></div>}
        </footer>
        {settings.signatureEnabled && (
          <div className="print-preview-signature">{settings.signatureText || "Authorized Signatory"}</div>
        )}
      </article>
    </div>
  );
}

function PrintToggle({ label, settingKey, settings, updateSetting }) {
  return (
    <SettingCheckbox
      label={label}
      checked={Boolean(settings[settingKey])}
      onChange={(event) => updateSetting(settingKey, event.target.checked)}
    />
  );
}

export default function PrintSettings() {
  const { business, saveMessage, settings, updateSetting } = useBusinessSettings("print", printDefaults);
  const [printerType, setPrinterType] = useState("Regular Printer");
  const [activePanel, setActivePanel] = useState("Change Layout");
  const [showTransactionNames, setShowTransactionNames] = useState(false);
  const [showItemCustomization, setShowItemCustomization] = useState(false);
  const [notice, setNotice] = useState("");
  const logoInput = useRef(null);
  const thermal = printerType === "Thermal Printer";

  const chooseLogo = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setNotice("");
    try {
      const logo = await resizeImageForUpload(file, { maxWidth: 480, maxHeight: 240 });
      updateSetting("companyLogo", logo);
    } catch (error) {
      setNotice(error.message || "The selected logo could not be processed.");
    }
  };

  return (
    <div className="print-settings">
      <div className="print-settings-workspace">
        <section className="print-settings-controls">
          <div className="print-printer-tabs" role="tablist" aria-label="Printer type">
            {["Regular Printer", "Thermal Printer"].map((printer) => (
              <button
                type="button"
                role="tab"
                aria-selected={printerType === printer}
                className={printerType === printer ? "active" : ""}
                key={printer}
                onClick={() => setPrinterType(printer)}
              >
                {printer}
              </button>
            ))}
          </div>

          {thermal ? (
            <>
              <div className="print-subtabs">
                <span>THERMAL PRINTER SETTINGS</span>
              </div>
              <div className="print-options-section">
                <SectionHeading>Thermal Printer</SectionHeading>
                <PrintSelect
                  id="thermal-paper-width"
                  label="Paper Width"
                  value={settings.thermalPaperWidth}
                  options={["58 mm", "80 mm"]}
                  onChange={(value) => updateSetting("thermalPaperWidth", value)}
                />
                <PrintSelect
                  id="thermal-font-size"
                  label="Invoice Text Size"
                  value={settings.thermalFontSize}
                  options={["Small", "Normal", "Large"]}
                  onChange={(value) => updateSetting("thermalFontSize", value)}
                />
                <PrintToggle label="Make Thermal Printer Default" settingKey="thermalDefault" settings={settings} updateSetting={updateSetting} />
                <PrintToggle label="Print Company Name" settingKey="companyNameEnabled" settings={settings} updateSetting={updateSetting} />
                <PrintToggle label="Print Item Description" settingKey="printDescription" settings={settings} updateSetting={updateSetting} />
                <PrintToggle label="Print Terms and Conditions" settingKey="printTerms" settings={settings} updateSetting={updateSetting} />
                <PrintToggle label="Print Page Numbers" settingKey="pageNumbers" settings={settings} updateSetting={updateSetting} />
              </div>
            </>
          ) : (
            <>
              <div className="print-subtabs" role="tablist" aria-label="Regular printer settings">
                {["Change Layout", "Change Colors"].map((panel) => (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activePanel === panel}
                    className={activePanel === panel ? "active" : ""}
                    key={panel}
                    onClick={() => setActivePanel(panel)}
                  >
                    {panel}
                  </button>
                ))}
              </div>

              {activePanel === "Change Layout" ? (
                <div className="print-options-section">
                  <div className="print-layout-picker">
                    {layouts.map((layout) => (
                      <button
                        type="button"
                        key={layout}
                        className={settings.layout === layout ? "selected" : ""}
                        aria-pressed={settings.layout === layout}
                        onClick={() => updateSetting("layout", layout)}
                      >
                        <span className="print-layout-thumbnail"><i /><i /><i /><i /><b /></span>
                        <span>{layout}</span>
                      </button>
                    ))}
                  </div>
                  <PrintSelect
                    id="alternate-invoice-language"
                    label="Alternate Invoice Language"
                    value={settings.alternateLanguage}
                    options={["None", "Hindi", "Kannada", "Tamil", "Telugu", "Marathi", "Gujarati"]}
                    onChange={(value) => updateSetting("alternateLanguage", value)}
                  />

                  <div className="print-settings-section">
                    <SectionHeading>Print Company Info / Header</SectionHeading>
                    <PrintToggle label="Make Regular Printer Default" settingKey="regularDefault" settings={settings} updateSetting={updateSetting} />
                    <PrintToggle label="Print repeat header in all pages" settingKey="repeatHeader" settings={settings} updateSetting={updateSetting} />
                    <div className="print-input-toggle-row">
                      <PrintToggle label="Company Name" settingKey="companyNameEnabled" settings={settings} updateSetting={updateSetting} />
                      <input
                        aria-label="Printed company name"
                        value={settings.companyName || business?.name || ""}
                        onChange={(event) => updateSetting("companyName", event.target.value)}
                      />
                      <SettingInfo label="Company Name" />
                    </div>
                    <div className="print-input-toggle-row print-logo-row">
                      <PrintToggle label="Company Logo" settingKey="companyLogoEnabled" settings={settings} updateSetting={updateSetting} />
                      <button type="button" className="print-change-button" onClick={() => logoInput.current?.click()}>Change</button>
                      <input ref={logoInput} type="file" accept="image/png,image/jpeg,image/webp" onChange={chooseLogo} hidden />
                      <SettingInfo label="Company Logo" />
                    </div>
                    {[
                      ["Address", "addressEnabled", "address"],
                      ["Email", "emailEnabled", "email"],
                      ["Phone Number", "phoneEnabled", "phone"],
                      ["GSTIN on Sale", "saleGstinEnabled", "saleGstin"],
                      ["GSTIN on Purchase", "purchaseGstinEnabled", "purchaseGstin"],
                    ].map(([label, toggleKey, valueKey]) => (
                      <div className="print-input-toggle-row" key={toggleKey}>
                        <PrintToggle label={label} settingKey={toggleKey} settings={settings} updateSetting={updateSetting} />
                        <input
                          aria-label={`Printed ${label.toLowerCase()}`}
                          placeholder={label}
                          value={settings[valueKey] || (valueKey === "address"
                            ? [business?.address?.line1, business?.address?.city, business?.address?.state].filter(Boolean).join(", ")
                            : valueKey === "email" ? business?.email || "" : valueKey === "phone" ? business?.phone || "" : business?.gstin || "")}
                          onChange={(event) => updateSetting(valueKey, event.target.value)}
                        />
                        <SettingInfo label={label} />
                      </div>
                    ))}
                  </div>

                  <div className="print-settings-section">
                    <SectionHeading>Paper and Text</SectionHeading>
                    <PrintSelect id="paper-size" label="Paper Size" value={settings.paperSize} options={["A4", "A5", "Letter", "Legal"]} onChange={(value) => updateSetting("paperSize", value)} />
                    <PrintSelect id="paper-orientation" label="Orientation" value={settings.orientation} options={["Portrait", "Landscape"]} onChange={(value) => updateSetting("orientation", value)} />
                    <PrintSelect id="company-name-size" label="Company Name Text Size" value={settings.companyNameSize} options={["Small", "Medium", "Large"]} onChange={(value) => updateSetting("companyNameSize", value)} />
                    <PrintSelect id="invoice-text-size" label="Invoice Text Size" value={settings.invoiceTextSize} options={["Small", "Medium", "Large"]} onChange={(value) => updateSetting("invoiceTextSize", value)} />
                    <PrintToggle label="Print Original/Duplicate" settingKey="originalDuplicate" settings={settings} updateSetting={updateSetting} />
                    <label className="print-number-setting" htmlFor="extra-top-space">
                      Extra space on Top of PDF
                      <SettingInfo label="Extra space on Top of PDF" />
                      <input id="extra-top-space" type="number" min="0" max="100" value={settings.extraTopSpace} onChange={(event) => updateSetting("extraTopSpace", Number(event.target.value))} />
                    </label>
                    <button type="button" className="print-settings-link" onClick={() => setShowTransactionNames((open) => !open)}>
                      Change Transaction Names &gt;
                    </button>
                    {showTransactionNames && (
                      <label className="print-inline-setting" htmlFor="print-transaction-title">
                        Sale Invoice Name
                        <input
                          id="print-transaction-title"
                          value={settings.transactionTitle}
                          onChange={(event) => updateSetting("transactionTitle", event.target.value)}
                        />
                      </label>
                    )}
                  </div>

                  <div className="print-settings-section">
                    <SectionHeading>Item Table</SectionHeading>
                    <PrintToggle label="Expand table to print on whole page" settingKey="expandItemTable" settings={settings} updateSetting={updateSetting} />
                    <label className="print-number-setting" htmlFor="minimum-item-rows">
                      Min No. of Rows in Item Table
                      <SettingInfo label="Min No. of Rows in Item Table" />
                      <input id="minimum-item-rows" type="number" min="0" max="100" value={settings.minimumRows} onChange={(event) => updateSetting("minimumRows", Number(event.target.value))} />
                    </label>
                    <button type="button" className="print-settings-link" onClick={() => setShowItemCustomization((open) => !open)}>
                      Item Table Customization &gt;
                    </button>
                    {showItemCustomization && (
                      <div className="print-item-column-options">
                        <PrintToggle label="HSN/SAC" settingKey="itemHsn" settings={settings} updateSetting={updateSetting} />
                        <PrintToggle label="Quantity" settingKey="itemQuantity" settings={settings} updateSetting={updateSetting} />
                        <PrintToggle label="Price/Unit" settingKey="itemPrice" settings={settings} updateSetting={updateSetting} />
                        <PrintToggle label="Amount" settingKey="itemAmount" settings={settings} updateSetting={updateSetting} />
                      </div>
                    )}
                  </div>

                  <div className="print-settings-section">
                    <SectionHeading>Totals &amp; Taxes</SectionHeading>
                    <PrintToggle label="Total Item Quantity" settingKey="totalItemQuantity" settings={settings} updateSetting={updateSetting} />
                    <PrintToggle label="Amount with Decimal (e.g. 0.00)" settingKey="amountWithDecimal" settings={settings} updateSetting={updateSetting} />
                    <PrintToggle label="Received Amount" settingKey="receivedAmount" settings={settings} updateSetting={updateSetting} />
                    <PrintToggle label="Balance Amount" settingKey="balanceAmount" settings={settings} updateSetting={updateSetting} />
                    <PrintToggle label="Current Balance of Party" settingKey="currentPartyBalance" settings={settings} updateSetting={updateSetting} />
                    <PrintToggle label="Tax Details" settingKey="taxDetails" settings={settings} updateSetting={updateSetting} />
                    <PrintToggle label="You Saved" settingKey="youSaved" settings={settings} updateSetting={updateSetting} />
                    <PrintToggle label="Print Amount with Grouping" settingKey="groupAmounts" settings={settings} updateSetting={updateSetting} />
                    <PrintSelect id="amount-language" label="Amount in Words" value={settings.amountLanguage} options={["Indian", "International"]} onChange={(value) => updateSetting("amountLanguage", value)} />
                  </div>

                  <div className="print-settings-section">
                    <SectionHeading>Footer</SectionHeading>
                    <PrintToggle label="Print Description" settingKey="printDescription" settings={settings} updateSetting={updateSetting} />
                    <PrintToggle label="Print Terms and Conditions" settingKey="printTerms" settings={settings} updateSetting={updateSetting} />
                    <PrintToggle label="Print Received by details" settingKey="printReceivedBy" settings={settings} updateSetting={updateSetting} />
                    <PrintToggle label="Print Delivered by details" settingKey="printDeliveredBy" settings={settings} updateSetting={updateSetting} />
                    <div className="print-input-toggle-row">
                      <PrintToggle label="Print Signature Text" settingKey="signatureEnabled" settings={settings} updateSetting={updateSetting} />
                      <input aria-label="Print signature text" value={settings.signatureText} onChange={(event) => updateSetting("signatureText", event.target.value)} />
                      <SettingInfo label="Print Signature Text" />
                    </div>
                    <PrintToggle label="Payment Mode" settingKey="paymentMode" settings={settings} updateSetting={updateSetting} />
                    <PrintToggle label="Print Acknowledgement" settingKey="acknowledgement" settings={settings} updateSetting={updateSetting} />
                    <PrintToggle label="Print Page Numbers" settingKey="pageNumbers" settings={settings} updateSetting={updateSetting} />
                  </div>
                </div>
              ) : (
                <div className="print-options-section print-colors-section">
                  <div className="print-settings-section">
                    <SectionHeading>Change Colors</SectionHeading>
                    <div className="print-color-palette" aria-label="Invoice color">
                      {colors.map((color) => (
                        <button
                          type="button"
                          key={color}
                          aria-label={`Set invoice color ${color}`}
                          aria-pressed={settings.accentColor === color}
                          className={settings.accentColor === color ? "selected" : ""}
                          style={{ backgroundColor: color }}
                          onClick={() => updateSetting("accentColor", color)}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        <section className="print-preview-pane" aria-label="Invoice preview">
          <PrintInvoicePreview business={business} settings={settings} thermal={thermal} />
        </section>
      </div>
      <div className="print-settings-status" role="status">
        {notice || saveMessage}
      </div>
    </div>
  );
}
