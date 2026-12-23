import { useMemo, useState } from "react";
import { FileSpreadsheet, Search, SlidersHorizontal } from "lucide-react";
import { useItemCategories } from "./useItemCategories";

const initialItems = [
  {
    id: 1,
    name: "Transport Bhopal to Jabalpur to Bhopal",
    category: "---",
    hsn: "---",
    itemCode: "---",
    purchasePrice: "25",
    purchaseTaxType: "Excluded",
    salePrice: "",
    saleTaxType: "Excluded",
    taxRate: "IGST@18%",
    openingQuantity: "",
    atPrice: "",
    asOfDate: "2026-12-11",
    currentQuantity: "620",
    minStock: "",
    location: "---",
  },
  {
    id: 2,
    name: "Aluminium Dome (132x500)",
    category: "---",
    hsn: "---",
    itemCode: "---",
    purchasePrice: "25",
    purchaseTaxType: "Excluded",
    salePrice: "",
    saleTaxType: "Excluded",
    taxRate: "IGST@18%",
    openingQuantity: "",
    atPrice: "",
    asOfDate: "2026-12-11",
    currentQuantity: "66000",
    minStock: "",
    location: "---",
  },
  {
    id: 3,
    name: "chai",
    category: "---",
    hsn: "---",
    itemCode: "---",
    purchasePrice: "",
    purchaseTaxType: "Excluded",
    salePrice: "",
    saleTaxType: "Excluded",
    taxRate: "None",
    openingQuantity: "",
    atPrice: "",
    asOfDate: "2026-12-11",
    currentQuantity: "",
    minStock: "",
    location: "---",
  },
];

const updateGroups = {
  Pricing: ["category", "hsn", "purchasePrice", "purchaseTaxType", "salePrice", "saleTaxType", "taxRate"],
  Stock: ["openingQuantity", "atPrice", "asOfDate", "currentQuantity", "minStock", "location"],
  "Item Information": ["category", "hsn", "itemCode"],
};

const taxRates = ["None", "IGST@5%", "IGST@12%", "IGST@18%", "CGST@9% + SGST@9%"];

function getUpdatedItemCount(items, savedItems, fields) {
  return items.filter((item) => {
    const savedItem = savedItems.find((saved) => saved.id === item.id);
    return fields.some((field) => item[field] !== savedItem[field]);
  }).length;
}

function renderCell(item, field, updateItem, options = {}) {
  const commonProps = {
    "aria-label": `${item.name} ${options.label}`,
    value: item[field],
    onChange: (event) => updateItem(item.id, field, event.target.value),
  };

  if (options.choices) {
    return (
      <select {...commonProps}>
        {options.choices.map((choice) => <option key={choice}>{choice}</option>)}
      </select>
    );
  }

  return (
    <input
      {...commonProps}
      type={options.type || "text"}
      min={options.type === "number" ? "0" : undefined}
      step={options.type === "number" ? "0.01" : undefined}
    />
  );
}

export default function BulkUpdateItemsPage() {
  const [items, setItems] = useState(initialItems);
  const [savedItems, setSavedItems] = useState(initialItems);
  const [activeTab, setActiveTab] = useState("Pricing");
  const [selectedIds, setSelectedIds] = useState([]);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const categoryNames = useItemCategories(items, setCategoryError);
  const categories = ["---", ...categoryNames.filter((category) => category !== "---")];

  const visibleItems = useMemo(
    () => items.filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase())),
    [items, query],
  );
  const selectedVisibleCount = visibleItems.filter((item) => selectedIds.includes(item.id)).length;
  const updates = {
    Pricing: getUpdatedItemCount(items, savedItems, updateGroups.Pricing),
    Stock: getUpdatedItemCount(items, savedItems, updateGroups.Stock),
    "Item Information": getUpdatedItemCount(items, savedItems, updateGroups["Item Information"]),
  };
  const hasUpdates = Object.values(updates).some((count) => count > 0);

  const updateItem = (id, field, value) => {
    setItems((current) => current.map((item) => item.id === id ? { ...item, [field]: value } : item));
  };

  const toggleItem = (id) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((selectedId) => selectedId !== id) : [...current, id],
    );
  };

  const toggleVisibleItems = () => {
    const visibleIds = visibleItems.map((item) => item.id);
    if (selectedVisibleCount === visibleIds.length) {
      setSelectedIds((current) => current.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((current) => [...new Set([...current, ...visibleIds])]);
    }
  };

  const applyTaxRate = (taxRate) => {
    setItems((current) => current.map((item) =>
      selectedIds.includes(item.id) ? { ...item, taxRate } : item,
    ));
  };

  const saveUpdates = () => {
    setSavedItems(items);
    setNotice("Item updates saved.");
  };

  const renderPriceField = (item, field, label) => (
    <label className="bulk-price-field">
      <span aria-hidden="true">₹</span>
      {renderCell(item, field, updateItem, { label, type: "number" })}
    </label>
  );

  return (
    <section className="bulk-update-page">
      <header className="bulk-update-heading">
        <h1>Bulk Update Items</h1>
        <button className="bulk-excel-button" type="button" onClick={() => setNotice("Excel upload is not available in this demo.")}>
          <FileSpreadsheet size={16} />
          Update Items via Excel
        </button>
      </header>
      {categoryError && <p className="bulk-category-error" role="alert">{categoryError}</p>}

      <section className="bulk-update-workspace" aria-label="Bulk item updates">
        <div className="bulk-update-tabs">
          <div className="bulk-update-tab-list" role="tablist" aria-label="Item fields">
            {Object.keys(updateGroups).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={activeTab === tab}
                className={activeTab === tab ? "active" : ""}
                onClick={() => setActiveTab(tab)}
              >
                {tab}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="bulk-search-toggle"
            aria-label={searchOpen ? "Close item search" : "Search items"}
            onClick={() => {
              setSearchOpen((open) => !open);
              setQuery("");
            }}
          >
            <Search size={19} />
          </button>
          {searchOpen && (
            <input
              className="bulk-search-input"
              autoFocus
              aria-label="Search items"
              placeholder="Search items"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          )}
        </div>

        <div className="bulk-selection-bar">
          <span>{selectedIds.length} items selected</span>
          <select
            aria-label="Update tax slab for selected items"
            disabled={selectedIds.length === 0}
            defaultValue=""
            onChange={(event) => {
              if (event.target.value) applyTaxRate(event.target.value);
              event.target.value = "";
            }}
          >
            <option value="">Update Tax Slab</option>
            {taxRates.map((rate) => <option key={rate} value={rate}>{rate}</option>)}
          </select>
        </div>

        <div className="bulk-table-scroll">
          <table className={`bulk-items-table bulk-items-${activeTab.toLowerCase().replace(" ", "-")}`}>
            <thead>
              <tr>
                <th className="bulk-checkbox-column">
                  <input
                    type="checkbox"
                    aria-label="Select all visible items"
                    checked={visibleItems.length > 0 && selectedVisibleCount === visibleItems.length}
                    onChange={toggleVisibleItems}
                  />
                </th>
                <th className="bulk-number-column">#</th>
                <th className="bulk-name-column">ITEM NAME*</th>
                {activeTab === "Pricing" && (
                  <>
                    <th>CATEGORY</th>
                    <th>ITEM HSN</th>
                    <th>PURCHASE PRICE</th>
                    <th>TAX TYPE</th>
                    <th>SALE PRICE</th>
                    <th>TAX TYPE</th>
                    <th>TAX RATE</th>
                  </>
                )}
                {activeTab === "Stock" && (
                  <>
                    <th>OPENING QUANTITY</th>
                    <th>AT PRICE</th>
                    <th>AS OF DATE</th>
                    <th>CURRENT QUANTITY</th>
                    <th>MIN. STOCK TO MAINTAIN</th>
                    <th>LOCATION</th>
                  </>
                )}
                {activeTab === "Item Information" && (
                  <>
                    <th>CATEGORY</th>
                    <th>ITEM HSN</th>
                    <th>ITEM CODE</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {visibleItems.map((item) => (
                <tr key={item.id}>
                  <td className="bulk-checkbox-column">
                    <input
                      type="checkbox"
                      aria-label={`Select ${item.name}`}
                      checked={selectedIds.includes(item.id)}
                      onChange={() => toggleItem(item.id)}
                    />
                  </td>
                  <td className="bulk-number-column">{items.indexOf(item) + 1}</td>
                  <td className="bulk-name-column">{item.name}</td>
                  {activeTab === "Pricing" && (
                    <>
                      <td>{renderCell(item, "category", updateItem, { label: "category", choices: categories })}</td>
                      <td>{renderCell(item, "hsn", updateItem, { label: "item HSN" })}</td>
                      <td>{renderPriceField(item, "purchasePrice", "purchase price")}</td>
                      <td>{renderCell(item, "purchaseTaxType", updateItem, { label: "purchase tax type", choices: ["Excluded", "Included"] })}</td>
                      <td>{renderPriceField(item, "salePrice", "sale price")}</td>
                      <td>{renderCell(item, "saleTaxType", updateItem, { label: "sale tax type", choices: ["Excluded", "Included"] })}</td>
                      <td>{renderCell(item, "taxRate", updateItem, { label: "tax rate", choices: taxRates })}</td>
                    </>
                  )}
                  {activeTab === "Stock" && (
                    <>
                      <td>{renderCell(item, "openingQuantity", updateItem, { label: "opening quantity", type: "number" })}</td>
                      <td>{renderPriceField(item, "atPrice", "stock at price")}</td>
                      <td>{renderCell(item, "asOfDate", updateItem, { label: "as of date", type: "date" })}</td>
                      <td>{renderCell(item, "currentQuantity", updateItem, { label: "current quantity", type: "number" })}</td>
                      <td>{renderCell(item, "minStock", updateItem, { label: "minimum stock", type: "number" })}</td>
                      <td>{renderCell(item, "location", updateItem, { label: "location" })}</td>
                    </>
                  )}
                  {activeTab === "Item Information" && (
                    <>
                      <td>{renderCell(item, "category", updateItem, { label: "category", choices: categories })}</td>
                      <td>{renderCell(item, "hsn", updateItem, { label: "item HSN" })}</td>
                      <td>{renderCell(item, "itemCode", updateItem, { label: "item code" })}</td>
                    </>
                  )}
                </tr>
              ))}
              {visibleItems.length === 0 && (
                <tr>
                  <td colSpan={activeTab === "Pricing" ? 10 : activeTab === "Stock" ? 9 : 6} className="bulk-empty-state">
                    No items found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <footer className="bulk-update-footer">
        <div className="bulk-update-counts" aria-live="polite">
          <span><strong>Pricing</strong> - {updates.Pricing} Updates,</span>
          <span><strong>Stock</strong> - {updates.Stock} Updates,</span>
          <span><strong>Item Information</strong> - {updates["Item Information"]} Updates</span>
        </div>
        {notice && <span className="bulk-update-notice" role="status">{notice}</span>}
        <button type="button" disabled={!hasUpdates} onClick={saveUpdates}>
          <SlidersHorizontal size={15} />
          Update Items
        </button>
      </footer>
    </section>
  );
}
