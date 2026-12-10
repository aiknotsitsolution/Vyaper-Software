import { useState } from "react";
import { ArrowRight, Building2, X } from "lucide-react";
import { useNavigate } from "react-router-dom";

const businessCategories = [
  "Accounting & CA",
  "Agriculture",
  "Automobile",
  "Construction",
  "Education",
  "Food & Beverage",
  "Healthcare",
  "Manufacturing",
  "Retail",
  "Other",
];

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

export default function SetUpMyBusinessPage() {
  const navigate = useNavigate();
  const [companyName, setCompanyName] = useState("Aditya Events");
  const [phone, setPhone] = useState("9876543210");
  const [category, setCategory] = useState("Accounting & CA");
  const [notice, setNotice] = useState("");

  const closeSetup = () => navigate("/");

  return (
    <section className="setup-business-page">
      <header className="setup-business-header">
        <h1>
          Set Up My Business on
          <span className="setup-vyapar-wordmark"><i aria-hidden="true">V</i>Vyapar</span>
        </h1>
        <button type="button" aria-label="Close setup" onClick={closeSetup}>
          <X size={21} />
        </button>
      </header>

      <div className="setup-business-content">
        <section className="setup-business-form-panel">
          <h2><Building2 size={17} />Enter Business Details</h2>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setNotice("Business setup cannot be completed because the setup service is not connected.");
            }}
          >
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
            {notice && <p className="setup-business-notice" role="status">{notice}</p>}
            <footer>
              <button type="button" className="setup-cancel-button" onClick={closeSetup}>Cancel</button>
              <button type="submit" className="setup-next-button">Next <ArrowRight size={17} /></button>
            </footer>
          </form>
        </section>

        <TaxInvoicePreview businessName={companyName} phone={phone} />
      </div>
    </section>
  );
}
