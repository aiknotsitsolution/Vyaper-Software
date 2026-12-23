import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import SystemCalculatorButton from "@/shared/components/SystemCalculatorButton";
import { BankNameSelect } from "@/shared/components/BankNameSelect";
import { createFinanceRecord, listFinanceRecords } from "@/features/finance/financeApi";
import { useItemCategories } from "@/features/items/useItemCategories";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";
import { LoadingIndicator } from "@/shared/components/LoadingIndicator";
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
  Trash2,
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
  const [paymentRows, setPaymentRows] = useState([{ type: "Cash", amount: "" }]);
  const [paymentReference, setPaymentReference] = useState("");
  const [bankAccounts, setBankAccounts] = useState([]);
  const [bankAccountsError, setBankAccountsError] = useState("");
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [showBankFields, setShowBankFields] = useState(false);
  const [bankError, setBankError] = useState("");
  const [bankSaving, setBankSaving] = useState(false);
  const [bankTargetIndex, setBankTargetIndex] = useState(0);
  const [bankForm, setBankForm] = useState(() => ({
    name: "",
    openingBalance: "",
    asOfDate: dateInputValue(new Date()),
    accountNumber: "",
    ifscCode: "",
    upiId: "",
    bankName: "",
    accountHolderName: "",
    printOfflineUpiQr: false,
    printBankDetails: false,
  }));
  const [rows, setRows] = useState(createRows);
  const [roundOff, setRoundOff] = useState(true);
  const [roundOffValue, setRoundOffValue] = useState("");
  const [description, setDescription] = useState("");
  const [terms, setTerms] = useState("");
  const [termsOpen, setTermsOpen] = useState(false);
  const [error, setError] = useState("");
  const { confirm, dialog } = useConfirmDialog();
  const requestClose = async () => {
    if (await confirm({
      title: "Close Sale Order?",
      message: "Your unsaved sale order changes will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) {
      navigate("/sale-order");
    }
  };
  const requestBankClose = async () => {
    if (bankSaving) return;
    if (await confirm({
      title: "Close Bank Account Form?",
      message: "Your unsaved bank account details will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) setBankModalOpen(false);
  };
  const itemCategoryNames = useItemCategories(rows, setError);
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
  const paymentTotal = paymentRows.reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0);
  const showPaymentOptions = rows.some((row) => row.item.trim());

  useEffect(() => {
    const controller = new AbortController();
    listFinanceRecords("bank-accounts", { limit: 200 }, controller.signal)
      .then((result) => {
        setBankAccounts(result.data);
        setBankAccountsError("");
      })
      .catch((loadError) => {
        if (loadError.name !== "AbortError") setBankAccountsError(loadError.message);
      });
    return () => controller.abort();
  }, []);

  const updateRow = (rowIndex, field, value) => {
    setRows((current) => current.map((row, index) =>
      index === rowIndex ? { ...row, [field]: value } : row,
    ));
  };

  const updatePaymentRow = (index, key, value) => {
    setPaymentRows((current) => current.map((payment, rowIndex) => (
      rowIndex === index ? { ...payment, [key]: value } : payment
    )));
  };

  const updateBankForm = (key, value) => {
    setBankForm((current) => ({ ...current, [key]: value }));
    setBankError("");
  };

  const saveBankAccount = async () => {
    if (!bankForm.name.trim()) {
      setBankError("Enter an account display name.");
      return;
    }
    setBankSaving(true);
    setBankError("");
    try {
      const savedAccount = await createFinanceRecord("bank-accounts", {
        ...bankForm,
        name: bankForm.name.trim(),
      });
      setBankAccounts((current) => [...current, savedAccount]);
      updatePaymentRow(bankTargetIndex, "type", savedAccount.name);
      setBankModalOpen(false);
      setBankForm({
        name: "",
        openingBalance: "",
        asOfDate: dateInputValue(new Date()),
        accountNumber: "",
        ifscCode: "",
        upiId: "",
        bankName: "",
        accountHolderName: "",
        printOfflineUpiQr: false,
        printBankDetails: false,
      });
    } catch (saveError) {
      setBankError(saveError.message || "The bank account could not be saved.");
    } finally {
      setBankSaving(false);
    }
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
    if (paymentRows.some((payment) => Number(payment.amount) < 0)) {
      setError("Payment amounts cannot be negative.");
      return;
    }
    if (paymentRows.some((payment) => Number(payment.amount) > 0 && !payment.type)) {
      setError("Select a payment type for each payment amount.");
      return;
    }
    if (paymentTotal > total) {
      setError("Total payment cannot be greater than the sale order total.");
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
      paymentType: paymentRows[0]?.type || "Cash",
      payments: paymentRows
        .filter((payment) => payment.type || payment.amount)
        .map((payment) => ({ ...payment, amount: Number(payment.amount) || 0 })),
      paymentReference: paymentReference.trim(),
      totalPayment: paymentTotal,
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
      {dialog}
      <header className="sale-entry-tabs">
        <button type="button" className="sale-entry-tab" onClick={requestClose}>
          Sale Order #{orderNumber} <X size={15} />
        </button>
        <span className="sale-entry-new-tab" aria-hidden="true"><Plus size={16} /></span>
        <div className="sale-entry-tools">
          <SystemCalculatorButton label="Open calculator" />
          <button type="button" aria-label="Order settings" title="Order settings"><Settings size={18} /></button>
          <button type="button" aria-label="Close sale order" title="Close sale order" onClick={requestClose}><X size={19} /></button>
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
                    <option value="ALL">ALL</option>
                    {itemCategoryNames.map((category) => <option key={category} value={category}>{category}</option>)}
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
          {showPaymentOptions && (
            <div className="sale-order-payment-fields">
              {paymentRows.map((payment, index) => (
                <div className="sale-order-payment-row" key={index}>
                  <label className="sale-order-payment-type">
                    <span>{index === 0 ? "Payment Type" : `Payment Type ${index + 1}`}</span>
                    <select
                      value={payment.type}
                      onChange={(event) => {
                        if (event.target.value === "__add_bank__") {
                          setBankTargetIndex(index);
                          setBankError("");
                          setBankModalOpen(true);
                        } else {
                          updatePaymentRow(index, "type", event.target.value);
                        }
                      }}
                      aria-label={`Payment type ${index + 1}`}
                    >
                      <option value="">Select Type</option>
                      <option value="__add_bank__">Add Bank A/C</option>
                      <option>Cash</option>
                      <option>UPI</option>
                      <option>Bank Transfer</option>
                      <option>Cheque</option>
                      {bankAccounts.map((account) => <option key={account.id || account.name}>{account.name}</option>)}
                    </select>
                  </label>
                  <label className="sale-order-payment-amount">
                    <span>Amount</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={payment.amount}
                      onChange={(event) => updatePaymentRow(index, "amount", event.target.value)}
                      aria-label={`Payment amount ${index + 1}`}
                    />
                  </label>
                  {paymentRows.length > 1 && (
                    <button
                      type="button"
                      className="sale-order-remove-payment"
                      aria-label={`Remove payment ${index + 1}`}
                      onClick={() => setPaymentRows((current) => current.filter((_, rowIndex) => rowIndex !== index))}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                className="sale-order-add-type"
                onClick={() => setPaymentRows((current) => [...current, { type: "", amount: "" }])}
              >
                <Plus size={15} /> Add Payment type
              </button>
              <label className="sale-order-reference">
                <span>Reference No.</span>
                <input value={paymentReference} onChange={(event) => setPaymentReference(event.target.value)} aria-label="Payment reference number" />
              </label>
              <div className="sale-order-payment-total">
                <span>Total Payment</span>
                <output>{displayAmount(paymentTotal)}</output>
              </div>
              {bankAccountsError && <p className="sale-order-payment-error" role="alert">{bankAccountsError}</p>}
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

      {bankModalOpen && (
        <div className="purchase-bank-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !bankSaving) requestBankClose();
        }}>
          <section className="purchase-bank-dialog" role="dialog" aria-modal="true" aria-labelledby="sale-order-bank-title">
            <header>
              <h2 id="sale-order-bank-title">Add Bank Account</h2>
              <button type="button" aria-label="Close bank account dialog" onClick={requestBankClose} disabled={bankSaving}><X size={20} /></button>
            </header>
            <div className="purchase-bank-form-grid">
              <label>
                <span>Account Display Name <b>*</b></span>
                <input value={bankForm.name} onChange={(event) => updateBankForm("name", event.target.value)} placeholder="Enter Account Display Name" aria-label="Account Display Name" autoFocus />
              </label>
              <label>
                <span>Opening Balance</span>
                <input type="number" value={bankForm.openingBalance} onChange={(event) => updateBankForm("openingBalance", event.target.value)} placeholder="Enter Opening Balance" aria-label="Opening Balance" />
              </label>
              <label>
                <span>As of Date</span>
                <input type="date" value={bankForm.asOfDate} onChange={(event) => updateBankForm("asOfDate", event.target.value)} aria-label="As of Date" />
              </label>
              {showBankFields && (
                <>
                  <label>
                    <span>Account Number</span>
                    <input value={bankForm.accountNumber} onChange={(event) => updateBankForm("accountNumber", event.target.value)} placeholder="Enter Account Number" aria-label="Account Number" />
                  </label>
                  <label>
                    <span>IFSC Code</span>
                    <input value={bankForm.ifscCode} onChange={(event) => updateBankForm("ifscCode", event.target.value)} placeholder="Enter IFSC" aria-label="IFSC Code" />
                  </label>
                  <label>
                    <span>UPI ID for QR Code</span>
                    <input value={bankForm.upiId} onChange={(event) => updateBankForm("upiId", event.target.value)} placeholder="Enter UPI ID" aria-label="UPI ID for QR Code" />
                  </label>
                  <label>
                    <span>Bank Name</span>
                    <BankNameSelect value={bankForm.bankName} onChange={(event) => updateBankForm("bankName", event.target.value)} />
                  </label>
                  <label>
                    <span>Account Holder Name</span>
                    <input value={bankForm.accountHolderName} onChange={(event) => updateBankForm("accountHolderName", event.target.value)} placeholder="Enter Account Holder Name" aria-label="Account Holder Name" />
                  </label>
                </>
              )}
            </div>
            <button type="button" className="purchase-bank-more-fields" onClick={() => setShowBankFields((visible) => !visible)}>
              <Plus size={16} /> {showBankFields ? "Show fewer fields" : "Add more fields"}
            </button>
            <div className="purchase-bank-checks">
              <label><input type="checkbox" checked={bankForm.printOfflineUpiQr} onChange={(event) => updateBankForm("printOfflineUpiQr", event.target.checked)} /> Print offline UPI QR on Invoices (Only UPI, No automatic reconciliation)</label>
              <label><input type="checkbox" checked={bankForm.printBankDetails} onChange={(event) => updateBankForm("printBankDetails", event.target.checked)} /> Print Bank Details on Invoices</label>
            </div>
            {bankError && <p className="purchase-bank-error" role="alert">{bankError}</p>}
            <footer>
              <button type="button" onClick={requestBankClose} disabled={bankSaving}>Cancel</button>
              <button type="button" className="purchase-bank-save" onClick={saveBankAccount} disabled={bankSaving}>
                {bankSaving && <LoadingIndicator label="Saving bank account" />} {bankSaving ? "Saving..." : "Save Details"}
              </button>
            </footer>
          </section>
        </div>
      )}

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
