import { useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  ArrowDown,
  Download,
  Filter,
  ImagePlus,
  MoreVertical,
  PackageOpen,
  Plus,
  Search,
  Settings,
  Share2,
  SlidersHorizontal,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  bulkUpdateItems, createItem, createItemCategory, createUnit, deleteItemCategory, deleteUnit,
  listItemCategories, listItems, listUnits, updateItem, updateItemCategory, updateUnit,
} from "./itemsApi";
import { resizeImageForUpload } from "@/shared/utils/imageUpload";
import { getActiveBusinessId } from "@/features/businesses/businessStorage";
import { LoadingIndicator } from "@/shared/components/LoadingIndicator";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";

const todayDate = new Date();
const localToday = `${todayDate.getFullYear()}-${String(todayDate.getMonth() + 1).padStart(2, "0")}-${String(todayDate.getDate()).padStart(2, "0")}`;

const blankItem = {
  name: "",
  imageUrl: "",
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
  customFields: {},
  mrp: "",
  wholesalePrice: "",
  discount: "",
  serial: "",
  batch: "",
  expiry: "",
  manufacturingDate: "",
  model: "",
  size: "",
};
const uncategorizedKey = "__uncategorized__";
const uncategorizedLabel = "Items not in any Category";
const createBlankItem = (type) => ({ ...blankItem, type });

export function ItemModal({ onClose, onSave, categories = [], units = [], customFields = [], itemSettings = {}, variant = "default", initialType = "Product" }) {
  const { confirm, dialog } = useConfirmDialog();
  const [form, setForm] = useState(() => createBlankItem(initialType));
  const [activeTab, setActiveTab] = useState("Pricing");
  const [imageError, setImageError] = useState("");
  const [wholesaleOpen, setWholesaleOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const formRef = useRef(null);
  const requestClose = async () => {
    if (saving) return;
    if (await confirm({
      title: "Close Item Form?",
      message: "Your unsaved item changes will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) onClose();
  };

  const update = (key, value) => {
    setForm((previous) => ({ ...previous, [key]: value }));
  };

  const selectImage = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setImageError("");
    try {
      const imageUrl = await resizeImageForUpload(file, {
        maxWidth: 480,
        maxHeight: 480,
        maxDataUrlLength: 45_000,
      });
      update("imageUrl", imageUrl);
    } catch (error) {
      setImageError(error.message || "The selected image could not be processed.");
    }
  };

  const submit = async (keepOpen = false) => {
    if (saving || !formRef.current.reportValidity()) return;
    setSaving(true);
    try {
      const saved = await onSave(form, keepOpen);
      if (saved === false) return;
      if (keepOpen && saved !== false) {
        setForm(createBlankItem(form.type));
        setActiveTab("Pricing");
        setImageError("");
      }
    } finally {
      setSaving(false);
    }
  };

  const changeType = (type) => {
    update("type", type);
    if (type === "Service" && activeTab !== "Pricing") setActiveTab("Pricing");
  };
  const updateCustomField = (key, value) => {
    setForm((previous) => ({
      ...previous,
      customFields: { ...(previous.customFields || {}), [key]: value },
    }));
  };

  return (
    <div className="item-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) requestClose();
    }}>
      {dialog}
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
            <button type="button" onClick={requestClose} aria-label="Close dialog" disabled={saving}><X size={23} /></button>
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
                <option value="NONE">NONE</option>
                {[
                  { name: "Pieces", shortName: "PCS" },
                  { name: "Kilogram", shortName: "KG" },
                  { name: "Litre", shortName: "LTR" },
                  { name: "Box", shortName: "BOX" },
                  ...units,
                ]
                  .filter((unit, index, list) => list.findIndex((candidate) =>
                    (candidate.shortName || candidate.name) === (unit.shortName || unit.name),
                  ) === index)
                  .map((unit) => (
                    <option key={unit.id || unit.shortName || unit.name} value={unit.shortName || unit.name}>
                      {unit.name}{unit.shortName ? ` (${unit.shortName})` : ""}
                    </option>
                  ))}
              </select>
            </label>
            <label className="add-image-button">
              {form.imageUrl
                ? <img className="item-image-upload-preview" src={form.imageUrl} alt="Item preview" />
                : <ImagePlus size={20} />}
              {form.imageUrl ? "Change Item Image" : "Add Item Image"}
              <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Add item image" onChange={selectImage} />
            </label>
            {form.imageUrl && (
              <button type="button" className="remove-item-image" onClick={() => update("imageUrl", "")}>
                Remove image
              </button>
            )}
            {imageError && <p className="item-image-error" role="alert">{imageError}</p>}
            <label className="select-field">
              <span className="visually-hidden">Category</span>
              <select value={form.category} onChange={(event) => update("category", event.target.value)}>
                <option value="">Category</option>
                {categories.map((category) => <option key={category}>{category}</option>)}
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
            {customFields.map((field) => (
              <label className="floating-field" key={field.key}>
                <span>{field.name}</span>
                <input
                  value={form.customFields?.[field.key] || ""}
                  onChange={(event) => updateCustomField(field.key, event.target.value)}
                />
              </label>
            ))}
            {itemSettings.mrp && (
              <label className="floating-field">
                <span>{itemSettings.labels?.mrp || "MRP"}</span>
                <input type="number" min="0" value={form.mrp} onChange={(event) => update("mrp", event.target.value)} />
              </label>
            )}
            {itemSettings.serial && (
              <label className="floating-field">
                <span>{itemSettings.labels?.serial || "Serial No."}</span>
                <input value={form.serial} onChange={(event) => update("serial", event.target.value)} />
              </label>
            )}
            {itemSettings.batch && (
              <label className="floating-field">
                <span>{itemSettings.labels?.batch || "Batch No."}</span>
                <input value={form.batch} onChange={(event) => update("batch", event.target.value)} />
              </label>
            )}
            {itemSettings.expiry && (
              <label className="floating-field">
                <span>{itemSettings.labels?.expiry || "Exp. Date"}</span>
                <input type="text" value={form.expiry} placeholder={itemSettings.expiryFormat || "mm/yy"} onChange={(event) => update("expiry", event.target.value)} />
              </label>
            )}
            {itemSettings.manufacturingDate && (
              <label className="floating-field">
                <span>{itemSettings.labels?.manufacturingDate || "Mfg. Date"}</span>
                <input type="text" value={form.manufacturingDate} placeholder={itemSettings.manufacturingDateFormat || "dd/mm/yy"} onChange={(event) => update("manufacturingDate", event.target.value)} />
              </label>
            )}
            {itemSettings.model && (
              <label className="floating-field">
                <span>{itemSettings.labels?.model || "Model No."}</span>
                <input value={form.model} onChange={(event) => update("model", event.target.value)} />
              </label>
            )}
            {itemSettings.size && (
              <label className="floating-field">
                <span>{itemSettings.labels?.size || "Size"}</span>
                <input value={form.size} placeholder="e.g. 16*16" onChange={(event) => update("size", event.target.value)} />
              </label>
            )}
          </div>

          <div className="item-form-tabs" role="tablist" aria-label="Item information">
            {(form.type === "Product" ? ["Pricing", "Stock", "Online Store"] : ["Pricing"]).map((tab) => (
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
                {itemSettings.wholesalePrice && (wholesaleOpen || form.wholesalePrice) ? (
                  <label className="modal-input-label">
                    <span>Wholesale Price</span>
                    <input type="number" min="0" step="0.01" value={form.wholesalePrice} onChange={(event) => update("wholesalePrice", event.target.value)} />
                  </label>
                ) : itemSettings.wholesalePrice ? (
                  <button className="add-wholesale" type="button" onClick={() => setWholesaleOpen(true)}>
                    <Plus size={16} /> Add Wholesale Price
                  </button>
                ) : null}
                {itemSettings.discount && (
                  <label className="modal-input-label">
                    <span>Default Discount (%)</span>
                    <input type="number" min="0" max="100" step="0.01" value={form.discount} onChange={(event) => update("discount", event.target.value)} />
                  </label>
                )}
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
          <button type="button" className="save-new-button" onClick={() => submit(true)} disabled={saving}>
            {saving && <LoadingIndicator label="Saving item" />} Save &amp; New
          </button>
          <button type="button" className="save-item-button" onClick={() => submit()} disabled={saving}>
            {saving && <LoadingIndicator label="Saving item" />} {saving ? "Saving..." : "Save"}
          </button>
        </footer>
      </section>
    </div>
  );
}

function ItemsPage() {
  const { confirm, dialog } = useConfirmDialog();
  const navigate = useNavigate();
  const settingsBusiness = useSelector((state) => {
    const activeId = getActiveBusinessId();
    return (state.businesses || []).find((entry) => entry.id === activeId)
      || (state.businesses || [])[0]
      || null;
  });
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [units, setUnits] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [selectedUnitId, setSelectedUnitId] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(uncategorizedKey);
  const [activeTab, setActiveTab] = useState("Products");
  const [query, setQuery] = useState("");
  const [transactionQuery, setTransactionQuery] = useState("");
  const [categorySearch, setCategorySearch] = useState("");
  const [categoryItemSearch, setCategoryItemSearch] = useState("");
  const [moveItemSearch, setMoveItemSearch] = useState("");
  const [unitSearch, setUnitSearch] = useState("");
  const [unitMenuId, setUnitMenuId] = useState(null);
  const [categoryMenu, setCategoryMenu] = useState(null);
  const [itemMenuPosition, setItemMenuPosition] = useState(null);
  const [itemMenuOpen, setItemMenuOpen] = useState(false);
  const [unitEditor, setUnitEditor] = useState(null);
  const [unitEditorError, setUnitEditorError] = useState("");
  const [unitSaving, setUnitSaving] = useState(false);
  const [conversionModalOpen, setConversionModalOpen] = useState(false);
  const [conversionBaseUnitId, setConversionBaseUnitId] = useState("");
  const [conversionSecondaryUnitId, setConversionSecondaryUnitId] = useState("");
  const [conversionRate, setConversionRate] = useState("0");
  const [conversionError, setConversionError] = useState("");
  const [conversionSaving, setConversionSaving] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [moveItemsModalOpen, setMoveItemsModalOpen] = useState(false);
  const [categoryName, setCategoryName] = useState("");
  const [selectedMoveItemIds, setSelectedMoveItemIds] = useState([]);
  const [categoryError, setCategoryError] = useState("");
  const [categorySaving, setCategorySaving] = useState(false);
  const [movingItems, setMovingItems] = useState(false);
  const [loadingError, setLoadingError] = useState("");
  const requestClose = (title, closeAction, disabled = false) => async () => {
    if (disabled) return;
    if (await confirm({
      title: `Close ${title}?`,
      message: "Your unsaved changes will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) closeAction();
  };
  const itemCustomFields = Array.isArray(settingsBusiness?.settings?.item?.customFields)
    ? settingsBusiness.settings.item.customFields
      .map((field, index) => ({ ...field, key: `customField_${index}` }))
      .filter((field) => field.enabled && String(field.name || "").trim())
    : [];

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      listItems({ limit: 200 }, controller.signal),
      listItemCategories(controller.signal),
      listUnits(controller.signal),
    ])
      .then(([result, categoryResult, unitResult]) => {
        const loadedItems = result.data.map((item) => ({ ...item, transactions: [] }));
        setItems(loadedItems);
        setCategories(categoryResult.data);
        setUnits(unitResult.data);
        setSelectedId(loadedItems[0]?.id ?? null);
        setSelectedUnitId(unitResult.data[0]?.id ?? null);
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
  const selectedUnit = units.find((unit) => unit.id === selectedUnitId);

  const categoryNames = useMemo(() => {
    const names = new Map();
    categories.forEach((category) => names.set(category.name.toLowerCase(), category.name));
    items.forEach((item) => {
      if (item.category?.trim() && !names.has(item.category.trim().toLowerCase())) {
        names.set(item.category.trim().toLowerCase(), item.category.trim());
      }
    });
    return [...names.values()].sort((a, b) => a.localeCompare(b));
  }, [categories, items]);

  const categoryCounts = useMemo(() => {
    const counts = new Map();
    items.forEach((item) => {
      const key = item.category?.trim().toLowerCase() || uncategorizedKey;
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return counts;
  }, [items]);

  const visibleCategories = categoryNames.filter((name) =>
    name.toLowerCase().includes(categorySearch.trim().toLowerCase()),
  );
  const currentCategoryItems = items.filter((item) => (
    selectedCategory === uncategorizedKey
      ? !item.category?.trim()
      : item.category?.trim().toLowerCase() === selectedCategory.toLowerCase()
  ));
  const filteredCategoryItems = currentCategoryItems.filter((item) =>
    item.name.toLowerCase().includes(categoryItemSearch.trim().toLowerCase()),
  );
  const moveCandidates = items.filter((item) => (
    selectedCategory === uncategorizedKey
      ? Boolean(item.category?.trim())
      : item.category?.trim().toLowerCase() !== selectedCategory.toLowerCase()
  ) && item.name.toLowerCase().includes(moveItemSearch.trim().toLowerCase()));
  const visibleUnits = units.filter((unit) =>
    `${unit.name} ${unit.shortName || ""}`.toLowerCase().includes(unitSearch.trim().toLowerCase()),
  );

  const openCategoryDialog = () => {
    setCategoryName("");
    setCategoryError("");
    setEditingCategoryId(null);
    setCategoryModalOpen(true);
  };

  const saveCategory = async (event) => {
    event.preventDefault();
    const name = categoryName.trim();
    if (!name) {
      setCategoryError("Enter a category name.");
      return;
    }

    setCategorySaving(true);
    setCategoryError("");
    try {
      const editingCategory = categories.find((category) => category.id === editingCategoryId);
      if (editingCategory && categories.some((category) =>
        category.id !== editingCategory.id && category.name.toLowerCase() === name.toLowerCase(),
      )) {
        setCategoryError("A category with this name already exists.");
        return;
      }

      const savedCategory = editingCategory
        ? await updateItemCategory(editingCategory.id, name)
        : await createItemCategory(name);
      if (editingCategory) {
        const affectedItems = items.filter((item) =>
          item.category?.trim().toLowerCase() === editingCategory.name.toLowerCase(),
        );
        if (affectedItems.length) {
          await bulkUpdateItems(affectedItems.map((item) => ({
            id: item.id,
            data: { category: name },
          })));
          setItems((previous) => previous.map((item) => (
            item.category?.trim().toLowerCase() === editingCategory.name.toLowerCase()
              ? { ...item, category: name }
              : item
          )));
        }
        setCategories((previous) => previous.map((category) => (
          category.id === savedCategory.id ? savedCategory : category
        )));
        if (selectedCategory === editingCategory.name) setSelectedCategory(name);
      } else {
        setCategories((previous) => [...previous, savedCategory]);
        setSelectedCategory(savedCategory.name);
      }
      setCategorySearch("");
      setCategoryModalOpen(false);
      setEditingCategoryId(null);
    } catch (error) {
      setCategoryError(error.message || "The category could not be created.");
    } finally {
      setCategorySaving(false);
    }
  };

  const removeCategory = async (name) => {
    const category = categories.find((entry) => entry.name === name);
    if (!category || !await confirm({
      title: "Delete Category?",
      message: `Delete "${name}"? Items in this category will become uncategorized.`,
      confirmLabel: "Delete category",
      destructive: true,
    })) return;
    setCategoryMenu(null);
    try {
      const affectedItems = items.filter((item) =>
        item.category?.trim().toLowerCase() === name.toLowerCase(),
      );
      if (affectedItems.length) {
        await bulkUpdateItems(affectedItems.map((item) => ({ id: item.id, data: { category: "" } })));
      }
      await deleteItemCategory(category.id);
      setItems((previous) => previous.map((item) => (
        item.category?.trim().toLowerCase() === name.toLowerCase() ? { ...item, category: "" } : item
      )));
      setCategories((previous) => previous.filter((entry) => entry.id !== category.id));
      if (selectedCategory === name) setSelectedCategory(uncategorizedKey);
    } catch (error) {
      setLoadingError(error.message || "The category could not be deleted.");
    }
  };

  const toggleItemMenu = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setItemMenuPosition({
      top: Math.min(rect.bottom + 4, window.innerHeight - 190),
      left: Math.min(rect.right - 8, window.innerWidth - 205),
    });
    setItemMenuOpen((open) => !open);
  };

  const toggleCategoryMenu = (event, name) => {
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    setCategoryMenu((current) => current?.name === name ? null : {
      name,
      top: Math.min(rect.bottom + 2, window.innerHeight - 80),
      left: Math.min(rect.right - 10, window.innerWidth - 165),
    });
  };

  const moveSelectedItems = async () => {
    const selectedItems = items.filter((item) => selectedMoveItemIds.includes(item.id));
    if (!selectedItems.length) {
      setCategoryError("Select at least one item to move.");
      return;
    }

    setMovingItems(true);
    setCategoryError("");
    const targetCategory = selectedCategory === uncategorizedKey ? "" : selectedCategory;
    try {
      for (const item of selectedItems) {
        const updatedItem = await updateItem(item.id, { category: targetCategory });
        setItems((previous) => previous.map((entry) => (
          entry.id === updatedItem.id ? { ...entry, ...updatedItem } : entry
        )));
      }
      setSelectedMoveItemIds([]);
      setMoveItemSearch("");
      setMoveItemsModalOpen(false);
    } catch (error) {
      setCategoryError(error.message || "Some items could not be moved.");
    } finally {
      setMovingItems(false);
    }
  };

  const saveUnit = async (event, keepOpen = false) => {
    event.preventDefault();
    const name = unitEditor?.name?.trim();
    const shortName = unitEditor?.shortName?.trim();
    if (!name) {
      setUnitEditorError("Enter a unit name.");
      return;
    }

    setUnitSaving(true);
    setUnitEditorError("");
    try {
      const savedUnit = unitEditor.mode === "create"
        ? await createUnit({ name, shortName })
        : await updateUnit(unitEditor.id, { name, shortName });
      setUnits((current) => unitEditor.mode === "create"
        ? [...current, savedUnit]
        : current.map((unit) => unit.id === savedUnit.id ? savedUnit : unit));
      setSelectedUnitId(savedUnit.id);
      setUnitEditor(keepOpen && unitEditor.mode === "create"
        ? { mode: "create", name: "", shortName: "" }
        : null);
    } catch (error) {
      setUnitEditorError(error.message || "The unit could not be saved.");
    } finally {
      setUnitSaving(false);
    }
  };

  const removeUnit = async (unit) => {
    if (!await confirm({
      title: "Delete Unit?",
      message: `Delete "${unit.name}"?`,
      confirmLabel: "Delete unit",
      destructive: true,
    })) return;
    setUnitMenuId(null);
    try {
      await deleteUnit(unit.id);
      const remaining = units.filter((entry) => entry.id !== unit.id);
      setUnits(remaining);
      if (selectedUnitId === unit.id) setSelectedUnitId(remaining[0]?.id ?? null);
    } catch (error) {
      setLoadingError(error.message || "The unit could not be deleted.");
    }
  };

  const saveConversion = async (event, keepOpen = false) => {
    event.preventDefault();
    if (!selectedUnit) return;
    const baseUnit = units.find((unit) => unit.id === conversionBaseUnitId);
    const secondaryUnit = units.find((unit) => unit.id === conversionSecondaryUnitId);
    const rate = Number(conversionRate);
    if (!baseUnit || !secondaryUnit || baseUnit.id === secondaryUnit.id || !Number.isFinite(rate) || rate <= 0) {
      setConversionError("Choose two different units and enter a conversion rate greater than zero.");
      return;
    }
    if (baseUnit.conversions?.some((conversion) =>
      conversion.baseUnitId === baseUnit.id && conversion.secondaryUnitId === secondaryUnit.id,
    )) {
      setConversionError("This unit conversion already exists.");
      return;
    }

    setConversionSaving(true);
    setConversionError("");
    try {
      const conversion = {
        baseUnitId: baseUnit.id,
        baseUnitName: baseUnit.name,
        baseUnitShortName: baseUnit.shortName || "",
        rate,
        secondaryUnitId: secondaryUnit.id,
        secondaryUnitName: secondaryUnit.name,
        secondaryUnitShortName: secondaryUnit.shortName || "",
      };
      const updatedUnit = await updateUnit(baseUnit.id, {
        conversions: [...(baseUnit.conversions || []), conversion],
      });
      setUnits((current) => current.map((unit) => unit.id === updatedUnit.id ? updatedUnit : unit));
      setSelectedUnitId(baseUnit.id);
      if (keepOpen) {
        setConversionBaseUnitId(baseUnit.id);
        setConversionSecondaryUnitId("");
        setConversionRate("0");
      } else {
        setConversionModalOpen(false);
      }
    } catch (error) {
      setConversionError(error.message || "The conversion could not be saved.");
    } finally {
      setConversionSaving(false);
    }
  };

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
      {dialog}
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

      {activeTab === "Category" ? (
        <section className="item-category-workspace">
          <aside className="item-category-list-panel">
            <div className="item-category-toolbar">
              <label className={`item-category-search${categorySearch ? " expanded" : ""}`}>
                <Search size={17} />
                <input
                  aria-label="Search categories"
                  placeholder="Search category"
                  value={categorySearch}
                  onChange={(event) => setCategorySearch(event.target.value)}
                />
              </label>
              <button className="item-category-add" type="button" onClick={openCategoryDialog}>
                <Plus size={16} /> Add Category
              </button>
            </div>
            <div className="item-category-list-heading">
              <span>CATEGORY</span>
              <span>ITEM</span>
            </div>
            <div className="item-category-list">
              <div
                className={`item-category-row${selectedCategory === uncategorizedKey ? " selected" : ""}`}
              >
                <button type="button" className="item-category-select" onClick={() => setSelectedCategory(uncategorizedKey)}>
                  <span>{uncategorizedLabel}</span>
                  <strong>{categoryCounts.get(uncategorizedKey) || 0}</strong>
                </button>
                <button
                  type="button"
                  className="item-category-menu-trigger"
                  aria-label={`Actions for ${uncategorizedLabel}`}
                  aria-expanded={categoryMenu?.name === uncategorizedKey}
                  onClick={(event) => toggleCategoryMenu(event, uncategorizedKey)}
                >
                  <MoreVertical size={16} />
                </button>
              </div>
              {visibleCategories.map((name) => (
                <div
                  className={`item-category-row${selectedCategory === name ? " selected" : ""}`}
                  key={name}
                >
                  <button type="button" className="item-category-select" onClick={() => setSelectedCategory(name)}>
                    <span>{name}</span>
                    <strong>{categoryCounts.get(name.toLowerCase()) || 0}</strong>
                  </button>
                  <button
                    type="button"
                    className="item-category-menu-trigger"
                    aria-label={`Actions for ${name}`}
                    aria-expanded={categoryMenu?.name === name}
                    onClick={(event) => toggleCategoryMenu(event, name)}
                  >
                    <MoreVertical size={16} />
                  </button>
                </div>
              ))}
              {visibleCategories.length === 0 && categorySearch && (
                <p className="item-category-empty">No categories match your search.</p>
              )}
            </div>
          </aside>

          <section className="item-category-detail-panel">
            <header className="item-category-detail-header">
              <div>
                <h1>{selectedCategory === uncategorizedKey ? "ITEMS NOT IN ANY CATEGORY" : selectedCategory.toUpperCase()}</h1>
                <span>{currentCategoryItems.length}</span>
              </div>
              <button
                type="button"
                className="item-category-move-button"
                onClick={() => {
                  setCategoryError("");
                  setSelectedMoveItemIds([]);
                  setMoveItemSearch("");
                  setMoveItemsModalOpen(true);
                }}
              >
                Move To This Category
              </button>
            </header>
            <div className="item-category-items-panel">
              <div className="item-category-items-heading">
                <h2>ITEMS</h2>
                <label>
                  <Search size={16} />
                  <input
                    aria-label="Search items in category"
                    placeholder="Search items"
                    value={categoryItemSearch}
                    onChange={(event) => setCategoryItemSearch(event.target.value)}
                  />
                </label>
              </div>
              {categoryError && !categoryModalOpen && !moveItemsModalOpen && (
                <p className="item-category-error" role="alert">{categoryError}</p>
              )}
              <div className="item-category-table-wrap">
                <table className="item-category-table">
                  <thead>
                    <tr><th>NAME <Filter size={13} /></th><th>QUANTITY <Filter size={13} /></th><th>STOCK VALUE <Filter size={13} /></th></tr>
                  </thead>
                  <tbody>
                    {filteredCategoryItems.map((item) => (
                      <tr key={item.id}>
                        <td>{item.name}</td>
                        <td>{Number(item.stock || 0)}</td>
                        <td>₹ {(Number(item.stock || 0) * Number(item.purchasePrice || 0)).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredCategoryItems.length === 0 && (
                  <p className="item-category-empty">
                    {categoryItemSearch ? "No items match your search." : "There are no items in this category."}
                  </p>
                )}
              </div>
            </div>
          </section>
        </section>
      ) : activeTab === "Units" ? (
        <section className="item-category-workspace">
          <aside className="item-category-list-panel item-unit-list-panel">
            <div className="item-category-toolbar">
              <label className={`item-category-search${unitSearch ? " expanded" : ""}`}>
                <Search size={17} />
                <input
                  aria-label="Search units"
                  placeholder="Search units"
                  value={unitSearch}
                  onChange={(event) => setUnitSearch(event.target.value)}
                />
              </label>
              <button
                type="button"
                className="item-category-add"
                onClick={() => {
                  setUnitEditorError("");
                  setUnitEditor({ mode: "create", name: "", shortName: "" });
                }}
              >
                <Plus size={16} /> Add Units
              </button>
            </div>
            <div className="item-unit-list-heading">
              <span>FULLNAME</span>
              <span>SHORTNAME</span>
            </div>
            <div className="item-unit-list">
              {visibleUnits.map((unit) => (
                <div className={`item-unit-row${selectedUnitId === unit.id ? " selected" : ""}`} key={unit.id}>
                  <button type="button" className="item-unit-select" onClick={() => setSelectedUnitId(unit.id)}>
                    <span>{unit.name}</span>
                    <span>{unit.shortName || "—"}</span>
                  </button>
                  <button
                    type="button"
                    className="item-unit-menu-trigger"
                    aria-label={`Actions for ${unit.name}`}
                    aria-expanded={unitMenuId === unit.id}
                    onClick={() => setUnitMenuId((current) => current === unit.id ? null : unit.id)}
                  >
                    <MoreVertical size={16} />
                  </button>
                  {unitMenuId === unit.id && (
                    <div className="item-unit-menu" role="menu">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setUnitEditorError("");
                          setUnitEditor({ mode: "edit", ...unit });
                          setUnitMenuId(null);
                        }}
                      >
                        View/Edit
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={unit.isDefault}
                        title={unit.isDefault ? "Default units cannot be deleted." : undefined}
                        onClick={() => removeUnit(unit)}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {visibleUnits.length === 0 && <p className="item-category-empty">No units found.</p>}
            </div>
          </aside>
          <section className="item-category-detail-panel">
            <header className="item-category-detail-header">
              <div><h1>{selectedUnit?.name.toUpperCase() || "UNITS"}</h1></div>
              <button
                type="button"
                className="item-category-move-button"
                disabled={!selectedUnit || units.length < 2}
                onClick={() => {
                  setConversionBaseUnitId(selectedUnit?.id || "");
                  setConversionSecondaryUnitId("");
                  setConversionRate("0");
                  setConversionError("");
                  setConversionModalOpen(true);
                }}
              >
                Add Conversion
              </button>
            </header>
            <div className="item-category-items-panel">
              <div className="item-category-items-heading">
                <h2>UNITS</h2>
                <label>
                  <Search size={16} />
                  <input aria-label="Search conversions" placeholder="Search conversions" value={transactionQuery} onChange={(event) => setTransactionQuery(event.target.value)} />
                </label>
              </div>
              <div className="item-category-table-wrap">
                <table className="item-category-table item-unit-conversion-table">
                  <thead><tr><th /><th>CONVERSION</th></tr></thead>
                  <tbody>
                    {(selectedUnit?.conversions || [])
                      .filter((conversion) => {
                        const baseName = units.find((unit) => unit.id === conversion.baseUnitId)?.name
                          || conversion.baseUnitName
                          || selectedUnit.name;
                        const secondaryName = units.find((unit) => unit.id === conversion.secondaryUnitId)?.name
                          || conversion.secondaryUnitName
                          || conversion.unitName
                          || "";
                        const rate = conversion.rate ?? conversion.factor ?? "";
                        return `${baseName} ${secondaryName} ${rate}`.toLowerCase().includes(transactionQuery.toLowerCase());
                      })
                      .map((conversion, index) => {
                        const baseUnit = units.find((unit) => unit.id === conversion.baseUnitId);
                        const secondaryUnit = units.find((unit) => unit.id === conversion.secondaryUnitId);
                        const baseName = baseUnit?.name || conversion.baseUnitName || selectedUnit.name;
                        const baseShortName = baseUnit?.shortName || conversion.baseUnitShortName;
                        const secondaryName = secondaryUnit?.name || conversion.secondaryUnitName || conversion.unitName;
                        const secondaryShortName = secondaryUnit?.shortName || conversion.secondaryUnitShortName;
                        return (
                          <tr key={`${conversion.baseUnitId || conversion.unitName}-${conversion.secondaryUnitId || index}`}>
                            <td>{index + 1}</td>
                            <td>
                              1 {baseName}{baseShortName ? ` (${baseShortName})` : ""}
                              {" = "}{conversion.rate ?? conversion.factor}
                              {" "}{secondaryName}{secondaryShortName ? ` (${secondaryShortName})` : ""}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
                {(!selectedUnit || selectedUnit.conversions?.length === 0) && (
                  <p className="item-category-empty">No Rows To Show</p>
                )}
              </div>
            </div>
          </section>
        </section>
      ) : visibleItems.length === 0 && !query.trim() ? (
        <section className="items-first-item-empty">
          <div className="items-first-item-illustration" aria-hidden="true">
            <ShoppingBagIcon />
          </div>
          <p>
            {activeTab === "Services"
              ? "Add services you provide to manage them in your business."
              : "Add Products/Items you sell or purchase to manage your full Stock Inventory."}
          </p>
          <button type="button" onClick={() => setModalOpen(true)}>
            Add Your First {activeTab === "Services" ? "Service" : "Product"}
          </button>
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
                <span>{activeTab === "Services" ? "Add Service" : "Add Product"}</span>
              </button>
              <button
                className="item-list-more"
                aria-label="More item actions"
                aria-expanded={itemMenuOpen}
                onClick={toggleItemMenu}
              >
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

      {modalOpen && (
        <ItemModal
          initialType={activeTab === "Services" ? "Service" : "Product"}
          categories={categoryNames}
          units={units}
          customFields={itemCustomFields}
          itemSettings={settingsBusiness?.settings?.item || {}}
          onClose={() => setModalOpen(false)}
          onSave={saveItem}
        />
      )}
      {itemMenuOpen && itemMenuPosition && createPortal(
        <div
          className="item-list-actions-menu"
          role="menu"
          style={{ top: itemMenuPosition.top, left: itemMenuPosition.left }}
        >
          {["Bulk Inactive", "Bulk Active", "Bulk Assign Code", "Assign Units"].map((action) => (
            <button type="button" role="menuitem" key={action} onClick={() => setItemMenuOpen(false)}>
              {action}
            </button>
          ))}
          <button type="button" role="menuitem" onClick={() => {
            setItemMenuOpen(false);
            navigate("/update-items-in-bulk");
          }}>
            Bulk Update Items
          </button>
        </div>,
        document.body,
      )}
      {categoryMenu && createPortal(
        <div
          className="item-category-action-menu"
          role="menu"
          style={{ top: categoryMenu.top, left: categoryMenu.left }}
        >
          {categoryMenu.name !== uncategorizedKey && (
            <button type="button" role="menuitem" onClick={() => {
              const category = categories.find((entry) => entry.name === categoryMenu.name);
              if (!category) return;
              setEditingCategoryId(category.id);
              setCategoryName(category.name);
              setCategoryError("");
              setCategoryModalOpen(true);
              setCategoryMenu(null);
            }}>
              View/Edit
            </button>
          )}
          {categoryMenu.name !== uncategorizedKey && (
            <button type="button" role="menuitem" onClick={() => removeCategory(categoryMenu.name)}>
              Delete
            </button>
          )}
          {categoryMenu.name === uncategorizedKey && (
            <span className="item-category-menu-note">Uncategorized items have no category actions.</span>
          )}
        </div>,
        document.body,
      )}
      {categoryModalOpen && (
        <AddCategoryModal
          title={editingCategoryId ? "Edit Category" : "Add Category"}
          name={categoryName}
          error={categoryError}
          saving={categorySaving}
          onNameChange={setCategoryName}
          onClose={requestClose("Category Form", () => {
            setCategoryModalOpen(false);
            setEditingCategoryId(null);
          })}
          onSubmit={saveCategory}
        />
      )}
      {moveItemsModalOpen && (
        <MoveItemsModal
          category={selectedCategory === uncategorizedKey ? uncategorizedLabel : selectedCategory}
          candidates={moveCandidates}
          search={moveItemSearch}
          selectedIds={selectedMoveItemIds}
          error={categoryError}
          moving={movingItems}
          onSearch={setMoveItemSearch}
          onToggle={(id) => setSelectedMoveItemIds((current) => (
            current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]
          ))}
          onClose={requestClose("Move Items", () => setMoveItemsModalOpen(false), movingItems)}
          onMove={moveSelectedItems}
        />
      )}
      {unitEditor && (
        <UnitEditorOverlay
          mode={unitEditor.mode}
          name={unitEditor.name}
          shortName={unitEditor.shortName || ""}
          error={unitEditorError}
          saving={unitSaving}
          onNameChange={(name) => setUnitEditor((current) => ({ ...current, name }))}
          onShortNameChange={(shortName) => setUnitEditor((current) => ({ ...current, shortName }))}
          onClose={requestClose("Unit Form", () => setUnitEditor(null), unitSaving)}
          onSubmit={saveUnit}
        />
      )}
      {conversionModalOpen && selectedUnit && (
        <UnitConversionModal
          units={units}
          baseUnitId={conversionBaseUnitId}
          secondaryUnitId={conversionSecondaryUnitId}
          rate={conversionRate}
          error={conversionError}
          saving={conversionSaving}
          onBaseUnitChange={setConversionBaseUnitId}
          onSecondaryUnitChange={setConversionSecondaryUnitId}
          onRateChange={setConversionRate}
          onClose={requestClose("Unit Conversion", () => setConversionModalOpen(false), conversionSaving)}
          onSubmit={saveConversion}
        />
      )}
    </div>
  );
}

function AddCategoryModal({ title, name, error, saving, onNameChange, onClose, onSubmit }) {
  return (
    <div className="item-category-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) onClose();
    }}>
      <form className="item-category-dialog" role="dialog" aria-modal="true" aria-labelledby="item-category-dialog-title" onSubmit={onSubmit}>
        <header>
          <h2 id="item-category-dialog-title">{title}</h2>
          <button type="button" aria-label="Close dialog" disabled={saving} onClick={onClose}><X size={20} /></button>
        </header>
        <label>
          <span>Enter Category Name</span>
          <input autoFocus required maxLength={80} placeholder="e.g., Grocery" value={name} onChange={(event) => onNameChange(event.target.value)} />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="item-category-dialog-create" type="submit" disabled={saving}>
          {saving && <LoadingIndicator label="Saving category" />} {saving ? "Saving..." : title === "Edit Category" ? "Save" : "Create"}
        </button>
      </form>
    </div>
  );
}

function MoveItemsModal({
  category, candidates, search, selectedIds, error, moving, onSearch, onToggle, onClose, onMove,
}) {
  return (
    <div className="item-category-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !moving) onClose();
    }}>
      <section className="item-category-dialog item-move-items-dialog" role="dialog" aria-modal="true" aria-labelledby="move-items-title">
        <header>
          <h2 id="move-items-title">Move Items</h2>
          <button type="button" aria-label="Close dialog" disabled={moving} onClick={onClose}><X size={20} /></button>
        </header>
        <p>Select items to move to “{category}”.</p>
        <label>
          <span>Search items</span>
          <input value={search} onChange={(event) => onSearch(event.target.value)} />
        </label>
        <div className="item-move-candidates">
          {candidates.map((item) => (
            <label key={item.id}>
              <input type="checkbox" checked={selectedIds.includes(item.id)} onChange={() => onToggle(item.id)} />
              <span>{item.name}</span>
              <small>{item.category || "Uncategorized"}</small>
            </label>
          ))}
          {candidates.length === 0 && <p>No items are available to move.</p>}
        </div>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" disabled={moving} onClick={onClose}>Cancel</button>
          <button className="item-category-dialog-create" type="button" disabled={moving || candidates.length === 0} onClick={onMove}>
            {moving ? "Moving..." : `Move ${selectedIds.length} Item${selectedIds.length === 1 ? "" : "s"}`}
          </button>
        </footer>
      </section>
    </div>
  );
}

function UnitEditorOverlay({
  mode, name, shortName, error, saving, onNameChange, onShortNameChange, onClose, onSubmit,
}) {
  return (
    <div className="item-unit-editor-overlay">
      <button type="button" className="item-unit-editor-close" aria-label="Close unit editor" disabled={saving} onClick={onClose}>
        <X size={20} />
      </button>
      <form className="item-unit-editor" onSubmit={(event) => (
        onSubmit(event, event.nativeEvent.submitter?.value === "save-new")
      )}>
        <h1>{mode === "create" ? "NEW UNIT" : "EDIT UNIT"}</h1>
        <div className="item-unit-editor-fields">
          <label>
            <span>UNIT NAME</span>
            <input autoFocus required maxLength={80} value={name} onChange={(event) => onNameChange(event.target.value)} />
          </label>
          <label>
            <span>SHORT NAME</span>
            <input maxLength={20} value={shortName} onChange={(event) => onShortNameChange(event.target.value)} />
          </label>
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="item-unit-editor-actions">
          <button type="submit" value="save" disabled={saving}>{saving && <LoadingIndicator label="Saving unit" />} {saving ? "SAVING..." : "SAVE"}</button>
          {mode === "create" && (
            <button type="submit" value="save-new" disabled={saving}>{saving && <LoadingIndicator label="Saving unit" />} {saving ? "SAVING..." : "SAVE NEW"}</button>
          )}
        </div>
      </form>
    </div>
  );
}

function UnitConversionModal({
  units, baseUnitId, secondaryUnitId, rate, error, saving,
  onBaseUnitChange, onSecondaryUnitChange, onRateChange, onClose, onSubmit,
}) {
  return (
    <div className="item-category-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) onClose();
    }}>
      <form
        className="unit-conversion-dialog"
        onSubmit={(event) => onSubmit(event, event.nativeEvent.submitter?.value === "save-new")}
        role="dialog"
        aria-modal="true"
        aria-labelledby="unit-conversion-title"
      >
        <header>
          <h2 id="unit-conversion-title">Add Conversion</h2>
          <button type="button" aria-label="Close dialog" disabled={saving} onClick={onClose}><X size={20} /></button>
        </header>
        <div className="unit-conversion-fields">
          <label>
            <span>BASE UNIT</span>
            <select value={baseUnitId} onChange={(event) => onBaseUnitChange(event.target.value)}>
              <option value="">Select unit</option>
              {units.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  1{unit.name}{unit.shortName ? ` (${unit.shortName})` : ""}
                </option>
              ))}
            </select>
          </label>
          <span className="unit-conversion-equals" aria-hidden="true">=</span>
          <label className="unit-conversion-rate">
            <span>RATE</span>
            <input type="number" min="0" step="any" value={rate} onChange={(event) => onRateChange(event.target.value)} />
          </label>
          <label>
            <span>SECONDARY UNIT</span>
            <select value={secondaryUnitId} onChange={(event) => onSecondaryUnitChange(event.target.value)}>
              <option value="">None</option>
              {units.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.name}{unit.shortName ? ` (${unit.shortName})` : ""}
                </option>
              ))}
            </select>
          </label>
        </div>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="submit" value="save" disabled={saving}>{saving && <LoadingIndicator label="Saving conversion" />} {saving ? "SAVING..." : "SAVE"}</button>
          <button type="submit" value="save-new" disabled={saving}>{saving ? "SAVING..." : "SAVE & NEW"}</button>
        </footer>
      </form>
    </div>
  );
}

function ShoppingBagIcon() {
  return <PackageOpen size={64} strokeWidth={1.4} />;
}

export default ItemsPage;
