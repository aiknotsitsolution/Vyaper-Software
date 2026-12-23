import { useState } from "react";
import { ArrowRight, Building2, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { createBusiness } from "@/features/businesses/businessApi";
import { businessCategories } from "@/features/businesses/businessOptions";
import { saveActiveBusinessId } from "@/features/businesses/businessStorage";
import { LoadingIndicator } from "@/shared/components/LoadingIndicator";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";

function TaxInvoicePreview({ businessName, phone }) {
  return (
    <section className="setup-invoice-preview" aria-label="Sample Tax Invoice">
      <h2>Sample Tax Invoice</h2>
      <article className="setup-invoice-paper">
        <header className="setup-invoice-company">
          <div className="setup-invoice-logo" aria-hidden="true">
            <span>A</span>
            <small>{businessName || "Your Business"}</small>
          </div>
          <div className="setup-invoice-company-details">
            <h3>{businessName || "Your Business"}</h3>
            <p>Sample Business Address, Bhopal</p>
            <p>Phone: {phone || "9876543210"}</p>
          </div>
          <span className="setup-invoice-email">Email: example@business.com</span>
        </header>

        <div className="setup-invoice-address-row">
          <section>
            <h4>Bill To:</h4>
            <p>Sample Party</p>
            <p>Sample Address</p>
            <p>Contact Number: 98765 43210</p>
          </section>
          <section>
            <h4>Invoice Details:</h4>
            <p>No: Sample 01</p>
            <p>Date: 10/12/2026</p>
          </section>
        </div>

        <table className="setup-invoice-items">
          <thead>
            <tr>
              <th>#</th>
              <th>Item Name</th>
              <th>HSN/SAC</th>
              <th>Qty.</th>
              <th>Unit</th>
              <th>Price/Unit(₹)</th>
              <th>GST(₹)</th>
              <th>Amount(₹)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>1</td>
              <td>Sample Item</td>
              <td>123456</td>
              <td>1</td>
              <td>STRP</td>
              <td>₹ 380.95</td>
              <td>₹ 19.05</td>
              <td>₹ 400</td>
            </tr>
            <tr>
              <td colSpan="3">Total</td>
              <td>1</td>
              <td colSpan="2" />
              <td>₹ 19.05</td>
              <td>₹ 400</td>
            </tr>
          </tbody>
        </table>

        <div className="setup-invoice-bottom">
          <section className="setup-invoice-tax-summary">
            <h4>Tax Summary:</h4>
            <table>
              <thead>
                <tr>
                  <th>HSN/SAC</th>
                  <th>Taxable amount (₹)</th>
                  <th>CGST</th>
                  <th>SGST</th>
                  <th>Total Tax (₹)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>123456</td>
                  <td>380.95</td>
                  <td>2.5% &nbsp; 9.52</td>
                  <td>2.5% &nbsp; 9.52</td>
                  <td>19.05</td>
                </tr>
                <tr>
                  <td>TOTAL</td>
                  <td>380.95</td>
                  <td>9.52</td>
                  <td>9.52</td>
                  <td>19.05</td>
                </tr>
              </tbody>
            </table>
          </section>
          <section className="setup-invoice-totals">
            <p><span>Sub Total</span><strong>₹ 400.00</strong></p>
            <p><span>Total</span><strong>₹ 400.00</strong></p>
            <p><span>Invoice Amount in Words:</span><strong>Four Hundred Rupees only</strong></p>
            <p><span>Received</span><strong>₹ 400.00</strong></p>
            <p><span>Balance</span><strong>₹ 0.00</strong></p>
          </section>
        </div>

        <footer className="setup-invoice-signature">
          <span>For My Company:</span>
          <strong>Authorized Signatory</strong>
        </footer>
      </article>
    </section>
  );
}

export default function SetUpMyBusinessPage({ token, onBusinessCreated, canClose }) {
  const { confirm, dialog } = useConfirmDialog();
  const navigate = useNavigate();
  const [companyName, setCompanyName] = useState("");
  const [phone, setPhone] = useState("");
  const [category, setCategory] = useState("Accounting & CA");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  const closeSetup = async () => {
    if (canClose && await confirm({
      title: "Close Business Setup?",
      message: "Your unsaved business details will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) navigate("/");
  };

  const submitBusiness = async (event) => {
    event.preventDefault();
    setNotice("");
    setSaving(true);
    try {
      const business = await createBusiness({
        name: companyName.trim(),
        phone: phone.trim(),
        category,
      }, token);
      saveActiveBusinessId(business.id);
      onBusinessCreated(business);
      navigate("/");
    } catch (error) {
      setNotice(error.message || "The business could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="setup-business-page">
      {dialog}
      <header className="setup-business-header">
        <h1>
          Set Up My Business on
          <span className="setup-vyapar-wordmark"><i aria-hidden="true">V</i>Vyapar</span>
        </h1>
        {canClose && (
          <button type="button" aria-label="Close setup" onClick={closeSetup}>
            <X size={21} />
          </button>
        )}
      </header>

      <div className="setup-business-content">
        <section className="setup-business-form-panel">
          <h2><Building2 size={17} />Enter Business Details</h2>
          <form onSubmit={submitBusiness}>
            <div className="setup-business-fields">
              <label>
                <span>Company Name<b>*</b></span>
                <input value={companyName} onChange={(event) => setCompanyName(event.target.value)} required />
              </label>
              <label>
                <span>Phone Number<b>*</b></span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  required
                />
              </label>
              <label>
                <span>Choose Business Category<b>*</b></span>
                <select value={category} onChange={(event) => setCategory(event.target.value)} required>
                  {businessCategories.map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
            </div>
            {notice && <p className="setup-business-notice" role="alert">{notice}</p>}
            <footer>
              {canClose && (
                <button type="button" className="setup-cancel-button" onClick={closeSetup}>
                  Cancel
                </button>
              )}
              <button type="submit" className="setup-next-button" disabled={saving}>
                {saving && <LoadingIndicator label="Saving business" />} {saving ? "Saving..." : "Next"} <ArrowRight size={17} />
              </button>
            </footer>
          </form>
        </section>

        <TaxInvoicePreview businessName={companyName} phone={phone} />
      </div>
    </section>
  );
}
