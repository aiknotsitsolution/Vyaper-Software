import { useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import {
  CalendarDays,
  ChevronDown,
  FileUp,
  Plus,
  Settings,
} from "lucide-react";
import { notify } from "@/shared/notifications/toastQueue";
import { PartyModal } from "@/features/parties/PartiesPage";
import { createParty, listParties } from "@/features/parties/partiesApi";
import { listItems } from "@/features/items/itemsApi";
import { useItemCategories } from "@/features/items/useItemCategories";
import { LoadingIndicator } from "@/shared/components/LoadingIndicator";
import { createFinanceRecord, listFinanceRecords } from "@/features/finance/financeApi";
import { createPurchaseDocument, listPurchaseDocuments, updatePurchaseDocument } from "./purchasesApi";
import { getActiveBusinessId } from "@/features/businesses/businessStorage";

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
  return {
    category: "ALL", item: "", itemId: "", code: "", hsn: "", description: "",
    customFields: {}, mrp: "", serial: "", batch: "", expiry: "", manufacturingDate: "",
    model: "", size: "", qty: "", unit: "NONE", price: "", tax: "", discount: "",
  };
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

function calculateSizeExpression(value) {
  const factors = String(value || "").split("*").map((factor) => factor.trim());
  if (factors.length < 2 || factors.some((factor) => !/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(factor))) return "";
  const result = factors.reduce((product, factor) => product * Number(factor), 1);
  if (!Number.isFinite(result)) return "";
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 4 }).format(result);
}

export default function PurchasePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const settingsBusiness = useSelector((state) => {
    const activeId = getActiveBusinessId();
    return (state.businesses || []).find((entry) => entry.id === activeId)
      || (state.businesses || [])[0]
      || null;
  });
  const itemSettings = settingsBusiness?.settings?.item || {};
  const itemLabels = {
    mrp: "MRP",
    serial: "Serial No.",
    batch: "Batch No.",
    expiry: "Exp. Date",
    manufacturingDate: "Mfg. Date",
    model: "Model No.",
    size: "Size",
    description: "Description",
    ...(itemSettings.labels || {}),
  };
  const enabledItemColumns = [
    ["mrp", itemLabels.mrp, itemSettings.mrp === true],
    ["serial", itemLabels.serial, itemSettings.serial === true],
    ["batch", itemLabels.batch, itemSettings.batch === true],
    ["expiry", itemLabels.expiry, itemSettings.expiry === true],
    ["manufacturingDate", itemLabels.manufacturingDate, itemSettings.manufacturingDate === true],
    ["model", itemLabels.model, itemSettings.model === true],
  ].filter(([, , enabled]) => enabled);
  const enabledCustomFields = Array.isArray(itemSettings.customFields)
    ? itemSettings.customFields
      .map((field, index) => ({ ...field, key: `customField_${index}` }))
      .filter((field) => field.enabled && String(field.name || "").trim())
    : [];
  const bill = location.state?.bill || null;
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [columns, setColumns] = useState(
    Object.fromEntries(columnOptions.map(({ key, checked }) => [key, checked])),
  );
  const [party, setParty] = useState(bill?.partyName || bill?.party || "");
  const [partyId, setPartyId] = useState(bill?.partyId || "");
  const [parties, setParties] = useState([]);
  const [partyMenuOpen, setPartyMenuOpen] = useState(false);
  const [partyModalOpen, setPartyModalOpen] = useState(false);
  const [partyModalError, setPartyModalError] = useState("");
  const billFileInput = useRef(null);
  const [billFileName, setBillFileName] = useState("");
  const [availableItems, setAvailableItems] = useState([]);
  const [phone, setPhone] = useState(bill?.phone || "");
  const [number, setNumber] = useState(bill?.number || "");
  const [date, setDate] = useState(bill?.date || localDateValue());
  const [stateOfSupply, setStateOfSupply] = useState(bill?.stateOfSupply || "");
  const [paymentType, setPaymentType] = useState(bill?.paymentType || "Cash");
  const [bankAccounts, setBankAccounts] = useState([]);
  const [bankAccountId, setBankAccountId] = useState("");
  const [paidAmount, setPaidAmount] = useState(bill?.paid ? String(bill.paid) : "");
  const [items, setItems] = useState(() => {
    const savedItems = bill?.items || [];
    return [...savedItems.map((item) => ({
      ...newItem(),
      ...item,
      item: item.name || item.item || "",
      tax: String(item.taxPct ?? item.tax ?? ""),
      qty: String(item.qty ?? ""),
      price: String(item.price ?? ""),
    })), newItem(), newItem()];
  });
  const [roundOff, setRoundOff] = useState(true);
  const [error, setError] = useState("");
  const [loadingData, setLoadingData] = useState(true);
  const [saving, setSaving] = useState(false);
  const categorySourceItems = useMemo(() => [...availableItems, ...items], [availableItems, items]);
  const itemCategoryNames = useItemCategories(categorySourceItems, setError);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      listParties({}, controller.signal),
      listItems({ limit: 200 }, controller.signal),
      listPurchaseDocuments("purchase-bill", { limit: 200 }, controller.signal),
      listFinanceRecords("bank-accounts", { limit: 200 }, controller.signal),
    ])
      .then(([partyResult, itemResult, billResult, bankResult]) => {
        setParties(partyResult.data);
        setAvailableItems(itemResult.data);
        setBankAccounts(bankResult.data);
        if (!bill) {
          const nextNumber = billResult.data.reduce(
            (largest, existing) => Math.max(largest, Number(existing.number) || 0),
            0,
          ) + 1;
          setNumber(String(nextNumber));
        }
      })
      .catch((loadError) => {
        if (loadError.name !== "AbortError") setError(loadError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingData(false);
      });
    return () => controller.abort();
  }, [bill]);

  const total = items.reduce((sum, item) => sum + itemTotal(item), 0);
  const taxTotal = items.reduce((sum, item) => sum + itemTax(item), 0);
  const quantityTotal = items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
  const leadingColumnCount = 1
    + Number(itemSettings.category !== false)
    + Number(columns.code)
    + 1
    + Number(columns.hsn)
    + Number(itemSettings.description === true)
    + enabledItemColumns.length
    + enabledCustomFields.length
    + 2;

  const toggleColumn = (key) => {
    setColumns((previous) => ({ ...previous, [key]: !previous[key] }));
  };

  const openItemSettings = () => {
    navigate("/settings", { state: { from: "/purchase", category: "Item" } });
  };

  const saveParty = async (newParty, keepOpen) => {
    try {
      const savedParty = await createParty({
        ...newParty,
        additionalFields: newParty.additionalFields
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
      setPartyModalError(saveError.message);
      return false;
    }
  };

  const selectBillFile = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError("The bill file must be 10 MB or smaller.");
      event.target.value = "";
      return;
    }
    setBillFileName(file.name);
    setError("");
    notify("Bill attached", `${file.name} is ready to upload with this purchase.`);
  };

  const updateItem = (index, key, value) => {
    setItems((current) => current.map((item, itemIndex) => {
      if (itemIndex !== index) return item;
      if (key !== "item") return { ...item, [key]: value };
      const selectedItem = availableItems.find((entry) => entry.name.toLowerCase() === value.trim().toLowerCase());
      return {
        ...item,
        item: value,
        itemId: selectedItem?.id || "",
        code: selectedItem?.code || item.code,
        category: selectedItem?.category || item.category,
        hsn: selectedItem?.hsn || item.hsn,
        description: selectedItem?.description || item.description,
        customFields: selectedItem?.customFields && typeof selectedItem.customFields === "object"
          ? { ...selectedItem.customFields }
          : item.customFields,
        mrp: selectedItem?.mrp ?? item.mrp,
        serial: selectedItem?.serial ?? item.serial,
        batch: selectedItem?.batch ?? item.batch,
        expiry: selectedItem?.expiry ?? item.expiry,
        manufacturingDate: selectedItem?.manufacturingDate ?? item.manufacturingDate,
        model: selectedItem?.model ?? item.model,
        size: selectedItem?.size ?? item.size,
        discount: selectedItem?.discount ?? item.discount,
        unit: selectedItem?.unit || item.unit,
        price: selectedItem ? String(selectedItem.purchasePrice || 0) : item.price,
        tax: selectedItem ? String(selectedItem.taxPct || 0) : item.tax,
      };
    }));
  };

  const save = async () => {
    if (saving) return;
    if (!partyId) {
      setError("Select a saved party before saving this purchase.");
      return;
    }
    const savedItems = items.filter((item) => item.item.trim());
    if (!savedItems.length) {
      setError("Add at least one item before saving this purchase.");
      return;
    }
    if (paymentType !== "Cash" && paymentType !== "Credit" && !bankAccountId) {
      setError("Select a bank account for this payment type.");
      return;
    }

    setSaving(true);
    try {
      const billBody = {
        ...(number.trim() ? { number: number.trim() } : {}),
        date,
        partyId,
        partyName: party.trim(),
        phone: phone.trim(),
        paymentMode: paymentType,
        stateOfSupply,
        roundOff,
        items: savedItems.map((item) => ({
          itemId: item.itemId || undefined,
          name: item.item.trim(),
          category: item.category,
          code: item.code,
          hsn: item.hsn,
          description: item.description,
          customFields: item.customFields,
          mrp: item.mrp,
          serial: item.serial,
          batch: item.batch,
          expiry: item.expiry,
          manufacturingDate: item.manufacturingDate,
          model: item.model,
          size: item.size,
          discount: item.discount,
          unit: item.unit === "NONE" ? "" : item.unit,
          qty: Number(item.qty),
          price: Number(item.price) || 0,
          taxPct: Number(item.tax) || 0,
        })),
      };
      const savedBill = bill
        ? await updatePurchaseDocument("purchase-bill", bill.id, billBody)
        : await createPurchaseDocument("purchase-bill", billBody);
      const additionalPayment = Math.max(0, (Number(paidAmount) || 0) - (Number(bill?.paid) || 0));
      if (additionalPayment > 0 && paymentType !== "Credit") {
        try {
          await createFinanceRecord("payment-out", {
            partyId,
            partyName: party.trim(),
            amount: additionalPayment,
            date,
            paymentType,
            bankAccountId: paymentType === "Cash" ? undefined : bankAccountId,
            allocations: [{ slug: "purchase-bill", docId: savedBill.id, amount: additionalPayment }],
          });
        } catch (paymentError) {
          notify("Purchase saved; payment not recorded", paymentError.message);
        }
      }
      notify(
        bill ? "Purchase bill updated" : "Purchase saved",
        `Purchase bill #${savedBill.number} was saved successfully.`,
      );
      navigate("/purchase-bills");
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="purchase-page">
      {loadingData && <LoadingIndicator label="Loading purchase form..." overlay />}
      <header className="purchase-heading">
        <h1>Purchase</h1>
      </header>

      <div className="purchase-details">
        <div className="purchase-party-fields">
          <div className="purchase-party-block">
            <div className="purchase-party-picker">
              <label className="purchase-party-entry">
                <span className="visually-hidden">Party name</span>
                <input
                  className="purchase-party-select"
                  value={party}
                  onChange={(event) => {
                    const value = event.target.value;
                    const selectedParty = parties.find((entry) => entry.name === value);
                    setParty(value);
                    setPartyId(selectedParty?.id || "");
                    setPhone(selectedParty?.phone || "");
                    setPartyMenuOpen(true);
                  }}
                  onFocus={() => setPartyMenuOpen(true)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") setPartyMenuOpen(false);
                    if (event.key === "ArrowDown") setPartyMenuOpen(true);
                  }}
                  placeholder="Search by Name/Phone"
                  aria-label="Party name"
                  aria-expanded={partyMenuOpen}
                  aria-haspopup="listbox"
                />
                <span className="required-mark">*</span>
                <ChevronDown size={16} aria-hidden="true" />
              </label>
              {partyMenuOpen && (
                <div className="purchase-party-menu" role="listbox" aria-label="Select party">
                  <button
                    type="button"
                    className="purchase-add-party"
                    onClick={() => {
                      setPartyMenuOpen(false);
                      setPartyModalError("");
                      setPartyModalOpen(true);
                    }}
                  >
                    <Plus size={15} /> Add Party
                  </button>
                  {parties
                    .filter((entry) =>
                      `${entry.name} ${entry.phone || ""}`.toLowerCase().includes(party.trim().toLowerCase()),
                    )
                    .map((entry) => (
                      <button
                        type="button"
                        role="option"
                        aria-selected={partyId === entry.id}
                        key={entry.id}
                        onClick={() => {
                          setParty(entry.name);
                          setPartyId(entry.id);
                          setPhone(entry.phone || "");
                          setPartyMenuOpen(false);
                        }}
                      >
                        <span>{entry.name}</span>
                        {entry.phone && <small>{entry.phone}</small>}
                      </button>
                    ))}
                </div>
              )}
            </div>
            {paymentType !== "Cash" && paymentType !== "Credit" && (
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
        <table
          className="purchase-table"
          style={{ minWidth: `${980 + enabledItemColumns.length * 90 + enabledCustomFields.length * 110 + 170}px` }}
        >
          <thead>
            <tr>
              <th className="purchase-row-number">#</th>
              {itemSettings.category !== false && <th>Category</th>}
              {columns.code && <th>Item Code</th>}
              <th>Item</th>
              {columns.hsn && <th>HSN Code</th>}
              {itemSettings.description === true && <th>{itemLabels.description}</th>}
              {enabledItemColumns.map(([key, label]) => <th key={key}>{label}</th>)}
              {enabledCustomFields.map((field) => <th key={field.key}>{field.name}</th>)}
              <th className="purchase-size-heading">Size</th>
              <th className="purchase-size-result-heading">Calculated Size</th>
              <th>Qty</th>
              <th>Unit</th>
              <th className="purchase-price-heading">Price/Unit <small>Without Tax</small></th>
              <th className="purchase-tax-heading">Tax <small>%</small></th>
              <th>Tax Amount</th>
              {(itemSettings.discount === true || columns.discount) && <th>Discount</th>}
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
                {itemSettings.category !== false && (
                  <td>
                    <select aria-label={`Category for row ${index + 1}`} value={item.category || "ALL"} onChange={(event) => updateItem(index, "category", event.target.value)}>
                      <option value="ALL">ALL</option>
                      {itemCategoryNames.map((category) => <option key={category} value={category}>{category}</option>)}
                    </select>
                  </td>
                )}
                {columns.code && <td><input aria-label={`Item code for row ${index + 1}`} value={item.code || ""} onChange={(event) => updateItem(index, "code", event.target.value)} /></td>}
                <td>
                  <input aria-label={`Item for row ${index + 1}`} list="purchase-items" value={item.item} onChange={(event) => updateItem(index, "item", event.target.value)} />
                  <datalist id="purchase-items">
                    {availableItems.map((entry) => <option key={entry.id} value={entry.name} />)}
                  </datalist>
                </td>
                {columns.hsn && <td><input aria-label={`HSN code for row ${index + 1}`} value={item.hsn || ""} onChange={(event) => updateItem(index, "hsn", event.target.value)} /></td>}
                {itemSettings.description === true && <td><input aria-label={`Description for row ${index + 1}`} value={item.description || ""} onChange={(event) => updateItem(index, "description", event.target.value)} /></td>}
                {enabledItemColumns.map(([key, label]) => (
                  <td key={key}>
                    {key === "expiry" ? (
                      <input aria-label={`${label} for row ${index + 1}`} type="text" value={item[key] || ""} placeholder={itemSettings.expiryFormat || "mm/yy"} onChange={(event) => updateItem(index, key, event.target.value)} />
                    ) : key === "manufacturingDate" ? (
                      <input aria-label={`${label} for row ${index + 1}`} type="text" value={item[key] || ""} placeholder={itemSettings.manufacturingDateFormat || "dd/mm/yy"} onChange={(event) => updateItem(index, key, event.target.value)} />
                    ) : (
                      <input aria-label={`${label} for row ${index + 1}`} value={item[key] || ""} onChange={(event) => updateItem(index, key, event.target.value)} />
                    )}
                  </td>
                ))}
                {enabledCustomFields.map((field) => (
                  <td key={field.key}>
                    <input
                      aria-label={`${field.name} for row ${index + 1}`}
                      value={item.customFields?.[field.key] || ""}
                      onChange={(event) => updateItem(index, "customFields", {
                        ...(item.customFields || {}),
                        [field.key]: event.target.value,
                      })}
                    />
                  </td>
                ))}
                <td className="purchase-size-cell"><input aria-label={`Size for row ${index + 1}`} type="text" value={item.size || ""} placeholder="e.g. 16*16" onChange={(event) => updateItem(index, "size", event.target.value)} /></td>
                <td className="purchase-size-result-cell"><output>{calculateSizeExpression(item.size) || "—"}</output></td>
                <td><input aria-label={`Quantity for row ${index + 1}`} type="number" value={item.qty} onChange={(event) => updateItem(index, "qty", event.target.value)} /></td>
                <td><select aria-label={`Unit for row ${index + 1}`} value={item.unit || "NONE"} onChange={(event) => updateItem(index, "unit", event.target.value)}><option>NONE</option><option>Sqf</option><option>Kmt</option><option>Nos</option><option>Kg</option></select></td>
                <td><input aria-label={`Price per unit for row ${index + 1}`} type="number" value={item.price} onChange={(event) => updateItem(index, "price", event.target.value)} /></td>
                <td><select aria-label={`Tax for row ${index + 1}`} value={item.tax || ""} onChange={(event) => updateItem(index, "tax", event.target.value)}><option value="">Select</option><option value="0">0%</option><option value="5">5%</option><option value="12">12%</option><option value="18">18%</option><option value="28">28%</option></select></td>
                <td><input aria-label={`Tax amount for row ${index + 1}`} value={displayAmount(itemTax(item))} readOnly /></td>
                {(itemSettings.discount === true || columns.discount) && (
                  <td><input aria-label={`Discount for row ${index + 1}`} type="number" min="0" max="100" value={item.discount || ""} onChange={(event) => updateItem(index, "discount", event.target.value)} /></td>
                )}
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
              {(itemSettings.discount === true || columns.discount) && <td />}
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
          <label><input type="checkbox" checked={roundOff} onChange={(event) => setRoundOff(event.target.checked)} /> Round Off</label>
          <input aria-label="Round off" />
          <strong>Total</strong>
          <input aria-label="Purchase total" value={displayAmount(total)} readOnly />
          <strong>Paid</strong>
          <input aria-label="Paid amount" type="number" min="0" value={paidAmount} onChange={(event) => setPaidAmount(event.target.value)} />
        </div>
      </div>

      {error && <p className="purchase-form-error" role="alert">{error}</p>}
      <footer className="purchase-footer">
        <input
          ref={billFileInput}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,.webp"
          aria-label="Upload purchase bill"
          hidden
          onChange={selectBillFile}
        />
        <button
          type="button"
          className="purchase-upload"
          title={billFileName || "Upload Bill"}
          onClick={() => billFileInput.current?.click()}
        >
          <FileUp size={16} /> {billFileName || "Upload Bill"}
        </button>
        <div>
          <button type="button" className="purchase-share">Share <ChevronDown size={15} /></button>
          <button type="button" className="purchase-save" onClick={save} disabled={saving}>
            {saving && <LoadingIndicator label="Saving purchase" />} {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </footer>
      {partyModalOpen && (
        <PartyModal
          onClose={() => setPartyModalOpen(false)}
          onSave={saveParty}
          error={partyModalError}
        />
      )}
    </section>
  );
}
