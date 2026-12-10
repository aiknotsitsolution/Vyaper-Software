import { useState } from "react";

const labelSizes = [
  { value: "2-50x25", label: "2 Labels (50x25mm)" },
  { value: "1-100x50", label: "1 Label (100x50mm)" },
  { value: "1-50x25", label: "1 Label (50x25mm)" },
  { value: "2-38x25", label: "2 Labels (38x25mm)" },
];

function BarcodeIllustration() {
  return (
    <svg className="barcode-generator-illustration" viewBox="0 0 360 310" role="img" aria-label="Worker scanning barcodes on boxes">
      <path d="M37 163 151 94 233 139 118 211Z" fill="#fff" stroke="#d7dce2" strokeWidth="2" />
      <path d="M37 163v88l81 47v-87Z" fill="#293d4b" />
      <path d="m118 211 115-72v87l-115 72Z" fill="#f3c64c" />
      <path d="m49 173 57 33v65l-57-33Z" fill="#344b59" />
      <path d="m58 181 40 23v6l-40-23Zm0 13 40 23v6l-40-23Zm0 13 40 23v6l-40-23Z" fill="#dbe4e9" />
      <path d="m127 221 82-51v49l-82 51Z" fill="#ffe5a1" />
      <path d="m138 231 63-39m-63 49 63-39" stroke="#d7b861" strokeWidth="2" />
      <path d="m108 115 105-62 73 42-105 64Z" fill="#fff" stroke="#d8dee5" strokeWidth="2" />
      <path d="m108 115 73 44v50l-73-44Z" fill="#f3f6f8" />
      <path d="m181 159 105-64v51l-105 63Z" fill="#fff" />
      <path d="m125 120 0 32m7-36v38m7-42v45m8-49v53m8-57v61m8-65v70m8-74v77m8-81v85" stroke="#374d5a" strokeWidth="3" />
      <text x="121" y="174" fill="#50616c" fontSize="13" transform="rotate(-31 121 174)">95072172</text>
      <path d="M233 262c18-12 30-28 42-43l14 11c-8 22-25 43-45 54Z" fill="#e0b644" />
      <path d="M249 260c-10-12-19-24-26-37-4-7 1-12 7-8l21 20" fill="#ffcc95" stroke="#405663" strokeWidth="3" strokeLinecap="round" />
      <path d="m227 221 20-20 24 20-17 26Z" fill="#f3c64c" stroke="#405663" strokeWidth="2" />
      <path d="m233 221 17-11 13 11-17 12Z" fill="#314957" />
      <path d="M266 112c-2-15 5-28 17-29 13-1 22 9 23 25l-4 18-34 2Z" fill="#344b59" />
      <path d="M270 120c-1-12 5-22 14-22 9 0 15 8 15 19 0 10-5 18-13 20l-1 14h-16l3-14Z" fill="#ffd1a0" />
      <path d="m269 145-18 17 20 24 22-19-5-21Z" fill="#eebc3c" />
      <path d="m277 144 15 1 11 88-26 5-10-71Z" fill="#385363" />
      <path d="m282 148 9 2 7 72-9 2Z" fill="#f4c64d" />
      <path d="m277 233 26-3 10 41-24 3Z" fill="#273c48" />
      <path d="m285 271 28-2 2 10-33 3Z" fill="#f4f6f7" />
      <path d="m281 153-17 21-14-10-8-12c-4-6-10-1-7 5l11 22 22 7 23-19" fill="#ffd1a0" stroke="#405663" strokeWidth="2" strokeLinecap="round" />
      <path d="m262 174-15-9 7-11 15 8Z" fill="#f3c64c" />
      <path d="M314 269c12-12 16-23 19-38m-19 38-9-24m8 24 17-16" stroke="#a9bf75" strokeWidth="3" strokeLinecap="round" />
      <path d="M230 280c18-6 44-6 68 3m-184 16c35-13 81-13 111-2" stroke="#dfe4e8" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

export default function BarcodeGeneratorPage() {
  const [printerType, setPrinterType] = useState("label");
  const [labelSize, setLabelSize] = useState("2-50x25");
  const [notice, setNotice] = useState("");

  const updatePrinterType = (value) => {
    setPrinterType(value);
    setNotice("");
  };

  const updateLabelSize = (value) => {
    setLabelSize(value);
    setNotice("");
  };

  return (
    <section className="barcode-generator-page">
      <div className="barcode-generator-layout">
        <section className="barcode-generator-intro" aria-labelledby="barcode-generator-title">
          <div className="barcode-generator-copy">
            <h1 id="barcode-generator-title">Barcode Generator</h1>
            <p>Create barcodes from item codes and get<br />print-ready labels in seconds.</p>
          </div>
          <BarcodeIllustration />
        </section>

        <section className="barcode-generator-settings" aria-label="Barcode print settings">
          <header>
            <h2>Select Printer Type &amp; Size to Continue</h2>
            <p>You can change this later from Barcode<br className="barcode-desktop-break" /> Settings. You can also add a custom size.</p>
          </header>

          <fieldset className="barcode-printer-type">
            <legend>Select Printer Type</legend>
            <div className="barcode-radio-options">
              <label>
                <input
                  type="radio"
                  name="printer-type"
                  value="label"
                  checked={printerType === "label"}
                  onChange={() => updatePrinterType("label")}
                />
                <span>Label Printer</span>
              </label>
              <label>
                <input
                  type="radio"
                  name="printer-type"
                  value="regular"
                  checked={printerType === "regular"}
                  onChange={() => updatePrinterType("regular")}
                />
                <span>Regular Printer</span>
              </label>
            </div>
          </fieldset>

          <fieldset className="barcode-label-size">
            <legend>Select Label Size</legend>
            <div className="barcode-radio-options">
              {labelSizes.map((option) => (
                <label key={option.value}>
                  <input
                    type="radio"
                    name="label-size"
                    value={option.value}
                    checked={labelSize === option.value}
                    onChange={() => updateLabelSize(option.value)}
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <button
            type="button"
            className="barcode-continue-button"
            onClick={() => setNotice("Barcode generation is not connected in this demo yet.")}
          >
            Continue
          </button>
          {notice && <p className="barcode-generator-notice" role="status">{notice}</p>}
        </section>
      </div>
    </section>
  );
}
