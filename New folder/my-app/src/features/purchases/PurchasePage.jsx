import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  CalendarDays,
  ChevronDown,
  FileUp,
  Plus,
  Settings,
} from "lucide-react";
import { getNextPurchaseNumber, loadPurchaseBills, savePurchaseBill } from "./purchaseBillStorage";
import { notify } from "@/shared/notifications/toastQueue";

const columnOptions = [
  { key: "category", label: "Item Category", checked: true },
  { key: "code", label: "Item Code", checked: false },
  { key: "hsn", label: "HSN/SAC Code", checked: true },
  { key: "description", label: "Description", checked: false },
  { key: "discount", label: "Discount", checked: false },
];

function localDateValue() {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function newItem() {
  return { category: "ALL", item: "", hsn: "", expiry: "", qty: "", unit: "NONE", price: "", tax: "" };
}

function itemTotal(item) {
  const subtotal = (Number(item.qty) || 0) * (Number(item.price) || 0);
  return subtotal + subtotal * ((Number(item.tax) || 0) / 100);
}

function itemTax(item) {
  const subtotal = (Number(item.qty) || 0) * (Number(item.price) || 0);
  return subtotal * ((Number(item.tax) || 0) / 100);
}

function displayAmount(value) {
  return String(Number((Number(value) || 0).toFixed(2)));
}

export default function PurchasePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const bill = location.state?.bill || null;
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [columns, setColumns] = useState(
    Object.fromEntries(columnOptions.map(({ key, checked }) => [key, checked])),
  );
  const [party, setParty] = useState(bill?.party || "");
  const [phone, setPhone] = useState(bill?.phone || "");
  const [number, setNumber] = useState(bill?.number || "");
  const [date, setDate] = useState(bill?.date || localDateValue());
  const [stateOfSupply, setStateOfSupply] = useState(bill?.stateOfSupply || "");
  const [paymentType, setPaymentType] = useState(bill?.paymentType || "Cash");
  const [paidAmount, setPaidAmount] = useState(bill?.paid ? String(bill.paid) : "");
  const [items, setItems] = useState(() => {
    const savedItems = bill?.items || [];
    return [...savedItems.map((item) => ({ ...newItem(), ...item })), newItem(), newItem()];
  });
  const [error, setError] = useState("");

  const total = items.reduce((sum, item) => sum + itemTotal(item), 0);
  const taxTotal = items.reduce((sum, item) => sum + itemTax(item), 0);
  const quantityTotal = items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
  const leadingColumnCount = 1 + Number(columns.category) + Number(columns.code) +
    1 + Number(columns.hsn) + 1;

  const toggleColumn = (key) => {
    setColumns((previous) => ({ ...previous, [key]: !previous[key] }));
  };

  const openItemSettings = () => {
    navigate("/settings", { state: { from: "/purchase", category: "Item" } });
  };

  const updateItem = (index, key, value) => {
    setItems((current) => current.map((item, itemIndex) => (
      itemIndex === index ? { ...item, [key]: value } : item
    )));
  };

  const save = () => {
    if (!party.trim()) {
      setError("Select or enter a party before saving this purchase.");
      return;
    }
    const savedItems = items.filter((item) => item.item.trim());
    if (!savedItems.length) {
      setError("Add at least one item before saving this purchase.");
      return;
    }

    try {
      const bills = loadPurchaseBills();
      const billNumber = number.trim() || getNextPurchaseNumber(bills);
      const paid = Number(paidAmount) || 0;
      const updatedBill = {
        ...bill,
        id: bill?.id || `purchase-${date.replaceAll("-", "")}-${billNumber}-${party.trim().toLowerCase().replaceAll(/\s+/g, "-")}`,
        number: billNumber,
        date,
        party: party.trim(),
        phone: phone.trim(),
        paymentType,
        total,
        paid,
        balance: Math.max(0, total - paid),
        stateOfSupply,
        items: savedItems,
        history: [
          ...(bill?.history || []),
          { action: bill ? "Purchase bill updated" : "Purchase bill created", date },
        ],
      };
      savePurchaseBill(updatedBill);
      notify(
        bill ? "Purchase bill updated" : "Purchase saved",
        `Purchase bill #${billNumber} was saved successfully.`,
      );
      navigate("/purchase-bills");
    } catch (saveError) {
      setError(saveError.message);
    }
  };

  return (
    <section className="purchase-page">
      <header className="purchase-heading">
        <h1>Purchase</h1>
      </header>

      <div className="purchase-details">
        <div className="purchase-party-fields">
          <div className="purchase-party-block">
            <label className="purchase-party-entry">
              <span className="visually-hidden">Party name</span>
              <input
                className="purchase-party-select"
                value={party}
                onChange={(event) => setParty(event.target.value)}
                placeholder="Search by Name/Phone"
                aria-label="Party name"
              />
              <span className="required-mark">*</span>
              <ChevronDown size={16} aria-hidden="true" />
            </label>
            {bill && <small className="purchase-current-balance">BAL: {Number(bill.balance) || 0}</small>}
          </div>
          <input type="tel" placeholder="Phone No." aria-label="Phone number" value={phone} onChange={(event) => setPhone(event.target.value)} />
        </div>
        <div className="purchase-bill-fields">
          <label>
            <span>Bill Number</span>
            <input aria-label="Bill number" value={number} onChange={(event) => setNumber(event.target.value)} />
          </label>
          <label>
            <span>Bill Date</span>
            <input aria-label="Bill date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            <CalendarDays size={15} />
          </label>
          <label>
            <span>State of supply</span>
            <select aria-label="State of supply" value={stateOfSupply} onChange={(event) => setStateOfSupply(event.target.value)}>
              <option value="">Select</option>
              <option>Madhya Pradesh</option>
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
              <th>Exp. Date</th>
              <th>Qty</th>
              <th>Unit</th>
              <th className="purchase-price-heading">Price/Unit <small>Without Tax</small></th>
              <th className="purchase-tax-heading">Tax <small>%</small></th>
              <th>Tax Amount</th>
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
            {items.map((item, index) => (
              <tr key={index}>
                <td>{index + 1}</td>
                {columns.category && (
                  <td><select aria-label={`Category for row ${index + 1}`} value={item.category || "ALL"} onChange={(event) => updateItem(index, "category", event.target.value)}><option>ALL</option></select></td>
                )}
                {columns.code && <td />}
                <td><input aria-label={`Item for row ${index + 1}`} value={item.item} onChange={(event) => updateItem(index, "item", event.target.value)} /></td>
                {columns.hsn && <td><input aria-label={`HSN code for row ${index + 1}`} value={item.hsn || ""} onChange={(event) => updateItem(index, "hsn", event.target.value)} /></td>}
                <td><input aria-label={`Expiry date for row ${index + 1}`} type="date" value={item.expiry || ""} onChange={(event) => updateItem(index, "expiry", event.target.value)} /></td>
                <td><input aria-label={`Quantity for row ${index + 1}`} type="number" value={item.qty} onChange={(event) => updateItem(index, "qty", event.target.value)} /></td>
                <td><select aria-label={`Unit for row ${index + 1}`} value={item.unit || "NONE"} onChange={(event) => updateItem(index, "unit", event.target.value)}><option>NONE</option><option>Sqf</option><option>Kmt</option><option>Nos</option><option>Kg</option></select></td>
                <td><input aria-label={`Price per unit for row ${index + 1}`} type="number" value={item.price} onChange={(event) => updateItem(index, "price", event.target.value)} /></td>
                <td><select aria-label={`Tax for row ${index + 1}`} value={item.tax || ""} onChange={(event) => updateItem(index, "tax", event.target.value)}><option value="">Select</option><option value="0">0%</option><option value="5">5%</option><option value="12">12%</option><option value="18">18%</option><option value="28">28%</option></select></td>
                <td><input aria-label={`Tax amount for row ${index + 1}`} value={displayAmount(itemTax(item))} readOnly /></td>
                {columns.discount && <td><input aria-label={`Discount for row ${index + 1}`} /></td>}
                <td><input aria-label={`Amount for row ${index + 1}`} value={displayAmount(itemTotal(item))} readOnly /></td>
                <td />
              </tr>
            ))}
            <tr className="purchase-total-row">
              <td colSpan={leadingColumnCount}>
                <button type="button" onClick={() => setItems((current) => [...current, newItem()])}>ADD ROW</button>
                <strong className="purchase-total-label">TOTAL</strong>
              </td>
              <td>{quantityTotal}</td>
              <td />
              <td />
              <td />
              <td>{displayAmount(taxTotal)}</td>
              {columns.discount && <td />}
              <td>{displayAmount(total)}</td>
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
            <select value={paymentType} onChange={(event) => setPaymentType(event.target.value)}><option>Cash</option><option>Credit</option><option>Bank Transfer</option><option>UPI</option></select>
          </label>
          <button type="button" className="purchase-add-payment"><Plus size={15} /> Add Payment type</button>
          <button type="button" className="purchase-add-description"><FileUp size={15} /> ADD DESCRIPTION</button>
        </div>
        <div className="purchase-grand-total">
          <label><input type="checkbox" defaultChecked /> Round Off</label>
          <input aria-label="Round off" />
          <strong>Total</strong>
          <input aria-label="Purchase total" value={displayAmount(total)} readOnly />
          <strong>Paid</strong>
          <input aria-label="Paid amount" type="number" min="0" value={paidAmount} onChange={(event) => setPaidAmount(event.target.value)} />
        </div>
      </div>

      {error && <p className="purchase-form-error" role="alert">{error}</p>}
      <footer className="purchase-footer">
        <button type="button" className="purchase-upload"><FileUp size={16} /> Upload Bill</button>
        <div>
          <button type="button" className="purchase-share">Share <ChevronDown size={15} /></button>
          <button type="button" className="purchase-save" onClick={save}>Save</button>
        </div>
      </footer>
    </section>
  );
}
