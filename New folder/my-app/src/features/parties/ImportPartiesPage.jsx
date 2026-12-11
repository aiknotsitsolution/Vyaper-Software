import { useRef, useState } from "react";
import { Download, FileSpreadsheet, Upload, X } from "lucide-react";
import { useNavigate } from "react-router-dom";

const partyTemplate = [
  ["Party Name", "Mobile Number", "Email", "GSTIN", "State", "Address", "Party Type"],
  ["Example Party", "9876543210", "party@example.com", "", "Madhya Pradesh", "", "Customer"],
];

function downloadTemplate() {
  const contents = partyTemplate
    .map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(","))
    .join("\r\n");
  const file = new Blob([contents], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = "party-import-template.csv";
  link.click();
  URL.revokeObjectURL(url);
}

export default function ImportPartiesPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError] = useState("");

  const acceptFile = (file) => {
    if (!file) return;
    const supported = /\.(xlsx?|csv)$/i.test(file.name);
    if (supported) {
      setSelectedFile(file);
      setFileError("");
    } else {
      setSelectedFile(null);
      setFileError("Choose an .xls, .xlsx, or .csv file.");
    }
  };

  return (
    <section className="import-parties-page">
      <header className="import-parties-heading">
        <h1>Import Excel</h1>
        <button type="button" aria-label="Close import" onClick={() => navigate("/parties")}>
          <X size={20} />
        </button>
      </header>

      <main className="import-parties-content">
        <section className="party-template-panel">
          <h2>Download .xls/.xlsx (excel sheet)<br />template file to enter Data</h2>
          <div className="party-template-icon" aria-hidden="true">
            <FileSpreadsheet size={88} strokeWidth={1.4} />
            <span>xls</span>
          </div>
          <button type="button" className="party-template-download" onClick={downloadTemplate}>
            <Download size={15} />
            Download
          </button>
        </section>

        <section className="party-upload-panel" aria-label="Upload party spreadsheet">
          <h2>Upload your .xls/.xlsx (excel sheet)</h2>
          <button
            type="button"
            className={`party-upload-dropzone${isDragging ? " dragging" : ""}`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setIsDragging(false);
              acceptFile(event.dataTransfer.files[0]);
            }}
          >
            <span className="party-upload-icon"><Upload size={74} strokeWidth={2.2} /></span>
            {fileError ? (
              <span className="party-upload-instructions party-upload-error" role="alert">{fileError}</span>
            ) : selectedFile ? (
              <span className="party-upload-instructions">
                Selected: <strong>{selectedFile.name}</strong>
                <small>File selected. Import processing is not available in this demo.</small>
              </span>
            ) : (
              <span className="party-upload-instructions">
                Drag and drop or <strong>Click here to Browse</strong>
                <small>formatted excel file to continue</small>
              </span>
            )}
          </button>
          <input
            ref={fileInputRef}
            className="visually-hidden"
            type="file"
            accept=".xls,.xlsx,.csv"
            aria-label="Choose formatted party spreadsheet"
            onChange={(event) => acceptFile(event.target.files[0])}
          />
        </section>
      </main>
    </section>
  );
}
