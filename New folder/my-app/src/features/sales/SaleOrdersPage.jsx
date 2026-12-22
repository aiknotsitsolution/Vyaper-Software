import { useState } from "react";
import { useNavigate } from "react-router-dom";
import SystemCalculatorButton from "@/shared/components/SystemCalculatorButton";
import {
  CalendarDays,
  ChevronDown,
  ClipboardList,
  FileText,
  Image,
  PackageOpen,
  Plus,
  Settings,
  Store,
  X,
} from "lucide-react";

export const SALE_ORDERS_STORAGE_KEY = "vyapar-sale-orders";

function readOrders() {
  try {
    const stored = window.localStorage.getItem(SALE_ORDERS_STORAGE_KEY);
    if (!stored) return { orders: [], error: "" };
    const orders = JSON.parse(stored);
    if (!Array.isArray(orders)) throw new Error("Saved sale order data is invalid.");
    return { orders, error: "" };
  } catch {
    return {
      orders: [],
      error: "Sale orders could not be loaded. Please check this browser's storage.",
    };
  }
}

function dateInputValue(date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

function displayAmount(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
}

export default function SaleOrdersPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("sale");
  const [stored] = useState(readOrders);

  const openNewOrder = () => navigate("/sale-order/add");
  const openOnlineStore = () => navigate("/online-store");

  return (
    <section className="sale-orders-page">
      <nav className="sale-orders-tabs" aria-label="Order views">
        <button
          type="button"
          className={activeTab === "sale" ? "active" : ""}
          aria-current={activeTab === "sale" ? "page" : undefined}
          onClick={() => setActiveTab("sale")}
        >
          Sale Orders
        </button>
        <button
          type="button"
          className={activeTab === "online" ? "active" : ""}
          aria-current={activeTab === "online" ? "page" : undefined}
          onClick={() => setActiveTab("online")}
        >
          Online Orders
        </button>
      </nav>
      <section className="sale-orders-panel">
        {stored.error && <p className="sales-storage-error" role="alert">{stored.error}</p>}
        {activeTab === "sale" ? (
          stored.orders.length === 0 ? (
            <div className="sale-orders-empty">
              <span className="sale-order-empty-art" aria-hidden="true">
                <ClipboardList size={91} strokeWidth={1.6} />
                <span>%</span>
              </span>
              <p>Make &amp; share sale orders &amp; convert them to sale invoice instantly.</p>
              <button type="button" className="sale-order-first-button" onClick={openNewOrder}>
                Add Your First Sale Order
              </button>
            </div>
          ) : (
            <div className="sale-orders-list">
              <div className="sale-orders-list-heading">
                <h1>Sale Orders</h1>
                <button type="button" className="sale-order-first-button" onClick={openNewOrder}>
                  <Plus size={16} /> Add Sale Order
                </button>
              </div>
              {stored.orders.map((order) => (
                <article className="sale-order-row" key={order.id}>
                  <div>
                    <strong>Sale Order #{order.number}</strong>
                    <span>{order.party} · {order.orderDate} · Due {order.dueDate}</span>
                  </div>
                  <span>{displayAmount(order.total)}</span>
                </article>
              ))}
            </div>
          )
        ) : (
          <div className="online-orders-empty">
            <span className="online-order-empty-art" aria-hidden="true">
              <PackageOpen size={116} strokeWidth={1.15} />
              <Store size={32} strokeWidth={1.4} />
            </span>
            <h1>No Online Orders</h1>
            <p>Create your online store to get orders online</p>
            <button type="button" className="online-store-create-button" onClick={openOnlineStore}>
              <Store size={18} /> Create Store
            </button>
          </div>
        )}
      </section>
    </section>
  );
}

function createRows() {
  return [
    { category: "ALL", item: "", hsn: "", expiry: "", qty: "", unit: "NONE", price: "", tax: "0" },
    { category: "ALL", item: "", hsn: "", expiry: "", qty: "", unit: "NONE", price: "", tax: "0" },
  ];
}

export function SaleOrderForm() {
  const navigate = useNavigate();
  const [party, setParty] = useState("");
  const [phone, setPhone] = useState("");
  const [orderDate, setOrderDate] = useState(dateInputValue(new Date()));
  const [dueDate, setDueDate] = useState(dateInputValue(new Date()));
  const [stateOfSupply, setStateOfSupply] = useState("");
  const [paymentType, setPaymentType] = useState("Cash");
  const [paymentTypes, setPaymentTypes] = useState(["Cash", "Bank Transfer", "UPI"]);
  const [newPaymentType, setNewPaymentType] = useState("");
  const [addTypeOpen, setAddTypeOpen] = useState(false);
  const [rows, setRows] = useState(createRows);
  const [roundOff, setRoundOff] = useState(true);
  const [roundOffValue, setRoundOffValue] = useState("");
  const [description, setDescription] = useState("");
  const [terms, setTerms] = useState("");
  const [termsOpen, setTermsOpen] = useState(false);
  const [error, setError] = useState("");
  const stored = readOrders();
  const orderNumber = stored.orders.reduce(
    (largest, order) => Math.max(largest, Number(order.number) || 0),
    0,
  ) + 1;
  const rowAmounts = rows.map((row) => {
    const subtotal = (Number(row.qty) || 0) * (Number(row.price) || 0);
    return subtotal + subtotal * ((Number(row.tax) || 0) / 100);
  });
  const subtotal = rowAmounts.reduce((total, amount) => total + amount, 0);
  const total = roundOff ? Math.round(subtotal + (Number(roundOffValue) || 0)) : subtotal;

  const updateRow = (rowIndex, field, value) => {
    setRows((current) => current.map((row, index) =>
      index === rowIndex ? { ...row, [field]: value } : row,
    ));
  };

  const addPaymentType = () => {
    const value = newPaymentType.trim();
    if (!value) return;
    if (!paymentTypes.some((type) => type.toLowerCase() === value.toLowerCase())) {
      setPaymentTypes((current) => [...current, value]);
    }
    setPaymentType(value);
    setNewPaymentType("");
    setAddTypeOpen(false);
  };

  const saveOrder = () => {
    if (stored.error) {
      setError(stored.error);
      return;
    }
    if (!party.trim()) {
      setError("Enter a party name before saving the sale order.");
      return;
    }
    const items = rows.filter((row) => row.item.trim() && Number(row.qty) > 0);
    if (items.length === 0) {
      setError("Add at least one item with a quantity greater than zero.");
      return;
    }

    const order = {
      id: `sale-order-${orderNumber}`,
      number: orderNumber,
      party: party.trim(),
      phone: phone.trim(),
      orderDate,
      dueDate,
      stateOfSupply,
      paymentType,
      description: description.trim(),
      terms: terms.trim(),
      total,
      items: items.map((row) => ({ ...row })),
    };
    try {
      window.localStorage.setItem(SALE_ORDERS_STORAGE_KEY, JSON.stringify([order, ...stored.orders]));
      navigate("/sale-order");
    } catch {
      setError("The sale order could not be saved to this browser. Check available storage and try again.");
    }
  };

  return (
    <section className="sale-entry-page">
      <header className="sale-entry-tabs">
        <button type="button" className="sale-entry-tab" onClick={() => navigate("/sale-order")}>
          Sale Order #{orderNumber} <X size={15} />
        </button>
        <span className="sale-entry-new-tab" aria-hidden="true"><Plus size={16} /></span>
        <div className="sale-entry-tools">
          <SystemCalculatorButton label="Open calculator" />
          <button type="button" aria-label="Order settings" title="Order settings"><Settings size={18} /></button>
          <button type="button" aria-label="Close sale order" title="Close sale order" onClick={() => navigate("/sale-order")}><X size={19} /></button>
        </div>
      </header>

      <header className="sale-entry-heading">
        <h1>Sale Order</h1>
      </header>

      <div className="sale-entry-details sale-order-details">
        <div className="sale-entry-customer">
          <label className="sale-customer-name">
            <span className="visually-hidden">Party</span>
            <input value={party} onChange={(event) => setParty(event.target.value)} placeholder="Party *" aria-label="Party" />
            <ChevronDown size={17} />
          </label>
          <input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Phone No." aria-label="Phone number" />
        </div>
        <div className="sale-entry-bill-fields">
          <label>
            <span>Order No.</span>
            <input value={orderNumber} aria-label="Order number" readOnly />
          </label>
          <label>
            <span>Order Date</span>
            <input type="date" value={orderDate} onChange={(event) => setOrderDate(event.target.value)} aria-label="Order date" />
            <CalendarDays size={15} />
          </label>
          <label>
            <span>Due Date</span>
            <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} aria-label="Due date" />
            <CalendarDays size={15} />
          </label>
          <label>
            <span>State of supply</span>
            <select value={stateOfSupply} onChange={(event) => setStateOfSupply(event.target.value)} aria-label="State of supply">
              <option value="">Select</option>
              <option>Delhi</option><option>Maharashtra</option><option>Karnataka</option><option>Other</option>
            </select>
            <ChevronDown size={15} />
          </label>
        </div>
      </div>

      <div className="sale-entry-table-scroll">
        <table className="sale-entry-table">
          <thead>
            <tr>
              <th className="sale-row-number">#</th>
              <th>Category</th>
              <th className="sale-item-heading">Item</th>
              <th>HSN Code</th>
              <th>Exp. Date</th>
              <th>Qty</th>
              <th>Unit</th>
              <th>Price/Unit<small>Without Tax</small></th>
              <th>Tax<small>%</small></th>
              <th>Amount</th>
              <th className="sale-row-actions">
                <button type="button" aria-label="Add item row" onClick={() => setRows((current) => [...current, createRows()[0]])}>
                  <Plus size={19} />
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                <td>{index + 1}</td>
                <td>
                  <select value={row.category} onChange={(event) => updateRow(index, "category", event.target.value)} aria-label={`Category for row ${index + 1}`}>
                    <option>ALL</option><option>Goods</option><option>Services</option>
                  </select>
                </td>
                <td><input value={row.item} onChange={(event) => updateRow(index, "item", event.target.value)} aria-label={`Item for row ${index + 1}`} /></td>
                <td><input value={row.hsn} onChange={(event) => updateRow(index, "hsn", event.target.value)} aria-label={`HSN code for row ${index + 1}`} /></td>
                <td><input type="date" value={row.expiry} onChange={(event) => updateRow(index, "expiry", event.target.value)} aria-label={`Expiry date for row ${index + 1}`} /></td>
                <td><input type="number" min="0" value={row.qty} onChange={(event) => updateRow(index, "qty", event.target.value)} aria-label={`Quantity for row ${index + 1}`} /></td>
                <td>
                  <select value={row.unit} onChange={(event) => updateRow(index, "unit", event.target.value)} aria-label={`Unit for row ${index + 1}`}>
                    <option>NONE</option><option>PCS</option><option>KG</option><option>LTR</option>
                  </select>
                </td>
                <td><input type="number" min="0" value={row.price} onChange={(event) => updateRow(index, "price", event.target.value)} aria-label={`Price per unit for row ${index + 1}`} /></td>
                <td>
                  <select value={row.tax} onChange={(event) => updateRow(index, "tax", event.target.value)} aria-label={`Tax for row ${index + 1}`}>
                    <option value="0">Select</option><option value="5">5%</option><option value="12">12%</option><option value="18">18%</option><option value="28">28%</option>
                  </select>
                </td>
                <td>{displayAmount(rowAmounts[index])}</td>
                <td>
                  {rows.length > 1 && (
                    <button type="button" className="sale-remove-row" aria-label={`Remove row ${index + 1}`} onClick={() => setRows((current) => current.filter((_, rowIndex) => rowIndex !== index))}>
                      <X size={15} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
            <tr className="sale-entry-total-row">
              <td colSpan="5"><button type="button" onClick={() => setRows((current) => [...current, createRows()[0]])}>ADD ROW</button></td>
              <td>{rows.reduce((count, row) => count + (Number(row.qty) || 0), 0)}</td>
              <td colSpan="3">TOTAL</td>
              <td>{displayAmount(subtotal)}</td>
              <td />
            </tr>
          </tbody>
        </table>
      </div>

      <div className="sale-entry-summary sale-order-summary">
        <div className="sale-entry-extra-actions">
          <button type="button" className="sale-extra-button" onClick={() => setTermsOpen((open) => !open)}>
            <FileText size={17} /> {termsOpen ? "HIDE TERMS & CONDITIONS" : "ADD TERMS & CONDITIONS"}
          </button>
          {termsOpen && <textarea value={terms} onChange={(event) => setTerms(event.target.value)} placeholder="Enter terms and conditions" aria-label="Terms and conditions" />}
        </div>
        <div className="sale-entry-attachments sale-order-payment">
          <label className="sale-order-payment-type">
            <span>Payment Type</span>
            <select value={paymentType} onChange={(event) => setPaymentType(event.target.value)} aria-label="Payment type">
              {paymentTypes.map((type) => <option key={type}>{type}</option>)}
            </select>
          </label>
          <button type="button" className="sale-order-add-type" onClick={() => setAddTypeOpen((open) => !open)}>
            <Plus size={15} /> Add Payment type
          </button>
          {addTypeOpen && (
            <div className="sale-order-new-type">
              <input value={newPaymentType} onChange={(event) => setNewPaymentType(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") addPaymentType(); }} aria-label="New payment type" />
              <button type="button" onClick={addPaymentType}>Add</button>
            </div>
          )}
          <label className="sale-extra-button sale-order-description">
            <FileText size={16} /> ADD DESCRIPTION
            <input type="text" value={description} onChange={(event) => setDescription(event.target.value)} aria-label="Description" />
          </label>
          <label className="sale-extra-button sale-file-button">
            <Image size={16} /> ADD IMAGE
            <input type="file" accept="image/*" aria-label="Add image" />
          </label>
        </div>
        <div className="sale-entry-grand-total">
          <label><input type="checkbox" checked={roundOff} onChange={(event) => setRoundOff(event.target.checked)} /> Round Off</label>
          <input type="number" value={roundOffValue} onChange={(event) => setRoundOffValue(event.target.value)} aria-label="Round off adjustment" />
          <strong>Total</strong>
          <output>{displayAmount(total)}</output>
        </div>
      </div>

      {error && <p className="sale-entry-error" role="alert">{error}</p>}
      <footer className="sale-entry-footer">
        <span />
        <div className="sale-entry-footer-actions">
          <button type="button" className="sale-share-button">Share <ChevronDown size={15} /></button>
          <button type="button" className="sale-save-button" onClick={saveOrder}>Save</button>
        </div>
      </footer>
    </section>
  );
}
