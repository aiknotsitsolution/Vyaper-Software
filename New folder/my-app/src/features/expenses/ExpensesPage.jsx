import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  CalendarDays,
  ChevronDown,
  FileText,
  IndianRupee,
  Image,
  PencilLine,
  Plus,
  Settings,
  X,
  Wallet,
} from "lucide-react";
import SystemCalculatorButton from "@/shared/components/SystemCalculatorButton";
import { listParties } from "@/features/parties/partiesApi";
import { createFinanceRecord, listFinanceRecords } from "@/features/finance/financeApi";
import { notify } from "@/shared/notifications/toastQueue";
import { shareViaDevice, shareViaEmail, shareViaWhatsApp } from "@/shared/utils/sharing";
import { LoadingIndicator } from "@/shared/components/LoadingIndicator";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";
import {
  getActiveBusinessId, getBusinessDefaultVersion, saveActiveBusinessOverride,
} from "@/features/businesses/businessStorage";

const defaultCategories = ["Petrol", "Rent", "Salary", "Tea", "Transport"];
const expenseTaxOptions = [
  "NONE",
  "IGST@0%",
  "GST@0%",
  "IGST@0.25%",
  "GST@0.25%",
  "IGST@3%",
  "GST@3%",
  "IGST@5%",
  "GST@5%",
  "IGST@12%",
  "GST@12%",
  "IGST@18%",
  "GST@18%",
  "IGST@28%",
  "GST@28%",
  "IGST@40%",
  "GST@40%",
  "Exempt",
];

function localDateValue(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

function formatDateDisplay(value) {
  const date = String(value || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

function parseDateDisplay(value) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(value || "").trim());
  if (!match) return null;
  const [, dayText, monthText, yearText] = match;
  const day = Number(dayText);
  const month = Number(monthText);
  const year = Number(yearText);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return `${yearText}-${monthText}-${dayText}`;
}

function emptyBankAccountDraft() {
  return {
    name: "", openingBalance: "", accountNumber: "", ifscCode: "", upiId: "",
    bankName: "", accountHolderName: "",
  };
}

function formatAmount(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function formatDisplayAmount(value) {
  return String(Number((Number(value) || 0).toFixed(2)));
}

function makeExpenseRow() {
  return { item: "", hsn: "", qty: "", unit: "NONE", price: "", tax: "" };
}

function calculateExpenseItem(row, gstEnabled) {
  const subtotal = (Number(row.qty) || 0) * (Number(row.price) || 0);
  const rate = Number(row.tax.match(/@([\d.]+)%/)?.[1]) || 0;
  const tax = gstEnabled ? subtotal * (rate / 100) : 0;
  return { subtotal, tax, total: subtotal + tax };
}

function nextExpenseNumber(expenses) {
  return String(expenses.reduce(
    (largest, expense) => Math.max(largest, Number(expense.number) || 0),
    0,
  ) + 1);
}

export default function ExpensesPage() {
  const navigate = useNavigate();
  const [expenseState, setExpenseState] = useState({ expenses: [], error: "" });
  const expenses = expenseState.expenses;
  useEffect(() => {
    const controller = new AbortController();
    listFinanceRecords("expenses", { limit: 200 }, controller.signal)
      .then((result) => setExpenseState({
        expenses: result.data.map((expense) => ({
          ...expense,
          party: expense.partyName || "",
          date: String(expense.date || "").slice(0, 10),
        })),
        error: "",
      }))
      .catch((error) => {
        if (error.name !== "AbortError") setExpenseState((previous) => ({ ...previous, error: error.message }));
      });
    return () => controller.abort();
  }, []);

  return (
    <section className="expenses-page">
      {expenseState.error && <p className="expenses-error" role="alert">{expenseState.error}</p>}
      {expenses.length === 0 ? (
        <div className="expenses-empty-state">
          <span className="expenses-empty-icon" aria-hidden="true">
            <Wallet size={68} strokeWidth={1.35} />
            <span><IndianRupee size={21} strokeWidth={1.6} /></span>
            <PencilLine size={24} strokeWidth={1.5} />
          </span>
          <h1>Add your 1st Expense</h1>
          <p>Record your business expenses &amp; know your real profits.</p>
          <button type="button" className="expenses-primary-button" onClick={() => navigate("/expenses/add")}>
            <Plus size={17} fill="currentColor" /> Add Expenses
          </button>
        </div>
      ) : (
        <div className="expenses-list">
          <header>
            <h1>Expenses</h1>
            <button type="button" className="expenses-primary-button" onClick={() => navigate("/expenses/add")}>
              <Plus size={17} /> Add Expenses
            </button>
          </header>
          <div className="expenses-list-body">
            {expenses.map((expense) => (
              <article className="expense-list-row" key={expense.id}>
                <div>
                  <strong>{expense.category}</strong>
                  <span>{expense.date} · Expense #{expense.number}{expense.party ? ` · ${expense.party}` : ""}</span>
                </div>
                <strong>{formatAmount(expense.total)}</strong>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function ExpenseForm() {
  const { confirm, dialog } = useConfirmDialog();
  const navigate = useNavigate();
  const businesses = useSelector((state) => state.businesses || []);
  const activeBusinessId = getActiveBusinessId();
  const [expenses, setExpenses] = useState([]);
  const [gstEnabled, setGstEnabled] = useState(false);
  const [category, setCategory] = useState("");
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [addCategoryOpen, setAddCategoryOpen] = useState(false);
  const [newCategory, setNewCategory] = useState("");
  const [newCategoryType, setNewCategoryType] = useState("Indirect Expense");
  const [categoryState, setCategoryState] = useState({
    categories: defaultCategories.map((name) => ({ name, type: "Indirect Expense" })),
    error: "",
  });
  const categories = categoryState.categories;
  const [categoryError, setCategoryError] = useState("");
  const [party, setParty] = useState("");
  const [partyId, setPartyId] = useState("");
  const [partyState, setPartyState] = useState({ parties: [], error: "" });
  const parties = partyState.parties;
  const [stateOfSupply, setStateOfSupply] = useState("");
  const [date, setDate] = useState(localDateValue());
  const [dateDraft, setDateDraft] = useState(formatDateDisplay(localDateValue()));
  const [rows, setRows] = useState([makeExpenseRow(), makeExpenseRow()]);
  const [paymentType, setPaymentType] = useState("Cash");
  const [paymentTypes, setPaymentTypes] = useState(["Cash", "Bank Transfer", "UPI", "Cheque"]);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [bankAccountId, setBankAccountId] = useState("");
  const [displayBankAccountId, setDisplayBankAccountId] = useState("");
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [bankForm, setBankForm] = useState(emptyBankAccountDraft);
  const [bankSaving, setBankSaving] = useState(false);
  const [bankError, setBankError] = useState("");
  const [newPaymentType, setNewPaymentType] = useState("");
  const [addPaymentTypeOpen, setAddPaymentTypeOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const [roundOffEnabled, setRoundOffEnabled] = useState(true);
  const [roundOff, setRoundOff] = useState("");
  const [error, setError] = useState("");
  const [showCloseConfirmation, setShowCloseConfirmation] = useState(false);
  const [saving, setSaving] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [categorySaving, setCategorySaving] = useState(false);
  const [expenseNumberDraft, setExpenseNumberDraft] = useState("");
  const computedExpenseNumber = nextExpenseNumber(expenses);
  const expenseNumber = expenseNumberDraft.trim() || computedExpenseNumber;
  const selectedDisplayBankAccount = bankAccounts.find((entry) => entry.id === displayBankAccountId)
    || bankAccounts[0]
    || null;
  const subtotal = rows.reduce((sum, row) => sum + calculateExpenseItem(row, gstEnabled).subtotal, 0);
  const taxTotal = rows.reduce((sum, row) => sum + calculateExpenseItem(row, gstEnabled).tax, 0);
  const total = Math.max(0, subtotal + taxTotal + (roundOffEnabled ? Number(roundOff) || 0 : 0));
  const shareTitle = `Expense #${expenseNumber}`;
  const shareMessage = `${shareTitle}\nParty: ${party.trim() || "Not selected"}\nDate: ${date}\nTotal: ${formatDisplayAmount(total)}`;

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      listFinanceRecords("expenses", { limit: 200 }, controller.signal),
      listFinanceRecords("expense-categories", { limit: 200 }, controller.signal),
      listFinanceRecords("payment-types", { limit: 200 }, controller.signal),
      listFinanceRecords("bank-accounts", { limit: 200 }, controller.signal),
      listParties({}, controller.signal),
    ])
      .then(([expenseResult, categoryResult, paymentTypeResult, bankResult, partyResult]) => {
        setExpenses(expenseResult.data);
        if (categoryResult.data.length) setCategoryState({ categories: categoryResult.data, error: "" });
        if (paymentTypeResult.data.length) setPaymentTypes(paymentTypeResult.data.map((type) => type.name));
        setBankAccounts(bankResult.data);
        setDisplayBankAccountId((current) => current || bankResult.data[0]?.id || "");
        setPartyState({ parties: partyResult.data, error: "" });
      })
      .catch((loadError) => {
        if (loadError.name !== "AbortError") {
          setPartyState((previous) => ({ ...previous, error: loadError.message }));
          setCategoryState((previous) => ({ ...previous, error: loadError.message }));
        }
      });
    return () => controller.abort();
  }, []);

  const updateRow = (index, key, value) => {
    setRows((current) => current.map((row, rowIndex) => (
      rowIndex === index ? { ...row, [key]: value } : row
    )));
  };

  const requestClose = () => setShowCloseConfirmation(true);
  const requestCategoryClose = async () => {
    if (categorySaving) return;
    if (await confirm({
      title: "Close Expense Category Form?",
      message: "Your unsaved expense category will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) setAddCategoryOpen(false);
  };

  const addCategory = async () => {
    if (categorySaving) return;
    const value = newCategory.trim();
    if (!value) {
      setCategoryError("Enter an expense category name.");
      return;
    }
    if (categories.some((existing) => existing.name.toLowerCase() === value.toLowerCase())) {
      setCategoryError("This expense category already exists.");
      return;
    }
    setCategorySaving(true);
    try {
      const savedCategory = await createFinanceRecord("expense-categories", { name: value, type: newCategoryType });
      setCategoryState((current) => ({ categories: [...current.categories, savedCategory], error: "" }));
      setCategory(value);
      setCategoryError("");
      setNewCategory("");
      setNewCategoryType("Indirect Expense");
      setAddCategoryOpen(false);
      setCategoryOpen(false);
    } catch (saveError) {
      setCategoryError(saveError.message);
    } finally {
      setCategorySaving(false);
    }
  };

  const addPaymentType = async () => {
    const value = newPaymentType.trim();
    if (!value) return;
    if (!paymentTypes.some((type) => type.toLowerCase() === value.toLowerCase())) {
      try {
        const savedType = await createFinanceRecord("payment-types", { name: value });
        setPaymentTypes((current) => [...current, savedType.name]);
      } catch (saveError) {
        setCategoryError(saveError.message);
        return;
      }
    }
    setPaymentType(value);
    setNewPaymentType("");
    setAddPaymentTypeOpen(false);
  };

  const save = async () => {
    if (!category) {
      setError("Select an expense category before saving.");
      return;
    }
    if (gstEnabled && !partyId) {
      setError("Select a saved party when GST is enabled.");
      return;
    }
    if (gstEnabled && partyState.error) {
      setError(partyState.error);
      return;
    }
    if (!(total > 0)) {
      setError("Enter an item and amount greater than zero.");
      return;
    }
    if (paymentType !== "Cash" && !bankAccountId) {
      setError("Select a bank account for this payment type.");
      return;
    }
    const dateForSave = parseDateDisplay(dateDraft);
    if (!dateForSave) {
      setError("Enter Date in DD/MM/YYYY format.");
      return;
    }
    setSaving(true);
    try {
      const savedExpense = await createFinanceRecord("expenses", {
        number: expenseNumber,
        date: dateForSave,
        category,
        partyId: gstEnabled ? partyId : undefined,
        partyName: gstEnabled ? party.trim() : undefined,
        stateOfSupply: gstEnabled ? stateOfSupply : undefined,
        gstEnabled,
        items: rows.filter((row) => row.item.trim()).map((row) => ({
          name: row.item.trim(),
          hsn: row.hsn,
          unit: row.unit === "NONE" ? "" : row.unit,
          qty: Number(row.qty) || 1,
          price: Number(row.price) || 0,
          tax: row.tax,
        })),
        paymentType,
        bankAccountId: paymentType === "Cash"
          ? undefined
          : bankAccountId || selectedDisplayBankAccount?.id,
        description: description.trim(),
        roundOff: roundOffEnabled,
      });
      notify("Expense saved", `Expense #${savedExpense.number} was saved successfully.`);
      navigate("/expenses");
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  const shareExpense = async () => {
    setShareOpen(false);
    try {
      await shareViaDevice(shareTitle, shareMessage);
    } catch (error) {
      if (error.name !== "AbortError") notify("Could not share expense", error.message);
    }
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
      setDisplayBankAccountId(savedAccount.id);
      setBankAccountId(savedAccount.id);
      setBankModalOpen(false);
      setBankForm(emptyBankAccountDraft());
    } catch (saveError) {
      setBankError(saveError.message || "The bank account could not be saved.");
    } finally {
      setBankSaving(false);
    }
  };

  return (
    <section className="expense-form-page">
      {dialog}
      <header className="expense-form-tabbar">
        <div className="expense-form-tab">
          <span>Expense #{expenseNumber}</span>
          <button type="button" aria-label="Close expense form" onClick={requestClose}><X size={15} /></button>
        </div>
        <button type="button" className="expense-add-tab" aria-label="Add another expense"><Plus size={17} /></button>
        <div className="expense-form-window-tools">
          <SystemCalculatorButton label="Open calculator" />
          <button type="button" aria-label="Expense settings"><Settings size={19} /></button>
          <button type="button" aria-label="Close expense form" onClick={requestClose}><X size={20} /></button>
        </div>
      </header>

      <header className="expense-form-heading">
        <h1>Expense</h1>
        <label className="expense-gst-toggle">
          <span>GST</span>
          <input
            type="checkbox"
            checked={gstEnabled}
            onChange={(event) => {
              setGstEnabled(event.target.checked);
              setError("");
            }}
            aria-label="GST"
          />
          <span className="expense-gst-switch" aria-hidden="true"><i /></span>
        </label>
        {paymentType !== "Cash" && (
          <label>
            Bank account
            <select value={bankAccountId} onChange={(event) => setBankAccountId(event.target.value)}>
              <option value="">Select bank account</option>
              {bankAccounts.map((account) => (
                <option key={account.id} value={account.id}>{account.name}</option>
              ))}
            </select>
          </label>
        )}
        <label className="expense-heading-company-picker">
          <span className="expense-company-avatar" aria-hidden="true">
            {(businesses.find((entry) => entry.id === activeBusinessId)?.name || businesses[0]?.name || "C").charAt(0).toUpperCase()}
          </span>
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

      <div className={`expense-form-details${gstEnabled ? " with-gst" : ""}`}>
        <div className="expense-form-selects">
          {gstEnabled && (
            <label className="expense-party-select">
              <span className="visually-hidden">Party</span>
              <input
                list="expense-party-options"
                placeholder="Search by Name/Phone *"
                value={party}
                onChange={(event) => {
                  const value = event.target.value;
                  const selectedParty = parties.find((entry) => entry.name === value);
                  setParty(value);
                  setPartyId(selectedParty?.id || "");
                }}
                aria-label="Party"
              />
              <datalist id="expense-party-options">
                {parties.map((savedParty) => <option key={savedParty.id} value={savedParty.name} />)}
              </datalist>
              <ChevronDown size={16} aria-hidden="true" />
            </label>
          )}
          <div className="expense-bank-details-card">
            <label htmlFor="expense-display-bank-account">Payment Bank Details</label>
            <select
              id="expense-display-bank-account"
              value={displayBankAccountId}
              onChange={(event) => {
                setDisplayBankAccountId(event.target.value);
                setBankAccountId(event.target.value);
              }}
            >
              {bankAccounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
            </select>
            <button type="button" className="expense-add-bank-details-button" onClick={() => {
              setBankError("");
              setBankModalOpen(true);
            }}>
              <Plus size={14} /> Add Bank Account
            </button>
            {selectedDisplayBankAccount ? (
              <div>
                <strong>{selectedDisplayBankAccount.accountHolderName || selectedDisplayBankAccount.name}</strong>
                {selectedDisplayBankAccount.bankName && <span>{selectedDisplayBankAccount.bankName}</span>}
                {selectedDisplayBankAccount.accountNumber && <span>A/C: {selectedDisplayBankAccount.accountNumber}</span>}
                {selectedDisplayBankAccount.ifscCode && <span>IFSC: {selectedDisplayBankAccount.ifscCode}</span>}
                {selectedDisplayBankAccount.upiId && <span>UPI: {selectedDisplayBankAccount.upiId}</span>}
              </div>
            ) : <small>Add a bank account to show payment details.</small>}
          </div>
          {gstEnabled && partyState.error && <p className="expense-party-error" role="alert">{partyState.error}</p>}
          <div className="expense-category-wrap">
            <label className="expense-category-label">
              <span>Expense Category <b>*</b></span>
              <button
                type="button"
                aria-expanded={categoryOpen}
                onClick={() => {
                  setCategoryOpen((open) => !open);
                  setAddCategoryOpen(false);
                }}
              >
                {category || <span className="visually-hidden">Choose expense category</span>}
                <ChevronDown size={16} />
              </button>
            </label>
            {categoryOpen && (
              <div className="expense-category-menu" role="listbox" aria-label="Expense categories">
                <button
                  type="button"
                  className="expense-category-add"
                  onClick={() => {
                    setCategoryOpen(false);
                    setCategoryError("");
                    setAddCategoryOpen(true);
                  }}
                >
                  <Plus size={15} /> Add Expense Category
                </button>
                {categories.map((option) => (
                  <button
                    type="button"
                    role="option"
                    aria-selected={category === option.name}
                    key={option.name}
                    onClick={() => {
                      setCategory(option.name);
                      setCategoryError("");
                      setCategoryOpen(false);
                    }}
                  >
                    {option.name}
                  </button>
                ))}
              </div>
            )}
            {categoryError && <p role="alert">{categoryError}</p>}
            {categoryState.error && <p role="alert">{categoryState.error}</p>}
          </div>
          {addCategoryOpen && (
            <div className="expense-category-modal-backdrop">
              <section className="expense-category-dialog" role="dialog" aria-modal="true" aria-labelledby="expense-category-title">
                <header>
                  <h2 id="expense-category-title">Add Expense Category</h2>
                  <button type="button" aria-label="Close dialog" onClick={requestCategoryClose} disabled={categorySaving}><X size={18} /></button>
                </header>
                <input
                  value={newCategory}
                  onChange={(event) => setNewCategory(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") addCategory();
                  }}
                  aria-label="Expense Category"
                  placeholder="Expense Category"
                  autoFocus
                />
                <label>
                  <span>Expense Type</span>
                  <select value={newCategoryType} onChange={(event) => setNewCategoryType(event.target.value)}>
                    <option>Direct Expense</option>
                    <option>Indirect Expense</option>
                  </select>
                </label>
                {categoryError && <p role="alert">{categoryError}</p>}
                <footer>
                  <button type="button" onClick={requestCategoryClose} disabled={categorySaving}>Cancel</button>
                  <button type="button" className="expense-category-dialog-save" onClick={addCategory} disabled={categorySaving}>
                    {categorySaving && <LoadingIndicator label="Saving category" />} {categorySaving ? "Saving..." : "Save"}
                  </button>
                </footer>
              </section>
            </div>
          )}
        </div>
        <div className="expense-form-bill-fields">
          <label>
            <span>Expense No</span>
            <input value={expenseNumber} aria-label="Expense number" onChange={(event) => setExpenseNumberDraft(event.target.value)} />
          </label>
          <label>
            <span>{gstEnabled ? "Bill Date" : "Date"}</span>
            <input
              type="text"
              value={dateDraft}
              onChange={(event) => {
                const value = event.target.value;
                setDateDraft(value);
                const parsed = parseDateDisplay(value);
                if (parsed) setDate(parsed);
              }}
              onBlur={() => {
                if (!parseDateDisplay(dateDraft)) setError("Enter Date in DD/MM/YYYY format.");
              }}
              placeholder="DD/MM/YYYY"
              aria-label="Expense date"
            />
            <CalendarDays size={15} />
          </label>
          {gstEnabled && (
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
          )}
        </div>
      </div>

      <div className="expense-table-scroll">
        <table className={`expense-table${gstEnabled ? " expense-table-gst" : ""}`}>
          <thead>
            <tr>
              <th className="expense-row-number">#</th>
              <th>Item</th>
              {gstEnabled && <th>HSN Code</th>}
              <th>Qty</th>
              {!gstEnabled && <th>Unit</th>}
              <th className="expense-price-heading">Price/Unit {!gstEnabled && <small>Without Tax</small>}</th>
              {gstEnabled && <th>Tax <small>%</small></th>}
              {gstEnabled && <th>Tax Amount</th>}
              <th>Amount</th>
              <th className="expense-row-options">
                <button type="button" aria-label="Add item row" onClick={() => setRows((current) => [...current, makeExpenseRow()])}><Plus size={18} /></button>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const calculated = calculateExpenseItem(row, gstEnabled);
              return (
                <tr key={index}>
                  <td>{index + 1}</td>
                  <td><input aria-label={`Item ${index + 1}`} value={row.item} onChange={(event) => updateRow(index, "item", event.target.value)} /></td>
                  {gstEnabled && <td><input aria-label={`HSN code ${index + 1}`} value={row.hsn} onChange={(event) => updateRow(index, "hsn", event.target.value)} /></td>}
                  <td><input type="number" aria-label={`Quantity ${index + 1}`} value={row.qty} onChange={(event) => updateRow(index, "qty", event.target.value)} /></td>
                  {!gstEnabled && (
                    <td><select aria-label={`Unit ${index + 1}`} value={row.unit} onChange={(event) => updateRow(index, "unit", event.target.value)}><option>NONE</option><option>Nos</option><option>Kg</option><option>Ltr</option></select></td>
                  )}
                  <td><input type="number" aria-label={`Price per unit ${index + 1}`} value={row.price} onChange={(event) => updateRow(index, "price", event.target.value)} /></td>
                  {gstEnabled && (
                    <td>
                      <select aria-label={`Tax rate ${index + 1}`} value={row.tax} onChange={(event) => updateRow(index, "tax", event.target.value)}>
                        <option value="">Select</option>
                        {expenseTaxOptions.map((option) => <option key={option}>{option}</option>)}
                      </select>
                    </td>
                  )}
                  {gstEnabled && <td><input aria-label={`Tax amount ${index + 1}`} value={formatDisplayAmount(calculated.tax)} readOnly /></td>}
                  <td><input aria-label={`Amount ${index + 1}`} value={formatDisplayAmount(calculated.total)} readOnly /></td>
                  <td />
                </tr>
              );
            })}
            <tr className="expense-total-row">
              <td colSpan={gstEnabled ? 3 : 2}>
                <button type="button" onClick={() => setRows((current) => [...current, makeExpenseRow()])}>ADD ROW</button>
                <strong>TOTAL</strong>
              </td>
              <td>{rows.reduce((sum, row) => sum + (Number(row.qty) || 0), 0)}</td>
              {!gstEnabled && <td />}
              <td />
              {gstEnabled && <td />}
              {gstEnabled && <td>{formatDisplayAmount(taxTotal)}</td>}
              <td>{formatDisplayAmount(total)}</td>
              <td />
            </tr>
          </tbody>
        </table>
      </div>

      <div className="expense-form-summary">
        <div className="expense-payment-controls">
          <label>
            Payment Type
            <select value={paymentType} onChange={(event) => setPaymentType(event.target.value)}>
              {paymentTypes.map((type) => <option key={type}>{type}</option>)}
            </select>
          </label>
          <button type="button" className="expense-add-payment-type" onClick={() => setAddPaymentTypeOpen((open) => !open)}>
            <Plus size={15} /> Add Payment type
          </button>
          {addPaymentTypeOpen && (
            <div className="expense-new-payment-type">
              <input
                value={newPaymentType}
                onChange={(event) => setNewPaymentType(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") addPaymentType();
                }}
                aria-label="New payment type"
                placeholder="Payment type"
              />
              <button type="button" onClick={addPaymentType}>Add</button>
            </div>
          )}
          <button type="button" className="expense-extra-button" onClick={() => setDescriptionOpen((open) => !open)}>
            <FileText size={15} /> ADD DESCRIPTION
          </button>
          {descriptionOpen && <textarea value={description} onChange={(event) => setDescription(event.target.value)} aria-label="Expense description" placeholder="Add a description" />}
          <label className="expense-image-button">
            <Image size={18} /> ADD IMAGE
            <input type="file" accept="image/*" aria-label="Add expense image" />
          </label>
        </div>
        <div className="expense-total-controls">
          <label><input type="checkbox" checked={roundOffEnabled} onChange={(event) => setRoundOffEnabled(event.target.checked)} /> Round Off</label>
          <input aria-label="Round off" type="number" value={roundOff} onChange={(event) => setRoundOff(event.target.value)} disabled={!roundOffEnabled} />
          <strong>Total</strong>
          <output>{formatDisplayAmount(total)}</output>
        </div>
      </div>

      {error && <p className="expense-form-error" role="alert">{error}</p>}
      <footer className="expense-form-footer">
        <div />
        <div>
          <div className="expense-share-wrap">
            <button type="button" className="expense-share-button" aria-expanded={shareOpen} onClick={() => setShareOpen((open) => !open)}>
              Share <ChevronDown size={15} />
            </button>
            {shareOpen && (
              <div className="expense-share-menu">
                <button type="button" onClick={shareExpense}>Share via device</button>
                <button type="button" onClick={() => { shareViaWhatsApp(shareMessage); setShareOpen(false); }}>Share by WhatsApp</button>
                <button type="button" onClick={() => { shareViaEmail(shareTitle, shareMessage); setShareOpen(false); }}>Share by email</button>
              </div>
            )}
          </div>
          <button type="button" className="expense-save-button" onClick={save} disabled={saving}>
            {saving && <LoadingIndicator label="Saving expense" />} {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </footer>
      {showCloseConfirmation && (
        <div
          className="expense-close-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowCloseConfirmation(false);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") setShowCloseConfirmation(false);
          }}
        >
          <section className="expense-close-dialog" role="dialog" aria-modal="true" aria-labelledby="expense-close-title">
            <header>
              <h2 id="expense-close-title">Close Expense</h2>
              <button type="button" aria-label="Dismiss confirmation" onClick={() => setShowCloseConfirmation(false)}><X size={19} /></button>
            </header>
            <p>Current changes will be discarded. Do you wish to continue?</p>
            <footer>
              <button type="button" onClick={() => setShowCloseConfirmation(false)}>Cancel</button>
              <button type="button" className="expense-close-confirm" onClick={() => navigate("/expenses")}>Discard Changes</button>
            </footer>
          </section>
        </div>
      )}
      {bankModalOpen && (
        <div className="expense-bank-modal-backdrop">
          <section className="expense-bank-dialog" role="dialog" aria-modal="true" aria-labelledby="expense-bank-title">
            <header>
              <h2 id="expense-bank-title">Add Bank Account</h2>
              <button type="button" aria-label="Close bank account dialog" onClick={() => setBankModalOpen(false)}><X size={18} /></button>
            </header>
            <label>Account display name<input value={bankForm.name} onChange={(event) => setBankForm((current) => ({ ...current, name: event.target.value }))} /></label>
            <label>Bank name<input value={bankForm.bankName} onChange={(event) => setBankForm((current) => ({ ...current, bankName: event.target.value }))} /></label>
            <label>Account number<input value={bankForm.accountNumber} onChange={(event) => setBankForm((current) => ({ ...current, accountNumber: event.target.value }))} /></label>
            <label>IFSC<input value={bankForm.ifscCode} onChange={(event) => setBankForm((current) => ({ ...current, ifscCode: event.target.value }))} /></label>
            <label>UPI ID<input value={bankForm.upiId} onChange={(event) => setBankForm((current) => ({ ...current, upiId: event.target.value }))} /></label>
            <label>Account holder<input value={bankForm.accountHolderName} onChange={(event) => setBankForm((current) => ({ ...current, accountHolderName: event.target.value }))} /></label>
            {bankError && <p role="alert">{bankError}</p>}
            <footer>
              <button type="button" onClick={() => setBankModalOpen(false)}>Cancel</button>
              <button type="button" onClick={saveBankAccount} disabled={bankSaving}>{bankSaving ? "Saving..." : "Save"}</button>
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}
