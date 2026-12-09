import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarDays,
  ChevronDown,
  FileUp,
  Plus,
  Settings,
} from "lucide-react";

const columnOptions = [
  { key: "category", label: "Item Category", checked: true },
  { key: "code", label: "Item Code", checked: false },
  { key: "hsn", label: "HSN/SAC Code", checked: true },
  { key: "description", label: "Description", checked: false },
  { key: "discount", label: "Discount", checked: false },
];

export default function PurchasePage() {
  const navigate = useNavigate();
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [columns, setColumns] = useState(
    Object.fromEntries(columnOptions.map(({ key, checked }) => [key, checked])),
  );
  const [rowCount, setRowCount] = useState(2);

  const toggleColumn = (key) => {
    setColumns((previous) => ({ ...previous, [key]: !previous[key] }));
  };

  const openItemSettings = () => {
    navigate("/settings", { state: { from: "/purchase", category: "Item" } });
  };

  return (
    <section className="purchase-page">
      <header className="purchase-heading">
        <h1>Purchase</h1>
      </header>

      <div className="purchase-details">
        <div className="purchase-party-fields">
          <button type="button" className="purchase-party-select">
            Search by Name/Phone <span className="required-mark">*</span>
            <ChevronDown size={16} />
          </button>
          <input type="tel" placeholder="Phone No." aria-label="Phone number" />
        </div>
        <div className="purchase-bill-fields">
          <label>
            <span>Bill Number</span>
            <input aria-label="Bill number" />
          </label>
          <label>
            <span>Bill Date</span>
            <input aria-label="Bill date" type="text" defaultValue="09/12/2026" />
            <CalendarDays size={15} />
          </label>
          <label>
            <span>State of supply</span>
            <select aria-label="State of supply" defaultValue="">
              <option value="">Select</option>
              <option>Delhi</option>
              <option>Maharashtra</option>
              <option>Karnataka</option>
            </select>
          </label>
        </div>
      </div>

      <div className="purchase-table-scroll">
        <table className="purchase-table">
          <thead>
            <tr>
              <th className="purchase-row-number">#</th>
              {columns.category && <th>Category</th>}
              {columns.code && <th>Item Code</th>}
              <th>Item</th>
              {columns.hsn && <th>HSN Code</th>}
              <th>Qty</th>
              <th>Unit</th>
              <th className="purchase-price-heading">Price/Unit <small>Without Tax</small></th>
              <th className="purchase-tax-heading">Tax <small>%</small></th>
              {columns.discount && <th>Discount</th>}
              <th>Amount</th>
              <th className="purchase-columns-cell">
                <button
                  type="button"
                  aria-label="Choose purchase columns"
                  aria-expanded={columnsOpen}
                  onClick={() => setColumnsOpen((open) => !open)}
                >
                  <Plus size={19} />
                </button>
                {columnsOpen && (
                  <div className="purchase-columns-menu">
                    {columnOptions.map(({ key, label }) => (
                      <label key={key}>
                        <input
                          type="checkbox"
                          checked={columns[key]}
                          onChange={() => toggleColumn(key)}
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                    <button
                      type="button"
                      className="purchase-more-settings"
                      onClick={openItemSettings}
                    >
                      <Settings size={19} />
                      More Settings
                    </button>
                  </div>
                )}
              </th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rowCount }, (_, index) => (
              <tr key={index}>
                <td>{index + 1}</td>
                {columns.category && (
                  <td><select aria-label={`Category for row ${index + 1}`} defaultValue="ALL"><option>ALL</option></select></td>
                )}
                {columns.code && <td />}
                <td><input aria-label={`Item for row ${index + 1}`} /></td>
                {columns.hsn && <td><input aria-label={`HSN code for row ${index + 1}`} /></td>}
                <td><input aria-label={`Quantity for row ${index + 1}`} /></td>
                <td><select aria-label={`Unit for row ${index + 1}`}><option>NONE</option></select></td>
                <td><input aria-label={`Price per unit for row ${index + 1}`} /></td>
                <td><select aria-label={`Tax for row ${index + 1}`}><option>Select</option></select></td>
                {columns.discount && <td><input aria-label={`Discount for row ${index + 1}`} /></td>}
                <td><input aria-label={`Amount for row ${index + 1}`} /></td>
                <td />
              </tr>
            ))}
            <tr className="purchase-total-row">
              <td colSpan={Math.max(3, 5 + Number(columns.category) + Number(columns.code))}>
                <button type="button" onClick={() => setRowCount((count) => count + 1)}>ADD ROW</button>
              </td>
              <td>Total</td>
              <td>0</td>
              <td colSpan="3" />
              <td>0</td>
              <td />
            </tr>
          </tbody>
        </table>
      </div>

      <div className="purchase-summary">
        <button type="button" className="purchase-terms-button">☷ &nbsp; ADD TERMS &amp; CONDITIONS</button>
        <div className="purchase-payment-fields">
          <label>
            Payment Type
            <select defaultValue="Cash"><option>Cash</option><option>Credit</option></select>
          </label>
          <button type="button" className="purchase-add-payment"><Plus size={15} /> Add Payment type</button>
          <button type="button" className="purchase-add-description"><FileUp size={15} /> ADD DESCRIPTION</button>
        </div>
        <div className="purchase-grand-total">
          <label><input type="checkbox" defaultChecked /> Round Off</label>
          <input aria-label="Round off" />
          <strong>Total</strong>
          <input aria-label="Purchase total" />
        </div>
      </div>

      <footer className="purchase-footer">
        <button type="button" className="purchase-upload"><FileUp size={16} /> Upload Bill</button>
        <div>
          <button type="button" className="purchase-share">Share <ChevronDown size={15} /></button>
          <button type="button" className="purchase-save">Save</button>
        </div>
      </footer>
    </section>
  );
}
