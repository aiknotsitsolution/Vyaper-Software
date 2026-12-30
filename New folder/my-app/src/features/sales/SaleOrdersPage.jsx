import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import SystemCalculatorButton from "@/shared/components/SystemCalculatorButton";
import { BankNameSelect } from "@/shared/components/BankNameSelect";
import { PartyModal } from "@/features/parties/PartiesPage";
import { createParty, listParties } from "@/features/parties/partiesApi";
import { createFinanceRecord, listFinanceRecords } from "@/features/finance/financeApi";
import { useItemCategories } from "@/features/items/useItemCategories";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";
import { LoadingIndicator } from "@/shared/components/LoadingIndicator";
import { notify } from "@/shared/notifications/toastQueue";
import { shareViaEmail, shareViaWhatsApp } from "@/shared/utils/sharing";
import {
  getActiveBusinessId,
  getBusinessDefaultVersion,
  saveActiveBusinessOverride,
} from "@/features/businesses/businessStorage";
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
const SALE_ORDER_TERMS_STORAGE_KEY = "vyapar-sale-order-terms";
const saleOrderTermsApplicationOptions = [
  ["sale-invoice", "Sale Invoice"],
  ["sales-order", "Sale Order"],
  ["delivery-challan", "Delivery Challan"],
  ["estimate-quotation", "Estimation/Quotation"],
  ["purchase-bill", "Purchase Bill"],
  ["purchase-order", "Purchase Order"],
  ["proforma-invoice", "Proforma Invoice"],
];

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

function calculateSizeExpression(value) {
  const factors = String(value || "").split("*").map((factor) => factor.trim());
  if (factors.length < 2 || factors.some((factor) => !/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(factor))) return "";

  const result = factors.reduce((product, factor) => product * Number(factor), 1);
  if (!Number.isFinite(result)) return "";

  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 4 }).format(result);
}

function readSaleOrderTerms() {
  try {
    const stored = window.localStorage.getItem(SALE_ORDER_TERMS_STORAGE_KEY);
    if (!stored) return [];
    const terms = JSON.parse(stored);
    return Array.isArray(terms) ? terms : [];
  } catch {
    return [];
  }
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
    { category: "ALL", code: "", item: "", hsn: "", description: "", expiry: "", discount: "", size: "", qty: "", unit: "NONE", price: "", tax: "0" },
    { category: "ALL", code: "", item: "", hsn: "", description: "", expiry: "", discount: "", size: "", qty: "", unit: "NONE", price: "", tax: "0" },
  ];
}

export function SaleOrderForm() {
  const navigate = useNavigate();
  const businesses = useSelector((state) => state.businesses || []);
  const activeBusinessId = getActiveBusinessId();
  const activeBusiness = businesses.find((entry) => entry.id === activeBusinessId) || businesses[0];
  const [party, setParty] = useState("");
  const [partyId, setPartyId] = useState("");
  const [phone, setPhone] = useState("");
  const [parties, setParties] = useState([]);
  const [partyMenuOpen, setPartyMenuOpen] = useState(false);
  const [partyError, setPartyError] = useState("");
  const [partyModalOpen, setPartyModalOpen] = useState(false);
  const [partyModalError, setPartyModalError] = useState("");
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
  const [columnSettings, setColumnSettings] = useState({
    category: false,
    code: false,
    hsn: false,
    description: false,
    discount: false,
    size: false,
  });
  const [tableSettingsOpen, setTableSettingsOpen] = useState(false);
  const [roundOff, setRoundOff] = useState(true);
  const [roundOffValue, setRoundOffValue] = useState("");
  const [description, setDescription] = useState("");
  const [terms, setTerms] = useState("Thanks for doing business with us!");
  const [termsTitle, setTermsTitle] = useState("Sale Order");
  const [termsOpen, setTermsOpen] = useState(true);
  const [termsMenuOpen, setTermsMenuOpen] = useState(false);
  const [customTerms, setCustomTerms] = useState(readSaleOrderTerms);
  const [termsModalOpen, setTermsModalOpen] = useState(false);
  const [termsDraft, setTermsDraft] = useState({ title: "", content: "" });
  const [termsApplyTo, setTermsApplyTo] = useState(["sales-order"]);
  const [termsModalError, setTermsModalError] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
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
    const subtotal = (Number(row.qty) || 0) * (Number(row.price) || 0)
      * (1 - Math.min(100, Math.max(0, Number(row.discount) || 0)) / 100);
    return subtotal + subtotal * ((Number(row.tax) || 0) / 100);
  });
  const subtotal = rowAmounts.reduce((total, amount) => total + amount, 0);
  const total = roundOff ? Math.round(subtotal + (Number(roundOffValue) || 0)) : subtotal;
  const paymentTotal = paymentRows.reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0);
  const showPaymentOptions = rows.some((row) => row.item.trim());
  const visiblePartyOptions = parties.filter((entry) =>
    `${entry.name || ""} ${entry.phone || ""}`.toLowerCase().includes(party.trim().toLowerCase()),
  );
  const visibleOptionalColumns = Object.entries(columnSettings).filter(([, enabled]) => enabled);
  const shareTitle = "Sale Order";
  const shareMessage = `${shareTitle} #${orderNumber}\nCompany: ${activeBusiness?.name || "Not selected"}\nParty: ${party.trim() || "Not selected"}\nTotal: ${displayAmount(total)}`;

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

  useEffect(() => {
    const controller = new AbortController();
    listParties({}, controller.signal)
      .then((result) => {
        setParties(result.data);
        setPartyError("");
      })
      .catch((loadError) => {
        if (loadError.name !== "AbortError") setPartyError(loadError.message);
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

  const saveNewParty = async (partyForm, keepOpen) => {
    try {
      const savedParty = await createParty({
        ...partyForm,
        additionalFields: partyForm.additionalFields
          .filter((field) => field.enabled && field.name.trim())
          .map(({ name }) => ({ name: name.trim(), value: "" })),
      });
      setParties((current) => [...current, savedParty]);
      setParty(savedParty.name);
      setPartyId(savedParty.id);
      setPhone(savedParty.phone || "");
      setPartyModalError("");
      if (!keepOpen) setPartyModalOpen(false);
      return true;
    } catch (saveError) {
      setPartyModalError(saveError.message || "The party could not be saved.");
      return false;
    }
  };

  const chooseTerms = (title) => {
    setTermsTitle(title);
    if (title === "None") {
      setTerms("");
    } else {
      const savedTerm = customTerms.find((entry) => entry.title === title);
      if (savedTerm) setTerms(savedTerm.content || "");
      else if (title === "Sale Order") setTerms("Thanks for doing business with us!");
    }
    setTermsMenuOpen(false);
  };

  const openTermsModal = () => {
    setTermsDraft({ title: "", content: "" });
    setTermsApplyTo(["sales-order"]);
    setTermsModalError("");
    setTermsMenuOpen(false);
    setTermsModalOpen(true);
  };

  const closeTermsModal = async () => {
    if (await confirm({
      title: "Close Terms Editor?",
      message: "Your unsaved terms changes will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) setTermsModalOpen(false);
  };

  const saveCustomTerms = (event) => {
    event.preventDefault();
    const title = termsDraft.title.trim();
    const content = termsDraft.content.trim();
    if (!title || !content) {
      setTermsModalError("Enter a title and terms before saving.");
      return;
    }
    if (!termsApplyTo.length) {
      setTermsModalError("Select at least one document type.");
      return;
    }
    const nextTerms = [...customTerms, { title, content, appliesTo: termsApplyTo }];
    try {
      window.localStorage.setItem(SALE_ORDER_TERMS_STORAGE_KEY, JSON.stringify(nextTerms));
      setCustomTerms(nextTerms);
      setTermsTitle(title);
      setTerms(content);
      setTermsModalOpen(false);
      setTermsModalError("");
    } catch {
      setTermsModalError("The terms could not be saved to this browser.");
    }
  };

  const shareOrder = async () => {
    setShareOpen(false);
    if (!navigator.share) {
      notify("Sharing is not supported", "Use WhatsApp or email to share this sale order.");
      return;
    }
    try {
      await navigator.share({ title: `${shareTitle} #${orderNumber}`, text: shareMessage });
    } catch (error) {
      if (error.name !== "AbortError") notify("Could not share sale order", error.message);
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
      businessId: activeBusiness?.id || activeBusinessId || "",
      party: party.trim(),
      partyId,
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
        <label className="sale-order-company-picker">
          <span>Company</span>
          <select
            value={activeBusinessId || ""}
            onChange={(event) => {
              const businessId = event.target.value;
              if (!businessId || businessId === activeBusinessId) return;
              try {
                saveActiveBusinessOverride(businessId, getBusinessDefaultVersion(businesses));
                window.location.reload();
              } catch (switchError) {
                setError(switchError.message);
              }
            }}
          >
            {businesses.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </select>
        </label>
      </header>

      <div className="sale-entry-details sale-order-details">
        <div className="sale-entry-customer">
          <div className="sale-party-picker">
            <label className="sale-customer-name">
              <span className="visually-hidden">Party</span>
              <input
                value={party}
                onFocus={() => setPartyMenuOpen(true)}
                onChange={(event) => {
                  setParty(event.target.value);
                  setPartyId("");
                  setPartyMenuOpen(true);
                }}
                placeholder="Search by Name/Phone *"
                aria-label="Party"
                aria-expanded={partyMenuOpen}
              />
              <ChevronDown size={17} />
            </label>
            {partyMenuOpen && (
              <div className="sale-party-dropdown">
                <div className="sale-party-dropdown-heading">
                  <button
                    type="button"
                    onClick={() => {
                      setPartyModalError("");
                      setPartyModalOpen(true);
                      setPartyMenuOpen(false);
                    }}
                  >
                    <Plus size={15} /> Add Party
                  </button>
                  <span>Party Balance</span>
                </div>
                {partyError && <p className="sale-party-storage-error" role="alert">{partyError}</p>}
                {visiblePartyOptions.map((entry) => (
                  <button
                    type="button"
                    role="option"
                    aria-selected={partyId === entry.id}
                    className="sale-party-option"
                    key={entry.id}
                    onClick={() => {
                      setParty(entry.name);
                      setPartyId(entry.id);
                      setPhone(entry.phone || "");
                      setPartyMenuOpen(false);
                    }}
                  >
                    <span>{entry.name}</span>
                    <span>{Number(entry.balance || 0).toFixed(2)}</span>
                  </button>
                ))}
                {visiblePartyOptions.length === 0 && <p className="sale-party-empty">No parties found.</p>}
              </div>
            )}
          </div>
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
              {columnSettings.category && <th>Category</th>}
              {columnSettings.code && <th>Item Code</th>}
              <th className="sale-item-heading">Item</th>
              {columnSettings.hsn && <th>HSN/SAC Code</th>}
              {columnSettings.description && <th>Description</th>}
              {columnSettings.discount && <th>Discount</th>}
              {columnSettings.size && <th className="sale-size-heading">Size</th>}
              <th>Qty</th>
              <th>Unit</th>
              <th>Price/Unit<small>Without Tax</small></th>
              <th>Tax<small>%</small></th>
              <th>Amount</th>
              <th className="sale-row-actions">
                <div className="sale-table-settings">
                  <button type="button" aria-label="More item settings" aria-expanded={tableSettingsOpen} onClick={() => setTableSettingsOpen((open) => !open)}>
                    <Settings size={17} />
                  </button>
                  <button type="button" aria-label="Add item row" onClick={() => setRows((current) => [...current, createRows()[0]])}>
                    <Plus size={19} />
                  </button>
                  {tableSettingsOpen && (
                    <div className="sale-table-settings-menu" role="group" aria-label="Sale order item columns">
                      {[
                        ["category", "Item Category"],
                        ["code", "Item Code"],
                        ["hsn", "HSN/SAC Code"],
                        ["description", "Description"],
                        ["discount", "Discount"],
                        ["size", "Size"],
                      ].map(([key, label]) => (
                        <label key={key}>
                          <input
                            type="checkbox"
                            checked={columnSettings[key]}
                            onChange={(event) => setColumnSettings((current) => ({ ...current, [key]: event.target.checked }))}
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                <td>{index + 1}</td>
                {columnSettings.category && <td>
                  <select value={row.category} onChange={(event) => updateRow(index, "category", event.target.value)} aria-label={`Category for row ${index + 1}`}>
                    <option value="ALL">ALL</option>
                    {itemCategoryNames.map((category) => <option key={category} value={category}>{category}</option>)}
                  </select>
                </td>}
                {columnSettings.code && <td><input value={row.code} onChange={(event) => updateRow(index, "code", event.target.value)} aria-label={`Item code for row ${index + 1}`} /></td>}
                <td><input value={row.item} onChange={(event) => updateRow(index, "item", event.target.value)} aria-label={`Item for row ${index + 1}`} /></td>
                {columnSettings.hsn && <td><input value={row.hsn} onChange={(event) => updateRow(index, "hsn", event.target.value)} aria-label={`HSN code for row ${index + 1}`} /></td>}
                {columnSettings.description && <td><input value={row.description} onChange={(event) => updateRow(index, "description", event.target.value)} aria-label={`Description for row ${index + 1}`} /></td>}
                {columnSettings.discount && <td><input type="number" min="0" max="100" step="0.01" value={row.discount} onChange={(event) => updateRow(index, "discount", event.target.value)} aria-label={`Discount for row ${index + 1}`} /></td>}
                {columnSettings.size && (
                  <td className="sale-size-cell">
                    <input
                      type="text"
                      value={row.size}
                      onChange={(event) => updateRow(index, "size", event.target.value)}
                      placeholder="e.g. 16*16"
                      aria-label={`Size for row ${index + 1}`}
                    />
                    <output className="sale-order-size-result">
                      {calculateSizeExpression(row.size) || "—"}
                    </output>
                  </td>
                )}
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
              <td colSpan={2 + visibleOptionalColumns.length}><button type="button" onClick={() => setRows((current) => [...current, createRows()[0]])}>ADD ROW</button></td>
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
          {termsOpen && (
            <div className="sale-terms-editor sale-proforma-terms-editor">
              <h3>Terms &amp; Conditions</h3>
              <label>
                <span>Title</span>
                <div className="sale-terms-picker">
                  <button
                    type="button"
                    className="sale-terms-picker-trigger"
                    aria-label="Terms title"
                    aria-expanded={termsMenuOpen}
                    onClick={() => setTermsMenuOpen((open) => !open)}
                  >
                    <span>{termsTitle}</span><ChevronDown size={16} />
                  </button>
                  {termsMenuOpen && (
                    <div className="sale-terms-picker-menu" role="listbox" aria-label="Terms options">
                      <button type="button" role="option" onClick={openTermsModal}>
                        <Plus size={15} /> Add Terms &amp; Condition
                      </button>
                      <button type="button" role="option" aria-selected={termsTitle === "Sale Order"} onClick={() => chooseTerms("Sale Order")}>
                        Sale Order
                      </button>
                      {customTerms
                        .filter((entry) => !Array.isArray(entry.appliesTo) || entry.appliesTo.includes("sales-order"))
                        .map((entry) => (
                        <button type="button" role="option" aria-selected={termsTitle === entry.title} key={entry.title} onClick={() => chooseTerms(entry.title)}>
                          {entry.title}
                        </button>
                        ))}
                      <button type="button" role="option" aria-selected={termsTitle === "None"} onClick={() => chooseTerms("None")}>
                        None
                      </button>
                    </div>
                  )}
                </div>
              </label>
              {termsTitle !== "None" && (
                <textarea value={terms} onChange={(event) => setTerms(event.target.value)} placeholder="Enter terms and conditions" aria-label="Terms and conditions" />
              )}
            </div>
          )}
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

      {partyModalOpen && (
        <PartyModal
          onClose={() => setPartyModalOpen(false)}
          onSave={saveNewParty}
          error={partyModalError}
        />
      )}
      {termsModalOpen && (
        <div className="sale-terms-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeTermsModal();
        }}>
          <form className="sale-terms-modal sale-order-terms-modal" onSubmit={saveCustomTerms} role="dialog" aria-modal="true" aria-labelledby="sale-order-terms-modal-title">
            <header>
              <h2 id="sale-order-terms-modal-title">Add Terms &amp; Conditions</h2>
              <button type="button" aria-label="Close dialog" onClick={closeTermsModal}><X size={20} /></button>
            </header>
            <label>
              <span>Title</span>
              <input
                autoFocus
                maxLength={80}
                value={termsDraft.title}
                onChange={(event) => setTermsDraft((current) => ({ ...current, title: event.target.value }))}
                placeholder="Enter title"
              />
            </label>
            <label>
              <span>Terms &amp; Conditions</span>
              <textarea
                rows={4}
                value={termsDraft.content}
                onChange={(event) => setTermsDraft((current) => ({ ...current, content: event.target.value }))}
                placeholder="Enter terms and conditions"
              />
            </label>
            <fieldset>
              <legend>Applicable for</legend>
              <div className="sale-terms-applications">
                {saleOrderTermsApplicationOptions.map(([value, label]) => (
                  <label key={value}>
                    <input
                      type="checkbox"
                      checked={termsApplyTo.includes(value)}
                      onChange={(event) => setTermsApplyTo((current) => (
                        event.target.checked
                          ? [...current, value]
                          : current.filter((entry) => entry !== value)
                      ))}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {termsModalError && <p className="sale-terms-modal-error" role="alert">{termsModalError}</p>}
            <footer>
              <button type="button" onClick={closeTermsModal}>Cancel</button>
              <button type="submit">Save Changes</button>
            </footer>
          </form>
        </div>
      )}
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
          <div className="sale-share-wrap">
            <button type="button" className="sale-share-button" aria-expanded={shareOpen} onClick={() => setShareOpen((open) => !open)}>
              Share <ChevronDown size={15} />
            </button>
            {shareOpen && (
              <div className="sale-share-menu">
                <button type="button" onClick={shareOrder}>Share via device</button>
                <button type="button" onClick={() => { shareViaWhatsApp(shareMessage); setShareOpen(false); }}>Share by WhatsApp</button>
                <button type="button" onClick={() => { shareViaEmail(`${shareTitle} #${orderNumber}`, shareMessage); setShareOpen(false); }}>Share by email</button>
              </div>
            )}
          </div>
          <button type="button" className="sale-save-button" onClick={saveOrder}>Save</button>
        </div>
      </footer>
    </section>
  );
}
