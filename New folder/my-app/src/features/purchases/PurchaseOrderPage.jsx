import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarDays,
  ChevronDown,
  ClipboardList,
  FileText,
  Image,
  Plus,
  ReceiptText,
  Search,
  Settings,
  ShoppingCart,
  X,
} from "lucide-react";
import SystemCalculatorButton from "@/shared/components/SystemCalculatorButton";
import { BankNameSelect } from "@/shared/components/BankNameSelect";
import { PartyModal } from "@/features/parties/PartiesPage";
import { initialParties, loadParties, saveParty as savePartyRecord } from "@/features/parties/partyStorage";
import { notify } from "@/shared/notifications/toastQueue";
import { shareViaDevice, shareViaEmail, shareViaWhatsApp } from "@/shared/utils/sharing";
import { useItemCategories } from "@/features/items/useItemCategories";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";

const STORAGE_KEY = "vyapar-purchase-orders";
const taxRates = ["0", "0.25", "3", "5", "12", "18", "28", "40"];

function localDateValue(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function readOrders() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return { orders: [], error: "" };
    const orders = JSON.parse(stored);
    if (!Array.isArray(orders)) throw new Error("Saved purchase order data is invalid.");
    return { orders, error: "" };
  } catch {
    return { orders: [], error: "Purchase orders could not be loaded from this browser." };
  }
}

function getNextOrderNumber(orders) {
  return String(orders.reduce(
    (largest, order) => Math.max(largest, Number(order.number) || 0),
    0,
  ) + 1);
}

function makeOrderRow() {
  return { category: "ALL", item: "", hsn: "", expiry: "", qty: "", unit: "NONE", price: "", tax: "0" };
}

function calculateRow(row) {
  const subtotal = (Number(row.qty) || 0) * (Number(row.price) || 0);
  const tax = subtotal * ((Number(row.tax) || 0) / 100);
  return { tax, total: subtotal + tax };
}

function displayAmount(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function loadPartyState() {
  try {
    return { parties: loadParties(), error: "" };
  } catch (error) {
    return { parties: initialParties, error: error.message };
  }
}

export default function PurchaseOrderPage() {
  const navigate = useNavigate();
  const [stored] = useState(readOrders);

  return (
    <section className="purchase-orders-page">
      <header className="purchase-orders-tab-heading">
        <h1>ORDERS</h1>
      </header>
      <div className="purchase-orders-panel">
        {stored.error && <p className="purchase-orders-error" role="alert">{stored.error}</p>}
        {stored.orders.length === 0 ? (
          <div className="purchase-orders-empty">
            <span className="purchase-order-empty-art" aria-hidden="true">
              <ShoppingCart size={112} strokeWidth={2.2} />
              <ReceiptText size={53} strokeWidth={1.5} />
            </span>
            <p>Make &amp; share purchase orders with your parties &amp; convert them to purchase bill instantly.</p>
            <button type="button" className="purchase-order-first-button" onClick={() => navigate("/purchase-order/add")}>
              Add Your First Purchase Order
            </button>
          </div>
        ) : (
          <div className="purchase-orders-list">
            <header>
              <h2>Purchase Orders</h2>
              <button type="button" className="purchase-order-first-button" onClick={() => navigate("/purchase-order/add")}>
                <Plus size={16} /> Add Purchase Order
              </button>
            </header>
            {stored.orders.map((order) => (
              <article key={order.id} className="purchase-order-list-row">
                <div>
                  <strong>Purchase Order #{order.number}</strong>
                  <span>{order.party} · {order.orderDate} · Due {order.dueDate}</span>
                </div>
                <strong>{displayAmount(order.total)}</strong>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function PurchaseOrderForm() {
  const navigate = useNavigate();
  const stored = useMemo(() => readOrders(), []);
  const [partyState, setPartyState] = useState(loadPartyState);
  const [party, setParty] = useState("");
  const [phone, setPhone] = useState("");
  const [partyQuery, setPartyQuery] = useState("");
  const [partyMenuOpen, setPartyMenuOpen] = useState(false);
  const [partyModalOpen, setPartyModalOpen] = useState(false);
  const [partyModalError, setPartyModalError] = useState("");
  const [orderDate, setOrderDate] = useState(localDateValue());
  const [dueDate, setDueDate] = useState(localDateValue());
  const [stateOfSupply, setStateOfSupply] = useState("");
  const [rows, setRows] = useState([makeOrderRow(), makeOrderRow()]);
  const [paymentType, setPaymentType] = useState("Cash");
  const [paymentMenuOpen, setPaymentMenuOpen] = useState(false);
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [showBankFields, setShowBankFields] = useState(false);
  const [bankError, setBankError] = useState("");
  const [bankForm, setBankForm] = useState(() => ({
    name: "",
    openingBalance: "",
    asOfDate: localDateValue(),
    accountNumber: "",
    ifscCode: "",
    upiId: "",
    bankName: "",
    accountHolderName: "",
    printOfflineUpiQr: false,
    printBankDetails: false,
  }));
  const [description, setDescription] = useState("");
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const [terms, setTerms] = useState("");
  const [termsOpen, setTermsOpen] = useState(false);
  const [roundOffEnabled, setRoundOffEnabled] = useState(true);
  const [roundOffValue, setRoundOffValue] = useState("");
  const [error, setError] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const { confirm, dialog } = useConfirmDialog();
  const requestClose = async () => {
    if (await confirm({
      title: "Close Purchase Order?",
      message: "Your unsaved purchase order changes will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) {
      navigate("/purchase-order");
    }
  };
  const requestBankClose = async () => {
    if (await confirm({
      title: "Close Bank Account Form?",
      message: "Your unsaved bank account details will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) setBankModalOpen(false);
  };
  const itemCategoryNames = useItemCategories(rows, setError);
  const orderNumber = getNextOrderNumber(stored.orders);
  const bankAccounts = partyState.parties.filter((savedParty) => savedParty.accountType === "Bank A/C");
  const filteredParties = partyState.parties.filter((savedParty) =>
    `${savedParty.name} ${savedParty.phone || ""}`.toLowerCase().includes(partyQuery.toLowerCase()),
  );
  const rowTotals = rows.map(calculateRow);
  const subtotal = rowTotals.reduce((sum, row) => sum + row.total, 0);
  const quantityTotal = rows.reduce((sum, row) => sum + (Number(row.qty) || 0), 0);
  const total = Math.max(0, subtotal + (roundOffEnabled ? Number(roundOffValue) || 0 : 0));
  const shareTitle = `Purchase Order #${orderNumber}`;
  const shareMessage = `${shareTitle}\nParty: ${party.trim() || "Not selected"}\nTotal: ${displayAmount(total)}`;

  const updateRow = (index, key, value) => {
    setRows((current) => current.map((row, rowIndex) => (
      rowIndex === index ? { ...row, [key]: value } : row
    )));
  };

  const shareOrder = async () => {
    setShareOpen(false);
    try {
      await shareViaDevice(shareTitle, shareMessage);
    } catch (error) {
      if (error.name !== "AbortError") notify("Could not share purchase order", error.message);
    }
  };

  const updateBankForm = (key, value) => {
    setBankForm((current) => ({ ...current, [key]: value }));
  };

  const saveParty = (newParty, keepOpen) => {
    try {
      const result = savePartyRecord(newParty);
      setPartyState({ parties: result.parties, error: "" });
      setParty(result.newParty.name);
      setPhone(result.newParty.phone || "");
      setPartyQuery("");
      setPartyModalError("");
      if (!keepOpen) setPartyModalOpen(false);
      return true;
    } catch (saveError) {
      setPartyModalError(saveError.message);
      return false;
    }
  };

  const saveBankAccount = () => {
    if (!bankForm.name.trim()) {
      setBankError("Enter an account display name.");
      return;
    }
    try {
      const result = savePartyRecord({
        name: bankForm.name.trim(),
        accountType: "Bank A/C",
        openingBalance: bankForm.openingBalance,
        balanceAsOf: bankForm.asOfDate,
        accountNumber: bankForm.accountNumber.trim(),
        ifscCode: bankForm.ifscCode.trim(),
        upiId: bankForm.upiId.trim(),
        bankName: bankForm.bankName.trim(),
        accountHolderName: bankForm.accountHolderName.trim(),
        printOfflineUpiQr: bankForm.printOfflineUpiQr,
        printBankDetails: bankForm.printBankDetails,
      });
      setPartyState({ parties: result.parties, error: "" });
      setPaymentType(result.newParty.name);
      setBankError("");
      setBankModalOpen(false);
      setBankForm({
        name: "",
        openingBalance: "",
        asOfDate: localDateValue(),
        accountNumber: "",
        ifscCode: "",
        upiId: "",
        bankName: "",
        accountHolderName: "",
        printOfflineUpiQr: false,
        printBankDetails: false,
      });
      setShowBankFields(false);
    } catch (saveError) {
      setBankError(saveError.message);
    }
  };

  const saveOrder = () => {
    if (stored.error) {
      setError(stored.error);
      return;
    }
    if (partyState.error) {
      setError(partyState.error);
      return;
    }
    if (!party.trim()) {
      setError("Select or add a party before saving this purchase order.");
      return;
    }
    const orderItems = rows.filter((row) => row.item.trim() && Number(row.qty) > 0);
    if (orderItems.length === 0) {
      setError("Add at least one item with a quantity greater than zero.");
      return;
    }
    const order = {
      id: `purchase-order-${orderNumber}`,
      number: orderNumber,
      party: party.trim(),
      phone,
      orderDate,
      dueDate,
      stateOfSupply,
      paymentType,
      description: description.trim(),
      terms: terms.trim(),
      items: orderItems,
      total,
      firm: "My Firm",
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify([order, ...stored.orders]));
      notify("Purchase Order saved", `Purchase Order #${orderNumber} was saved successfully.`);
      navigate("/purchase-order");
    } catch {
      setError("The purchase order could not be saved to this browser. Check available storage and try again.");
    }
  };

  return (
    <section className="purchase-order-entry-page">
      {dialog}
      <header className="purchase-order-entry-tabs">
        <button type="button" className="purchase-order-entry-tab" onClick={requestClose}>
          Purchase Order #{orderNumber} <X size={15} />
        </button>
        <span className="purchase-order-new-tab" aria-hidden="true"><Plus size={16} /></span>
        <div className="purchase-order-entry-tools">
          <SystemCalculatorButton label="Open calculator" />
          <button type="button" aria-label="Purchase order settings"><Settings size={19} /></button>
          <button type="button" aria-label="Close purchase order" onClick={requestClose}><X size={20} /></button>
        </div>
      </header>
      <header className="purchase-order-entry-heading">
        <h1>Purchase Order</h1>
      </header>

      <div className="purchase-order-details">
        <div className="purchase-order-party-area">
          <div className="purchase-order-party-picker">
            <label>
              <span>Party <b>*</b></span>
              <input
                value={partyQuery || party}
                onChange={(event) => {
                  setPartyQuery(event.target.value);
                  setParty("");
                  setPartyMenuOpen(true);
                }}
                onFocus={() => setPartyMenuOpen(true)}
                placeholder="Search by Name/Phone *"
                aria-label="Search by Name/Phone"
                aria-expanded={partyMenuOpen}
                aria-haspopup="listbox"
              />
              <button type="button" aria-label="Choose party" onClick={() => setPartyMenuOpen((open) => !open)}>
                <ChevronDown size={17} />
              </button>
            </label>
            {partyMenuOpen && (
              <div className="purchase-order-party-menu" role="listbox" aria-label="Parties">
                <button
                  type="button"
                  className="purchase-order-add-party"
                  onClick={() => {
                    setPartyMenuOpen(false);
                    setPartyModalError(partyState.error);
                    setPartyModalOpen(true);
                  }}
                >
                  <Plus size={15} /> Add Party
                </button>
                {filteredParties.map((savedParty) => (
                  <button
                    key={savedParty.id}
                    type="button"
                    role="option"
                    aria-selected={party === savedParty.name}
                    onClick={() => {
                      setParty(savedParty.name);
                      setPhone(savedParty.phone || "");
                      setPartyQuery("");
                      setPartyMenuOpen(false);
                    }}
                  >
                    {savedParty.name}{savedParty.phone ? ` · ${savedParty.phone}` : ""}
                  </button>
                ))}
              </div>
            )}
          </div>
          <input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Phone No." aria-label="Phone number" />
          {partyState.error && <p role="alert">{partyState.error}</p>}
        </div>
        <div className="purchase-order-date-fields">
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
              <option>Madhya Pradesh</option>
              <option>Delhi</option>
              <option>Haryana</option>
              <option>Maharashtra</option>
              <option>Rajasthan</option>
              <option>Uttar Pradesh</option>
            </select>
            <ChevronDown size={15} />
          </label>
        </div>
      </div>

      <div className="purchase-order-table-scroll">
        <table className="purchase-order-table">
          <thead>
            <tr>
              <th className="purchase-order-row-number">#</th>
              <th>Category</th>
              <th className="purchase-order-item-heading">Item</th>
              <th>HSN Code</th>
              <th>Exp. Date</th>
              <th>Qty</th>
              <th>Unit</th>
              <th>Price/Unit <small>Without Tax</small></th>
              <th>Tax <small>%</small></th>
              <th>Tax Amount</th>
              <th>Amount</th>
              <th className="purchase-order-row-add">
                <button type="button" aria-label="Add item row" onClick={() => setRows((current) => [...current, makeOrderRow()])}><Plus size={19} /></button>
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
                    <option value="0">Select</option>
                    {taxRates.map((rate) => <option key={rate} value={rate}>{rate}%</option>)}
                  </select>
                </td>
                <td>{displayAmount(rowTotals[index].tax)}</td>
                <td>{displayAmount(rowTotals[index].total)}</td>
                <td>
                  {rows.length > 1 && <button type="button" className="purchase-order-remove-row" aria-label={`Remove row ${index + 1}`} onClick={() => setRows((current) => current.filter((_, rowIndex) => rowIndex !== index))}><X size={15} /></button>}
                </td>
              </tr>
            ))}
            <tr className="purchase-order-total-row">
              <td colSpan="5"><button type="button" onClick={() => setRows((current) => [...current, makeOrderRow()])}>ADD ROW</button><strong>TOTAL</strong></td>
              <td>{quantityTotal}</td>
              <td />
              <td />
              <td />
              <td>{displayAmount(rowTotals.reduce((sum, row) => sum + row.tax, 0))}</td>
              <td>{displayAmount(total)}</td>
              <td />
            </tr>
          </tbody>
        </table>
      </div>

      <div className="purchase-order-summary">
        <div className="purchase-order-extra-actions">
          <button type="button" onClick={() => setTermsOpen((open) => !open)}><ClipboardList size={17} /> ADD TERMS &amp; CONDITIONS</button>
          {termsOpen && <textarea value={terms} onChange={(event) => setTerms(event.target.value)} placeholder="Enter terms and conditions" aria-label="Terms and conditions" />}
        </div>
        <div className="purchase-order-payment-controls">
          <div className="purchase-order-payment-picker">
            <span>Payment Type</span>
            <button type="button" aria-label="Payment type" aria-expanded={paymentMenuOpen} onClick={() => setPaymentMenuOpen((open) => !open)}>
              {paymentType}<ChevronDown size={16} />
            </button>
            {paymentMenuOpen && (
              <div className="purchase-order-payment-menu" role="listbox" aria-label="Payment types">
                <button type="button" className="purchase-order-add-bank" onClick={() => {
                  setPaymentMenuOpen(false);
                  setBankError("");
                  setBankModalOpen(true);
                }}><Plus size={15} /> Add Bank A/C</button>
                {["Cash", "Cheque", ...bankAccounts.map((account) => account.name)].map((type) => (
                  <button type="button" role="option" aria-selected={paymentType === type} key={type} onClick={() => {
                    setPaymentType(type);
                    setPaymentMenuOpen(false);
                  }}>{type}</button>
                ))}
              </div>
            )}
          </div>
          <button type="button" className="purchase-order-add-type" onClick={() => setPaymentMenuOpen(true)}><Plus size={14} /> Add Payment type</button>
          <button type="button" className="purchase-order-summary-action" onClick={() => setDescriptionOpen((open) => !open)}><FileText size={16} /> ADD DESCRIPTION</button>
          {descriptionOpen && <textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Add a description" aria-label="Purchase order description" />}
          <label className="purchase-order-summary-action purchase-order-upload">
            <Image size={17} /> ADD IMAGE
            <input type="file" accept="image/*" aria-label="Add purchase order image" />
          </label>
        </div>
        <div className="purchase-order-total-controls">
          <label><input type="checkbox" checked={roundOffEnabled} onChange={(event) => setRoundOffEnabled(event.target.checked)} /> Round Off</label>
          <input type="number" value={roundOffValue} onChange={(event) => setRoundOffValue(event.target.value)} aria-label="Round off" disabled={!roundOffEnabled} />
          <strong>Total</strong>
          <output>{displayAmount(total)}</output>
        </div>
      </div>
      {error && <p className="purchase-order-form-error" role="alert">{error}</p>}
      <footer className="purchase-order-entry-footer">
        <div className="purchase-order-share-wrap">
          <button type="button" className="purchase-order-share-button" aria-expanded={shareOpen} onClick={() => setShareOpen((open) => !open)}>Share <ChevronDown size={15} /></button>
          {shareOpen && (
            <div className="purchase-order-share-menu">
              <button type="button" onClick={shareOrder}>Share via device</button>
              <button type="button" onClick={() => { shareViaWhatsApp(shareMessage); setShareOpen(false); }}>Share by WhatsApp</button>
              <button type="button" onClick={() => { shareViaEmail(shareTitle, shareMessage); setShareOpen(false); }}>Share by email</button>
            </div>
          )}
        </div>
        <button type="button" className="purchase-order-save-button" onClick={saveOrder}>Save</button>
      </footer>

      {partyModalOpen && <PartyModal onClose={() => setPartyModalOpen(false)} onSave={saveParty} error={partyModalError} />}
      {bankModalOpen && (
        <div className="purchase-bank-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) requestBankClose();
        }}>
          <section className="purchase-bank-dialog" role="dialog" aria-modal="true" aria-labelledby="purchase-bank-title">
            <header>
              <h2 id="purchase-bank-title">Add Bank Account</h2>
              <button type="button" aria-label="Close bank account dialog" onClick={requestBankClose}><X size={20} /></button>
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
                  <label className="purchase-bank-ifsc">
                    <span>IFSC Code</span>
                    <input value={bankForm.ifscCode} onChange={(event) => updateBankForm("ifscCode", event.target.value)} placeholder="Enter IFSC" aria-label="IFSC Code" />
                    <Search size={16} />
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
              <button type="button" onClick={requestBankClose}>Cancel</button>
              <button type="button" className="purchase-bank-save" onClick={saveBankAccount}>Save Details</button>
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}
