import { useState } from "react";
import { Barcode, Settings } from "lucide-react";
import { ItemModal } from "./ItemsPage";

export default function BarcodeGeneratorPage() {
  const [printerType] = useState("Label Printer");
  const [labelSize] = useState("2 Labels (50x25mm)");
  const [notice, setNotice] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [itemPickerOpen, setItemPickerOpen] = useState(false);
  const [items, setItems] = useState([
    { name: "Aluminium Dome (132x500)", code: "ALU-132", labels: 1, salePrice: "25", stock: 66000 },
    { name: "chai", code: "", labels: 1, salePrice: "", stock: 0 },
    { name: "Transport Bhopal to Jabalpur to Bhopal", code: "", labels: 1, salePrice: "25", stock: 620 },
  ]);
  const [barcodeRows, setBarcodeRows] = useState([]);
  const [form, setForm] = useState({
    itemName: "",
    itemCode: "",
    labels: "",
    header: "",
    line1: "",
    line2: "",
    line3: "",
    line4: "",
  });

  const updateForm = (key, value) => {
    setForm((previous) => {
      const next = { ...previous, [key]: value };
      if (key === "itemName") {
        const selected = items.find((item) => item.name === value);
        if (selected) next.itemCode = selected.code;
      }
      return next;
    });
  };

  const addBarcodeItem = () => {
    if (!form.itemName || !form.itemCode || !form.labels || Number(form.labels) < 1) {
      setNotice("Select an item, enter its code, and enter at least one label.");
      return;
    }
    setNotice("");
    setBarcodeRows((previous) => [
      ...previous,
      { ...form, id: Date.now(), name: form.itemName, noOfLabels: form.labels },
    ]);
    setForm({
      itemName: "",
      itemCode: "",
      labels: "",
      header: "",
      line1: "",
      line2: "",
      line3: "",
      line4: "",
    });
  };

  const saveItem = (item, keepOpen) => {
    setItems((previous) => [
      ...previous,
      {
        name: item.name,
        code: item.code,
        labels: 1,
        salePrice: item.salePrice,
        stock: item.openingQuantity || item.stock || 0,
      },
    ]);
    if (!keepOpen) setModalOpen(false);
  };

  const previewLines = [
    form.header || "Header",
    form.line1 || "Line 1",
    form.line2 || "Line 2",
    form.line3 || "Line 3",
    form.line4 || "Line 4",
  ];

  return (
    <section className="barcode-generator-page">
      <header className="barcode-page-header">
        <h1>Barcode Generator <span aria-label="Information">ⓘ</span></h1>
        <div className="barcode-page-print-options">
          <span>Printer: <strong>{printerType}</strong></span>
          <span>Size: <strong>{labelSize}</strong></span>
          <button type="button" aria-label="Barcode settings"><Settings size={17} /></button>
        </div>
      </header>

      <main className="barcode-workspace">
        <section className="barcode-entry-panel" aria-label="Enter item details">
          <h2>Enter item details to add for barcode</h2>
          <div className="barcode-entry-fields">
            <div className="barcode-item-picker">
              <span className="barcode-item-picker-label">Item Name*</span>
              <button
                type="button"
                className="barcode-item-picker-trigger"
                aria-label={`Item Name: ${form.itemName || "Enter Item Name"}`}
                aria-expanded={itemPickerOpen}
                onClick={() => setItemPickerOpen((open) => !open)}
              >
                {form.itemName || "Enter Item Name"}
                <span aria-hidden="true">⌄</span>
              </button>
              {itemPickerOpen && (
                <div className="barcode-item-dropdown">
                  <div className="barcode-item-dropdown-head">
                    <span>Item Name <i>(Item Code)</i></span>
                    <span>Sale Price</span>
                    <span>Purchase Price</span>
                    <span>Manufacturing Cost</span>
                    <span>Stock</span>
                  </div>
                  <button
                    type="button"
                    className="barcode-dropdown-add"
                    onClick={() => {
                      setItemPickerOpen(false);
                      setModalOpen(true);
                    }}
                  >
                    <span>⊕</span> ADD ITEM
                  </button>
                  {items.map((item) => (
                    <button
                      type="button"
                      className="barcode-dropdown-item"
                      key={`${item.name}-${item.code}`}
                      onClick={() => {
                        updateForm("itemName", item.name);
                        setItemPickerOpen(false);
                      }}
                    >
                      <span>{item.name}{item.code ? <small> ({item.code})</small> : null}</span>
                      <span>{item.salePrice ? `₹${item.salePrice}` : ""}</span>
                      <span>{item.purchasePrice ? `₹${item.purchasePrice}` : ""}</span>
                      <span />
                      <span>{item.stock}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <label>
              <span>Item Code*</span>
              <input value={form.itemCode} placeholder="Enter Item Code" onChange={(event) => updateForm("itemCode", event.target.value)} />
            </label>
            <label>
              <span>No of Labels*</span>
              <input type="number" min="1" value={form.labels} placeholder="Enter No of Labels" onChange={(event) => updateForm("labels", event.target.value)} />
            </label>
            <label>
              <span>Header</span>
              <select value={form.header} onChange={(event) => updateForm("header", event.target.value)}>
                <option value="">Enter Header</option>
                <option>Company Name</option>
                <option>Item Name</option>
                <option>Sale Price</option>
                <option>Discount</option>
                <option>Exp. Date</option>
              </select>
            </label>
            {["line1", "line2", "line3", "line4"].map((line, index) => (
              <label key={line}>
                <span>Line {index + 1}</span>
                <select value={form[line]} onChange={(event) => updateForm(line, event.target.value)}>
                  <option value="">Enter Line {index + 1}</option>
                  <option>Company Name</option>
                  <option>Item Name</option>
                  <option>Sale Price</option>
                  <option>Discount</option>
                  <option>Exp. Date</option>
                </select>
              </label>
            ))}
            <button type="button" className="barcode-add-button" onClick={addBarcodeItem}>Add for Barcode</button>
          </div>
        </section>

        <aside className="barcode-preview-panel" aria-label="Barcode label preview">
          <h2>Label Design 1/5 <span>ⓘ</span></h2>
          <div className="barcode-label-preview">
            <span className="barcode-label-dot" />
            <strong>{previewLines[0]}</strong>
            <div className="barcode-bars" aria-label="Barcode preview">
              {Array.from({ length: 24 }, (_, index) => <i key={index} className={index % 3 === 0 ? "wide" : ""} />)}
            </div>
            <span>{form.itemCode || "Item Code"}</span>
            {previewLines.slice(1).map((line) => <small key={line}>{line}</small>)}
          </div>
          <div className="barcode-design-dots" aria-label="Label designs">
            {[0, 1, 2, 3, 4].map((dot) => <button className={dot === 0 ? "active" : ""} key={dot} type="button" aria-label={`Label design ${dot + 1}`} />)}
          </div>
          <p><span>ⓘ</span> Compatible with all the labels</p>
        </aside>
      </main>

      <section className="barcode-item-list" aria-label="Item list">
        <h2>Item List <span>＋</span></h2>
        <div className="barcode-item-table">
          <table>
            <thead>
              <tr>
                <th>Item Name</th>
                <th>No of Labels</th>
                <th>Header</th>
                <th>Line 1</th>
                <th>Line 2</th>
                <th>Line 3</th>
                <th>Line 4</th>
              </tr>
            </thead>
            <tbody>
              {barcodeRows.length ? barcodeRows.map((row) => (
                <tr key={row.id}>
                  <td>{row.itemName}</td>
                  <td>{row.labels}</td>
                  <td>{row.header}</td>
                  <td>{row.line1}</td>
                  <td>{row.line2}</td>
                  <td>{row.line3}</td>
                  <td>{row.line4}</td>
                </tr>
              )) : (
                <tr>
                  <td colSpan="7">
                    <div className="barcode-empty-state">
                      <Barcode size={62} strokeWidth={1} />
                      <p>Added items for Barcode generation<br />will appear here.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="barcode-footer-actions">
          {notice && <span className="barcode-notice" role="status">{notice}</span>}
          <button
            type="button"
            className="barcode-preview-button"
            onClick={() => setNotice(barcodeRows.length ? "Barcode preview is not connected in this demo yet." : "Add at least one item to preview barcodes.")}
          >
            Preview
          </button>
          <button
            type="button"
            className="barcode-generate-button"
            onClick={() => setNotice(barcodeRows.length ? "Barcode printing is not connected in this demo yet." : "Add at least one item to generate barcodes.")}
          >
            Generate
          </button>
        </div>
      </section>

      {modalOpen && <ItemModal variant="barcode" onClose={() => setModalOpen(false)} onSave={saveItem} />}
    </section>
  );
}
