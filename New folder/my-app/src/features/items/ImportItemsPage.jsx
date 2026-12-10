import { useState } from "react";
import { Barcode, FileSpreadsheet } from "lucide-react";

const importMethods = [
  {
    id: "barcode",
    title: "Import From Barcode",
    description: "Import item details by scanning barcodes. Vyapar uses a library of 100 Mn+ standard barcodes to fetch all details of your items in seconds.",
    icon: Barcode,
    recommended: true,
  },
  {
    id: "excel",
    title: "Import From Excel",
    description: "Import item data from excel files in your system",
    icon: FileSpreadsheet,
  },
];

export default function ImportItemsPage() {
  const [selectedMethod, setSelectedMethod] = useState("barcode");
  const [notice, setNotice] = useState("");

  const selectMethod = (method) => {
    setSelectedMethod(method);
    setNotice("");
  };

  return (
    <section className="import-items-page">
      <header className="import-items-heading">
        <h1>Import Items</h1>
      </header>

      <main className="import-items-workspace">
        <h2>Select Import Method</h2>
        <div className="import-method-grid" role="radiogroup" aria-label="Select import method">
          {importMethods.map((method) => {
            const Icon = method.icon;
            const selected = selectedMethod === method.id;
            return (
              <label
                className={`import-method-card${selected ? " selected" : ""}`}
                key={method.id}
              >
                <input
                  type="radio"
                  name="import-method"
                  value={method.id}
                  checked={selected}
                  onChange={() => selectMethod(method.id)}
                />
                {method.recommended && <span className="import-recommended">RECOMMENDED</span>}
                <span className="import-method-radio" aria-hidden="true" />
                <span className="import-method-icon">
                  <Icon size={48} strokeWidth={1.8} aria-hidden="true" />
                </span>
                <span className="import-method-title">{method.title}</span>
                <span className="import-method-description">{method.description}</span>
              </label>
            );
          })}
        </div>

        <div className="import-method-divider"><span>OR</span></div>

        <label className={`import-library-card${selectedMethod === "library" ? " selected" : ""}`}>
          <input
            type="radio"
            name="import-method"
            value="library"
            checked={selectedMethod === "library"}
            onChange={() => selectMethod("library")}
          />
          <span className="import-library-copy">
            <strong>Import From Vyapar Library</strong>
            <span>Import items from Vyapar&apos;s database</span>
          </span>
          <span className="import-method-radio" aria-hidden="true" />
        </label>

        {notice && <p className="import-items-notice" role="status">{notice}</p>}
      </main>

      <footer className="import-items-footer">
        <button
          type="button"
          onClick={() => setNotice("Item import is not connected in this demo yet.")}
        >
          Continue
        </button>
      </footer>
    </section>
  );
}
