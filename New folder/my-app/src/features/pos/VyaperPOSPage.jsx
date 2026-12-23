import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarDays,
  ChevronDown,
  ChevronRight,
  FileText,
  Plus,
  Search,
  Settings,
  X,
} from "lucide-react";
import { loadParties, saveParty } from "@/features/parties/partyStorage";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";

const POS_BILLS_KEY = "vyapar-pos-bills";
const units = ["PCS", "BOX", "KG", "GM", "LTR", "MTR"];

function localDateValue(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function AddCustomerModal({ onClose, onSave, error }) {
  const { confirm, dialog } = useConfirmDialog();
  const [form, setForm] = useState({
    name: "",
    phone: "",
    billingAddress: "",
    shippingAddress: "",
  });
  const [sameAsBilling, setSameAsBilling] = useState(true);
  const formRef = useRef(null);
  const requestClose = async () => {
    if (await confirm({
      title: "Close Customer Form?",
      message: "Your unsaved customer details will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) onClose();
  };

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = (event) => {
    event.preventDefault();
    if (!formRef.current.reportValidity()) return;
    onSave({
      ...form,
      shippingAddress: sameAsBilling ? form.billingAddress : form.shippingAddress,
    });
  };

  return (
    <div
      className="pos-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      {dialog}
      <section className="pos-customer-modal" role="dialog" aria-modal="true" aria-labelledby="pos-customer-title">
        <header className="pos-modal-header">
          <h2 id="pos-customer-title">Add Customer</h2>
          <button type="button" onClick={requestClose} aria-label="Close dialog">
            <X size={18} /> <span>[Esc]</span>
          </button>
        </header>
        <form ref={formRef} onSubmit={submit} className="pos-customer-form">
          <div className="pos-customer-fields">
            <label>
              Customer Name<span>*</span>
              <input
                autoFocus
                required
                value={form.name}
                onChange={(event) => update("name", event.target.value)}
                placeholder="Customer Name"
                aria-label="Customer Name"
              />
            </label>
            <label>
              Phone Number
              <input
                type="tel"
                value={form.phone}
                onChange={(event) => update("phone", event.target.value)}
                placeholder="Phone Number"
                aria-label="Phone Number"
              />
            </label>
            <label>
              Billing Address
              <textarea
                value={form.billingAddress}
                onChange={(event) => update("billingAddress", event.target.value)}
                placeholder="Billing Address"
                aria-label="Billing Address"
              />
            </label>
            <label>
              Shipping Address
              <textarea
                value={sameAsBilling ? form.billingAddress : form.shippingAddress}
                onChange={(event) => update("shippingAddress", event.target.value)}
                placeholder="Shipping Address"
                aria-label="Shipping Address"
                disabled={sameAsBilling}
              />
              <span className="pos-same-address">
                <input
                  type="checkbox"
                  checked={sameAsBilling}
                  onChange={(event) => setSameAsBilling(event.target.checked)}
                />
                Same as billing address
              </span>
            </label>
          </div>
          {error && <p className="pos-error" role="alert">{error}</p>}
          <footer className="pos-modal-actions">
            <button type="submit" className="pos-primary-button" disabled={!form.name.trim()}>
              Save
            </button>
            <button type="button" className="pos-secondary-button" onClick={requestClose}>
              Cancel
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function PosActionDialog({ action, value, onChange, onSave, onClose, totals }) {
  const { confirm, dialog } = useConfirmDialog();
  const labels = {
    quantity: "Change Quantity [F2]",
    itemDiscount: "Item Discount [F3]",
    charges: "Additional Charges [F8]",
    billDiscount: "Bill Discount [F9]",
    loyalty: "Loyalty Points [F10]",
    remarks: "Remarks [F12]",
    payment: "Other/Credit Payments [Ctrl+M]",
  };
  const requestClose = async () => {
    if (await confirm({
      title: "Close Form?",
      message: "Your unsaved changes will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) onClose();
  };

  return (
    <div className="pos-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) requestClose();
    }}>
      {dialog}
      <section className="pos-action-modal" role="dialog" aria-modal="true" aria-labelledby="pos-action-title">
        <header className="pos-modal-header">
          <h2 id="pos-action-title">{action === "breakup" ? "Full Breakup [Ctrl+F]" : labels[action]}</h2>
          <button type="button" onClick={requestClose} aria-label="Close dialog"><X size={19} /></button>
        </header>
        {action === "breakup" ? (
          <div className="pos-breakup">
            <p><span>Items total</span><strong>{formatCurrency(totals.items)}</strong></p>
            <p><span>Additional charges</span><strong>{formatCurrency(totals.charges)}</strong></p>
            <p><span>Discount</span><strong>- {formatCurrency(totals.discount)}</strong></p>
            <p className="pos-breakup-total"><span>Total</span><strong>{formatCurrency(totals.total)}</strong></p>
            <button type="button" className="pos-primary-button" onClick={onClose}>Done</button>
          </div>
        ) : (
          <form className="pos-action-form" onSubmit={(event) => { event.preventDefault(); onSave(); }}>
            <label>
              {action === "remarks" ? "Enter remarks" : action === "payment" ? "Amount received" : "Amount"}
              {action === "remarks" ? (
                <textarea autoFocus value={value} onChange={(event) => onChange(event.target.value)} />
              ) : (
                <input
                  autoFocus
                  type="number"
                  min="0"
                  step="0.01"
                  value={value}
                  onChange={(event) => onChange(event.target.value)}
                />
              )}
            </label>
            <footer className="pos-modal-actions">
              <button type="submit" className="pos-primary-button">Save</button>
              <button type="button" className="pos-secondary-button" onClick={requestClose}>Cancel</button>
            </footer>
          </form>
        )}
      </section>
    </div>
  );
}

export default function VyaperPOSPage() {
  const { confirm, dialog } = useConfirmDialog();
  const navigate = useNavigate();
  const [billNumber, setBillNumber] = useState(1);
  const [billDate, setBillDate] = useState(localDateValue());
  const [itemQuery, setItemQuery] = useState("");
  const [rows, setRows] = useState([]);
  const [selectedRowIndex, setSelectedRowIndex] = useState(-1);
  const [partyState, setPartyState] = useState(() => {
    try {
      return { parties: loadParties(), error: "" };
    } catch (loadError) {
      return { parties: [], error: loadError.message };
    }
  });
  const [customerQuery, setCustomerQuery] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [customerModalError, setCustomerModalError] = useState("");
  const requestClose = async () => {
    if (await confirm({
      title: "Close POS?",
      message: "Your unsaved bill will be lost.",
      confirmLabel: "Discard bill",
      destructive: true,
    })) navigate("/sale-invoice");
  };
  const [paymentMode, setPaymentMode] = useState("Cash");
  const [amountReceived, setAmountReceived] = useState("");
  const [additionalCharges, setAdditionalCharges] = useState(0);
  const [billDiscount, setBillDiscount] = useState(0);
  const [loyaltyPoints, setLoyaltyPoints] = useState(0);
  const [remarks, setRemarks] = useState("");
  const [actionModal, setActionModal] = useState("");
  const [actionValue, setActionValue] = useState("");
  const [message, setMessage] = useState("");
  const itemSearchRef = useRef(null);
  const customerSearchRef = useRef(null);
  const unitRefs = useRef({});

  const itemAmounts = rows.map((row) => {
    const base = (Number(row.quantity) || 0) * (Number(row.price) || 0);
    const discounted = Math.max(0, base - (Number(row.discount) || 0));
    const tax = discounted * ((Number(row.taxRate) || 0) / 100);
    return { base, tax, total: discounted + tax };
  });
  const totals = useMemo(() => {
    const items = itemAmounts.reduce((sum, item) => sum + item.base, 0);
    const taxes = itemAmounts.reduce((sum, item) => sum + item.tax, 0);
    const itemDiscount = rows.reduce((sum, row) => sum + (Number(row.discount) || 0), 0);
    const discount = itemDiscount + (Number(billDiscount) || 0);
    return {
      items,
      taxes,
      discount,
      charges: Number(additionalCharges) || 0,
      total: Math.max(0, items + taxes + (Number(additionalCharges) || 0) - discount),
      quantity: rows.reduce((sum, row) => sum + (Number(row.quantity) || 0), 0),
    };
  }, [additionalCharges, billDiscount, itemAmounts, rows]);
  const returnAmount = Math.max(0, (Number(amountReceived) || 0) - totals.total);
  const matchingCustomers = partyState.parties.filter((party) => {
    const query = customerQuery.trim().toLowerCase();
    return !query ||
      party.name.toLowerCase().includes(query) ||
      (party.phone || "").toLowerCase().includes(query);
  });

  const addItem = useCallback(() => {
    const name = itemQuery.trim();
    if (!name) return;
    const row = {
      id: `${Date.now()}-${rows.length}`,
      itemCode: "",
      itemName: name,
      quantity: "1",
      unit: "PCS",
      price: "",
      taxRate: "0",
      expiry: "",
      discount: "0",
    };
    setRows((current) => [...current, row]);
    setSelectedRowIndex(rows.length);
    setItemQuery("");
    setMessage("");
  }, [itemQuery, rows.length]);

  const startNewBill = useCallback(() => {
    setBillNumber((current) => current + 1);
    setBillDate(localDateValue());
    setRows([]);
    setSelectedRowIndex(-1);
    setSelectedCustomer(null);
    setCustomerQuery("");
    setPaymentMode("Cash");
    setAmountReceived("");
    setAdditionalCharges(0);
    setBillDiscount(0);
    setLoyaltyPoints(0);
    setRemarks("");
    setMessage("");
    setTimeout(() => itemSearchRef.current?.focus(), 0);
  }, []);

  const saveBill = useCallback(() => {
    if (!selectedCustomer) {
      setMessage("Select a customer before saving the bill.");
      return false;
    }
    if (!rows.length) {
      setMessage("Add at least one item before saving the bill.");
      return false;
    }
    let existingBills;
    try {
      existingBills = JSON.parse(window.localStorage.getItem(POS_BILLS_KEY) || "[]");
      if (!Array.isArray(existingBills)) throw new Error("Saved bills are invalid.");
      const bill = {
        id: `pos-${Date.now()}`,
        number: billNumber,
        date: billDate,
        customer: selectedCustomer.name,
        phone: selectedCustomer.phone || "",
        items: rows,
        total: totals.total,
        received: Number(amountReceived) || 0,
        paymentMode,
        remarks,
      };
      window.localStorage.setItem(POS_BILLS_KEY, JSON.stringify([bill, ...existingBills]));
      setMessage(`Bill #${billNumber} saved.`);
      return true;
    } catch {
      setMessage("The bill could not be saved. Check this browser's storage and try again.");
      return false;
    }
  }, [amountReceived, billDate, billNumber, paymentMode, remarks, rows, selectedCustomer, totals.total]);

  const openAction = useCallback((action) => {
    if ((action === "quantity" || action === "itemDiscount") && selectedRowIndex < 0) {
      setMessage("Add or select an item first.");
      return;
    }
    const row = rows[selectedRowIndex];
    const value = action === "quantity"
      ? row?.quantity || ""
      : action === "itemDiscount"
        ? row?.discount || "0"
        : action === "charges"
          ? String(additionalCharges || "")
          : action === "billDiscount"
            ? String(billDiscount || "")
            : action === "loyalty"
              ? String(loyaltyPoints || "")
              : action === "remarks"
                ? remarks
                : action === "payment"
                  ? String(amountReceived || "")
                  : "";
    setActionValue(value);
    setActionModal(action);
  }, [additionalCharges, amountReceived, billDiscount, loyaltyPoints, remarks, rows, selectedRowIndex]);

  const saveAction = () => {
    if (actionModal === "quantity" || actionModal === "itemDiscount") {
      const key = actionModal === "quantity" ? "quantity" : "discount";
      setRows((current) => current.map((row, index) =>
        index === selectedRowIndex ? { ...row, [key]: actionValue } : row,
      ));
    } else if (actionModal === "charges") {
      setAdditionalCharges(Number(actionValue) || 0);
    } else if (actionModal === "billDiscount") {
      setBillDiscount(Number(actionValue) || 0);
    } else if (actionModal === "loyalty") {
      setLoyaltyPoints(Number(actionValue) || 0);
    } else if (actionModal === "remarks") {
      setRemarks(actionValue);
    } else if (actionModal === "payment") {
      setAmountReceived(actionValue);
    }
    setActionModal("");
    setMessage("");
  };

  const saveCustomer = (customer) => {
    try {
      const result = saveParty({
        ...customer,
        gstType: "Unregistered/Consumer",
        state: "",
        email: "",
      });
      setPartyState({ parties: result.parties, error: "" });
      setSelectedCustomer(result.newParty);
      setCustomerQuery(result.newParty.name);
      setCustomerModalError("");
      setCustomerModalOpen(false);
      setMessage("");
    } catch (saveError) {
      setCustomerModalError(saveError.message);
    }
  };

  const handleKeyDown = useCallback((event) => {
    const key = event.key.toLowerCase();
    const control = event.ctrlKey || event.metaKey;

    if (event.key === "Escape") {
      if (customerModalOpen) {
        setCustomerModalOpen(false);
      } else if (actionModal) {
        setActionModal("");
      } else if (customerDropdownOpen) {
        setCustomerDropdownOpen(false);
      }
      return;
    }
    if (control && key === "t") {
      event.preventDefault();
      startNewBill();
    } else if (control && key === "w") {
      event.preventDefault();
      navigate("/sale-invoice");
    } else if (control && key === "d") {
      event.preventDefault();
      setCustomerModalError("");
      setCustomerModalOpen(true);
      setCustomerDropdownOpen(false);
    } else if (control && key === "f") {
      event.preventDefault();
      setActionModal("breakup");
    } else if (control && key === "p") {
      event.preventDefault();
      if (saveBill()) window.print();
    } else if (control && key === "m") {
      event.preventDefault();
      openAction("payment");
    } else if (event.key === "F1") {
      event.preventDefault();
      itemSearchRef.current?.focus();
    } else if (event.key === "F11") {
      event.preventDefault();
      setCustomerDropdownOpen(true);
      customerSearchRef.current?.focus();
    } else if (event.key === "F2") {
      event.preventDefault();
      openAction("quantity");
    } else if (event.key === "F3") {
      event.preventDefault();
      openAction("itemDiscount");
    } else if (event.key === "F4") {
      event.preventDefault();
      if (selectedRowIndex >= 0) {
        setRows((current) => current.filter((_, index) => index !== selectedRowIndex));
        setSelectedRowIndex(-1);
        setMessage("");
      } else {
        setMessage("Select an item to remove.");
      }
    } else if (event.key === "F6") {
      event.preventDefault();
      if (selectedRowIndex >= 0) unitRefs.current[selectedRowIndex]?.focus();
      else setMessage("Add or select an item first.");
    } else if (event.key === "F8") {
      event.preventDefault();
      openAction("charges");
    } else if (event.key === "F9") {
      event.preventDefault();
      openAction("billDiscount");
    } else if (event.key === "F10") {
      event.preventDefault();
      openAction("loyalty");
    } else if (event.key === "F12") {
      event.preventDefault();
      openAction("remarks");
    }
  }, [actionModal, customerDropdownOpen, customerModalOpen, navigate, openAction, saveBill, selectedRowIndex, startNewBill]);

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  return (
    <section className="pos-page">
      {dialog}
      <header className="pos-tabs">
        <button type="button" className="pos-bill-tab" title="Close bill [Ctrl+W]" onClick={requestClose}>
          #{billNumber} <span>Ctrl+W</span><X size={14} />
        </button>
        <button type="button" className="pos-new-bill" onClick={startNewBill}>
          <Plus size={16} /> New Bill [Ctrl+T]
        </button>
        <div className="pos-window-actions">
          <button type="button" aria-label="POS settings"><Settings size={17} /></button>
          <button type="button" aria-label="Minimize POS">−</button>
          <button type="button" aria-label="Close POS" onClick={requestClose}><X size={18} /></button>
        </div>
      </header>

      <section className="pos-workspace">
        <div className="pos-left-column">
          <label className="pos-item-search">
            <input
              ref={itemSearchRef}
              value={itemQuery}
              onChange={(event) => setItemQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addItem();
                }
              }}
              placeholder="Scan or search by item code, model no or item name [F1]"
              aria-label="Search items"
            />
            <Search size={19} />
          </label>
          <div className="pos-item-table-scroll">
            <table className="pos-item-table">
              <thead>
                <tr>
                  <th>#</th><th>Item Code</th><th>Item Name</th><th>Qty</th><th>Unit</th>
                  <th>Price/Unit (₹)<small>Without Tax</small></th><th>Tax Applied (₹)</th>
                  <th>Exp. Date</th><th>Total (₹)</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr
                    className={selectedRowIndex === index ? "selected" : ""}
                    key={row.id}
                    onClick={() => setSelectedRowIndex(index)}
                  >
                    <td>{index + 1}</td>
                    <td><input aria-label={`Item code ${index + 1}`} value={row.itemCode} onChange={(event) => setRows((current) => current.map((item, rowIndex) => rowIndex === index ? { ...item, itemCode: event.target.value } : item))} /></td>
                    <td><input aria-label={`Item name ${index + 1}`} value={row.itemName} onChange={(event) => setRows((current) => current.map((item, rowIndex) => rowIndex === index ? { ...item, itemName: event.target.value } : item))} /></td>
                    <td><input aria-label={`Quantity ${index + 1}`} type="number" min="0" value={row.quantity} onChange={(event) => setRows((current) => current.map((item, rowIndex) => rowIndex === index ? { ...item, quantity: event.target.value } : item))} /></td>
                    <td>
                      <select ref={(element) => { unitRefs.current[index] = element; }} aria-label={`Unit ${index + 1}`} value={row.unit} onChange={(event) => setRows((current) => current.map((item, rowIndex) => rowIndex === index ? { ...item, unit: event.target.value } : item))}>
                        {units.map((unit) => <option key={unit}>{unit}</option>)}
                      </select>
                    </td>
                    <td><input aria-label={`Price per unit ${index + 1}`} type="number" min="0" step="0.01" value={row.price} onChange={(event) => setRows((current) => current.map((item, rowIndex) => rowIndex === index ? { ...item, price: event.target.value } : item))} /></td>
                    <td>{formatCurrency(itemAmounts[index].tax)}</td>
                    <td><input aria-label={`Expiry date ${index + 1}`} type="date" value={row.expiry} onChange={(event) => setRows((current) => current.map((item, rowIndex) => rowIndex === index ? { ...item, expiry: event.target.value } : item))} /></td>
                    <td>{formatCurrency(itemAmounts[index].total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pos-left-actions">
            <button type="button" onClick={() => openAction("quantity")}>Change Quantity [F2]</button>
            <button type="button" onClick={() => openAction("itemDiscount")}>Item Discount [F3]</button>
            <button type="button" onClick={() => {
              if (selectedRowIndex < 0) setMessage("Select an item to remove.");
              else {
                setRows((current) => current.filter((_, index) => index !== selectedRowIndex));
                setSelectedRowIndex(-1);
              }
            }}>Remove Item [F4]</button>
            <button type="button" onClick={() => selectedRowIndex >= 0 ? unitRefs.current[selectedRowIndex]?.focus() : setMessage("Add or select an item first.")}>Change Unit [F6]</button>
            <button type="button" onClick={() => openAction("charges")}>Additional Charges [F8]</button>
            <button type="button" onClick={() => openAction("billDiscount")}>Bill Discount [F9]</button>
            <button type="button" onClick={() => openAction("loyalty")}>Loyalty Points [F10]</button>
            <button type="button" onClick={() => openAction("remarks")}>Remarks [F12]</button>
          </div>
        </div>

        <aside className="pos-right-column">
          <div className="pos-customer-panel">
            <label className="pos-date-field">
              <input aria-label="Bill date" type="date" value={billDate} onChange={(event) => setBillDate(event.target.value)} />
              <CalendarDays size={16} />
            </label>
            <div className="pos-customer-picker">
              <label className="pos-customer-search">
                <input
                  ref={customerSearchRef}
                  value={customerQuery}
                  onFocus={() => setCustomerDropdownOpen(true)}
                  onChange={(event) => {
                    setCustomerQuery(event.target.value);
                    setSelectedCustomer(null);
                    setCustomerDropdownOpen(true);
                  }}
                  placeholder="Search for a customer by name, phone number [F11]"
                  aria-label="Search customers"
                />
                <ChevronDown size={16} />
              </label>
              {customerDropdownOpen && (
                <div className="pos-customer-dropdown">
                  <div className="pos-customer-list-heading"><span>Name</span><span>Phone Number</span></div>
                  {matchingCustomers.map((party) => (
                    <button
                      type="button"
                      className="pos-customer-option"
                      key={party.id}
                      onClick={() => {
                        setSelectedCustomer(party);
                        setCustomerQuery(party.name);
                        setCustomerDropdownOpen(false);
                      }}
                    >
                      <span>{party.name}</span><span>{party.phone || "—"}</span>
                    </button>
                  ))}
                  {partyState.error && <p className="pos-error">{partyState.error}</p>}
                  <button
                    type="button"
                    className="pos-add-customer"
                    onClick={() => {
                      setCustomerModalError("");
                      setCustomerModalOpen(true);
                      setCustomerDropdownOpen(false);
                    }}
                  >
                    Add Customer [Ctrl+D]
                  </button>
                </div>
              )}
            </div>
          </div>

          <button type="button" className="pos-total-card" onClick={() => setActionModal("breakup")}>
            <span className="pos-total-icon"><FileText size={18} /></span>
            <span className="pos-total-copy">
              <strong>Total {formatCurrency(totals.total)}</strong>
              <small>Items: {rows.length}, Quantity: {totals.quantity}</small>
            </span>
            <span className="pos-breakup-link">Full Breakup<br />[Ctrl+F]</span>
            <ChevronRight size={19} />
          </button>

          <section className="pos-payment-panel">
            <label>
              Payment Mode
              <span className="pos-select-wrap">
                <select value={paymentMode} onChange={(event) => setPaymentMode(event.target.value)} aria-label="Payment Mode">
                  {["Cash", "UPI", "Card", "Bank Transfer", "Credit"].map((mode) => <option key={mode}>{mode}</option>)}
                </select>
                <ChevronDown size={15} />
              </span>
            </label>
            <label>
              Amount Received
              <span className="pos-received-input">
                <span>₹</span>
                <input type="number" min="0" step="0.01" value={amountReceived} onChange={(event) => setAmountReceived(event.target.value)} aria-label="Amount received" />
              </span>
            </label>
          </section>

          <div className="pos-change-line">
            <strong>Change to Return:</strong><strong>{formatCurrency(returnAmount)}</strong>
          </div>
        </aside>
      </section>

      <footer className="pos-footer">
        <div className="pos-footer-left">
          <span>Total Amount: <strong>{formatCurrency(totals.total)}</strong></span>
          {message && <span className="pos-message" role="status">{message}</span>}
        </div>
        <div className="pos-footer-right">
          <button type="button" className="pos-save-print" onClick={() => { if (saveBill()) window.print(); }}>
            Save &amp; Print Bill [Ctrl+P]
          </button>
          <button type="button" onClick={() => openAction("payment")}>Other/Credit Payments [Ctrl+M]</button>
        </div>
      </footer>

      {customerModalOpen && (
        <AddCustomerModal
          onClose={() => setCustomerModalOpen(false)}
          onSave={saveCustomer}
          error={customerModalError}
        />
      )}
      {actionModal && (
        <PosActionDialog
          action={actionModal}
          value={actionValue}
          onChange={setActionValue}
          onSave={saveAction}
          onClose={() => setActionModal("")}
          totals={totals}
        />
      )}
      <span className="pos-shortcut-hint" aria-live="polite">
        {loyaltyPoints > 0 ? `Loyalty points: ${loyaltyPoints}` : ""}
        {remarks ? ` Remarks: ${remarks}` : ""}
      </span>
    </section>
  );
}
