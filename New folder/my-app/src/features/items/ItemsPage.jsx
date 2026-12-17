import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ChevronDown,
  Download,
  Filter,
  ImagePlus,
  MoreVertical,
  Plus,
  Search,
  Settings,
  Share2,
  SlidersHorizontal,
  TriangleAlert,
  X,
} from "lucide-react";
import { createItem, listItems } from "./itemsApi";

const todayDate = new Date();
const localToday = `${todayDate.getFullYear()}-${String(todayDate.getMonth() + 1).padStart(2, "0")}-${String(todayDate.getDate()).padStart(2, "0")}`;

const blankItem = {
  name: "",
  type: "Product",
  category: "",
  unit: "",
  code: "",
  hsn: "",
  salePrice: "",
  purchasePrice: "",
  stock: "",
  tax: "None",
  openingQuantity: "",
  stockAtPrice: "",
  stockDate: localToday,
  minStock: "",
  location: "",
  onlinePrice: "",
  onlineDescription: "",
};

export function ItemModal({ onClose, onSave, variant = "default" }) {
  const [form, setForm] = useState(blankItem);
  const [activeTab, setActiveTab] = useState("Pricing");
  const formRef = useRef(null);

  const update = (key, value) => {
    setForm((previous) => ({ ...previous, [key]: value }));
  };

  const submit = async (keepOpen = false) => {
    if (!formRef.current.reportValidity()) return;
    const saved = await onSave(form, keepOpen);
    if (saved === false) return;
    if (keepOpen && saved !== false) {
      setForm(blankItem);
      setActiveTab("Pricing");
    }
  };

  const changeType = (type) => {
    update("type", type);
    if (type === "Service" && activeTab === "Stock") setActiveTab("Pricing");
  };

  return (
    <div className="item-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className={`item-modal${variant === "barcode" ? " item-modal-barcode" : ""}`} role="dialog" aria-modal="true" aria-labelledby="item-modal-title">
        <header className="item-modal-header">
          <h2 id="item-modal-title">Add Item</h2>
          <div className="item-type-switch" role="group" aria-label="Item type">
            <button
              className={form.type === "Product" ? "selected" : ""}
              onClick={() => changeType("Product")}
              type="button"
            >
              Product
            </button>
            <button
              className={`switch-track${form.type === "Service" ? " service" : ""}`}
              onClick={() => changeType(form.type === "Product" ? "Service" : "Product")}
              aria-label={`Switch to ${form.type === "Product" ? "Service" : "Product"}`}
              type="button"
            >
              <span />
            </button>
            <button
              className={form.type === "Service" ? "selected" : ""}
              onClick={() => changeType("Service")}
              type="button"
            >
              Service
            </button>
          </div>
          <div className="item-modal-tools">
            <button type="button" aria-label="Item settings"><Settings size={19} /></button>
            <button type="button" onClick={onClose} aria-label="Close dialog"><X size={23} /></button>
          </div>
        </header>

        <form ref={formRef} className="item-modal-form" onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}>
          <div className="item-form-fields">
            <label className="floating-field item-name-field">
              <span>{form.type === "Product" ? "Item Name *" : "Service Name *"}</span>
              <input
                autoFocus
                required
                value={form.name}
                onChange={(event) => update("name", event.target.value)}
              />
            </label>
            <label className="item-input-with-icon">
              <input
                placeholder={`${form.type === "Product" ? "Item" : "Service"} HSN`}
                value={form.hsn}
                onChange={(event) => update("hsn", event.target.value)}
              />
              <Search size={18} />
            </label>
            <label className="select-field unit-select">
              <span className="visually-hidden">Select Unit</span>
              <select value={form.unit} onChange={(event) => update("unit", event.target.value)}>
                <option value="">Select Unit</option>
                <option value="PCS">Pieces (PCS)</option>
                <option value="KG">Kilogram (KG)</option>
                <option value="LTR">Litre (LTR)</option>
                <option value="BOX">Box</option>
              </select>
            </label>
            <button className="add-image-button" type="button">
              <ImagePlus size={20} />
              Add Item Image
              <input type="file" accept="image/*" aria-label="Add item image" />
            </button>
            <label className="select-field">
              <span className="visually-hidden">Category</span>
              <select value={form.category} onChange={(event) => update("category", event.target.value)}>
                <option value="">Category</option>
                <option value="General">General</option>
                <option value="Beverages">Beverages</option>
                <option value="Other">Other</option>
              </select>
            </label>
            <div className="code-field">
              <input
                placeholder={`${form.type === "Product" ? "Item" : "Service"} Code`}
                value={form.code}
                onChange={(event) => update("code", event.target.value)}
              />
              <button type="button" onClick={() => update("code", `ITM-${Date.now().toString().slice(-5)}`)}>
                Assign Code
              </button>
            </div>
          </div>

          <div className="item-form-tabs" role="tablist" aria-label="Item information">
            {(form.type === "Product"
              ? ["Pricing", "Stock", "Online Store"]
              : ["Pricing", "Online Store"]
            ).map((tab) => (
              <button
                className={activeTab === tab ? "active" : ""}
                key={tab}
                onClick={() => setActiveTab(tab)}
                role="tab"
                aria-selected={activeTab === tab}
                type="button"
              >
                {tab}
              </button>
            ))}
          </div>

          {activeTab === "Pricing" ? (
            <div className={`item-pricing-panels${form.type === "Service" ? " service-pricing-panels" : ""}`}>
              <section className="pricing-panel sale-pricing-panel">
                <h3>Sale Price</h3>
                <div className="price-input-group">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Sale Price"
                    value={form.salePrice}
                    onChange={(event) => update("salePrice", event.target.value)}
                  />
                  <select aria-label="Sale price tax mode">
                    <option>Without Tax</option>
                    <option>With Tax</option>
                  </select>
                </div>
                <button className="add-wholesale" type="button">
                  <Plus size={16} /> Add Wholesale Price
                </button>
              </section>
              {form.type === "Product" && (
                <section className="pricing-panel">
                  <h3>Purchase Price</h3>
                  <div className="price-input-group">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Purchase Price"
                      value={form.purchasePrice}
                      onChange={(event) => update("purchasePrice", event.target.value)}
                    />
                    <select aria-label="Purchase price tax mode">
                      <option>Without Tax</option>
                      <option>With Tax</option>
                    </select>
                  </div>
                </section>
              )}
              <section className="pricing-panel">
                <h3>Taxes</h3>
                <label className="modal-select-label">
                  <span>Tax Rate</span>
                  <select value={form.tax} onChange={(event) => update("tax", event.target.value)}>
                    <option>None</option>
                    <option>GST 5%</option>
                    <option>GST 12%</option>
                    <option>GST 18%</option>
                  </select>
                </label>
              </section>
            </div>
          ) : activeTab === "Stock" ? (
            <section className="stock-form-grid">
              <label className="modal-input-label">
                <span>Opening Quantity</span>
                <input
                  type="number"
                  min="0"
                  value={form.openingQuantity}
                  onChange={(event) => update("openingQuantity", event.target.value)}
                />
              </label>
              <label className="modal-input-label">
                <span>At Price</span>
                <input
                  type="number"
                  min="0"
                  placeholder="At Price"
                  value={form.stockAtPrice}
                  onChange={(event) => update("stockAtPrice", event.target.value)}
                />
              </label>
              <label className="modal-input-label">
                <span>As Of Date</span>
                <input
                  type="date"
                  value={form.stockDate}
                  onChange={(event) => update("stockDate", event.target.value)}
                />
              </label>
              <label className="modal-input-label">
                <span>Min Stock To Maintain</span>
                <input
                  type="number"
                  min="0"
                  value={form.minStock}
                  onChange={(event) => update("minStock", event.target.value)}
                />
              </label>
              <label className="modal-input-label">
                <span>Location</span>
                <input
                  value={form.location}
                  onChange={(event) => update("location", event.target.value)}
                />
              </label>
            </section>
          ) : (
            <section className="online-store-form-grid">
              <label className="modal-input-label">
                <span>Online Store Price</span>
                <input
                  type="number"
                  min="0"
                  value={form.onlinePrice}
                  onChange={(event) => update("onlinePrice", event.target.value)}
                />
              </label>
              <label className="modal-input-label">
                <span>Description</span>
                <input
                  value={form.onlineDescription}
                  onChange={(event) => update("onlineDescription", event.target.value)}
                />
              </label>
            </section>
          )}
        </form>

        <footer className="item-modal-footer">
          <button type="button" className="save-new-button" onClick={() => submit(true)}>
            Save &amp; New
          </button>
          <button type="button" className="save-item-button" onClick={() => submit()}>
            Save
          </button>
        </footer>
      </section>
    </div>
  );
}

function ItemsPage() {
  const [items, setItems] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [activeTab, setActiveTab] = useState("Products");
  const [query, setQuery] = useState("");
  const [transactionQuery, setTransactionQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [loadingError, setLoadingError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    listItems({ limit: 200 }, controller.signal)
      .then((result) => {
        const loadedItems = result.data.map((item) => ({ ...item, transactions: [] }));
        setItems(loadedItems);
        setSelectedId(loadedItems[0]?.id ?? null);
      })
      .catch((error) => {
        if (error.name !== "AbortError") setLoadingError(error.message);
      });
    return () => controller.abort();
  }, []);

  const visibleItems = useMemo(() => {
    return items.filter((item) => {
      const matchesTab =
        activeTab === "Products" ? item.type === "Product" :
          activeTab === "Services" ? item.type === "Service" : true;
      return matchesTab && item.name.toLowerCase().includes(query.toLowerCase());
    });
  }, [activeTab, items, query]);
  const selectedItem = items.find((item) => item.id === selectedId);

  const saveItem = async (form, keepOpen) => {
    try {
      const { stock, ...payload } = form;
      const savedItem = await createItem({
        ...payload,
        openingQuantity: form.openingQuantity || stock || 0,
        unit: form.unit || "PCS",
      });
      const newItem = { ...savedItem, transactions: [] };
      setItems((previous) => [...previous, newItem]);
      setSelectedId(newItem.id);
      setActiveTab(newItem.type === "Service" ? "Services" : "Products");
      setLoadingError("");
      if (!keepOpen) setModalOpen(false);
      return true;
    } catch (error) {
      setLoadingError(error.message);
      return false;
    }
  };

  return (
    <div className="items-page">
      {loadingError && <p className="party-storage-error" role="alert">{loadingError}</p>}
      <nav className="items-tabs" aria-label="Item categories">
        {["Products", "Services", "Category", "Units"].map((tab) => (
          <button
            className={activeTab === tab ? "active" : ""}
            key={tab}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </nav>

      {activeTab === "Category" || activeTab === "Units" ? (
        <section className="item-auxiliary-page">
          <div className="item-auxiliary-heading">
            <h1>{activeTab}</h1>
          </div>
          <p>No {activeTab.toLowerCase()} added yet.</p>
        </section>
      ) : (
        <div className="item-workspace">
          <aside className="item-list-panel">
            <div className="item-list-toolbar">
              <label className="item-search">
                <Search size={17} />
                <input
                  aria-label="Search items"
                  placeholder="Search items"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              <button className="add-item-button" onClick={() => setModalOpen(true)}>
                <Plus size={17} />
                <span>Add Item</span>
                <ChevronDown size={16} />
              </button>
              <button className="item-list-more" aria-label="More item actions">
                <MoreVertical size={18} />
              </button>
            </div>
            <div className="item-list-head">
              <span>ITEM</span>
              <button aria-label="Filter items"><Filter size={13} /></button>
              <span>QUANTITY</span>
            </div>
            <div className="item-list-rows">
              {visibleItems.length ? visibleItems.map((item) => (
                <button
                  className={`item-list-row${selectedId === item.id ? " selected" : ""}`}
                  key={item.id}
                  onClick={() => setSelectedId(item.id)}
                >
                  <span>{item.name}</span>
                  <span className={item.stock === 0 ? "zero-stock" : ""}>{item.stock}</span>
                  <MoreVertical size={16} />
                </button>
              )) : (
                <p className="empty-items">No items found.</p>
              )}
            </div>
          </aside>

          <section className="item-details-panel">
            {selectedItem ? (
              <>
                <div className="item-summary-panel">
                  <div className="item-summary-title">
                    <h1>{selectedItem.name}</h1>
                    <button aria-label="Share item"><Share2 size={17} /></button>
                  </div>
                  <div className="item-summary-body">
                    <div className="item-prices">
                      <p>SALE PRICE: <strong>₹ {Number(selectedItem.salePrice).toFixed(2)}</strong> <span>(excl)</span></p>
                      <p>PURCHASE PRICE: <strong>₹ {Number(selectedItem.purchasePrice).toFixed(2)}</strong> <span>(excl)</span></p>
                    </div>
                    <div className="item-stock-details">
                      <button className="adjust-item-button">
                        <SlidersHorizontal size={15} /> ADJUST ITEM
                      </button>
                      <p><TriangleAlert size={16} /> STOCK QUANTITY: <strong>{selectedItem.stock}</strong></p>
                      <p>STOCK VALUE: <strong>₹ {(selectedItem.stock * selectedItem.purchasePrice).toFixed(2)}</strong></p>
                    </div>
                  </div>
                </div>

                <section className="item-transactions-panel">
                  <div className="transactions-heading">
                    <h2>TRANSACTIONS</h2>
                    <label className="transaction-filter">
                      <Search size={17} />
                      <input
                        aria-label="Search transactions"
                        value={transactionQuery}
                        onChange={(event) => setTransactionQuery(event.target.value)}
                      />
                    </label>
                    <button aria-label="Download transactions"><Download size={18} /></button>
                  </div>
                  <div className="transaction-table-wrap">
                    <table className="item-transactions-table">
                      <thead>
                        <tr>
                          <th aria-label="Status" />
                          <th>TYPE <Filter size={13} /></th>
                          <th>INVOICE/REF. <Filter size={13} /></th>
                          <th>NAME <Filter size={13} /></th>
                          <th>DATE <ArrowDown size={14} /></th>
                          <th>QUANTITY <Filter size={13} /></th>
                          <th>PRICE/UNIT <Filter size={13} /></th>
                          <th>STATUS <Filter size={13} /></th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {selectedItem.transactions
                          .filter((transaction) =>
                            `${transaction.type} ${transaction.name} ${transaction.invoice}`
                              .toLowerCase()
                              .includes(transactionQuery.toLowerCase()),
                          )
                          .map((transaction, index) => (
                            <tr key={`${transaction.invoice}-${index}`}>
                              <td><span className="transaction-status-dot" /></td>
                              <td>{transaction.type}</td>
                              <td>{transaction.invoice}</td>
                              <td>{transaction.name}</td>
                              <td>{transaction.date}</td>
                              <td>{transaction.quantity}</td>
                              <td className="transaction-price">{transaction.price}</td>
                              <td>{transaction.status}</td>
                              <td><MoreVertical size={16} /></td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            ) : (
              <div className="item-detail-empty">
                <ShoppingBagIcon />
                <h2>Select an item</h2>
                <p>Choose an item from the list to see its details and transactions.</p>
              </div>
            )}
          </section>
        </div>
      )}

      {modalOpen && <ItemModal onClose={() => setModalOpen(false)} onSave={saveItem} />}
    </div>
  );
}

function ShoppingBagIcon() {
  return <ImagePlus size={32} />;
}

export default ItemsPage;
