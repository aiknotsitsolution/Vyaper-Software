import { useState } from "react";
import { MapPin, Plus, RefreshCw, X } from "lucide-react";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";

function CityMap({ zoom, onZoom }) {
  return (
    <div className="salesmen-map" aria-label="Salesmen map">
      <div className="salesmen-map-art" style={{ transform: `scale(${zoom})` }} aria-hidden="true">
        <svg viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice">
          <rect width="1200" height="800" fill="#e9e9df" />
          <path d="M0 80H1200M0 153H1200M0 240H1200M0 327H1200M0 418H1200M0 512H1200M0 609H1200M0 712H1200M85 0V800M176 0V800M273 0V800M370 0V800M476 0V800M579 0V800M683 0V800M786 0V800M889 0V800M1003 0V800M1102 0V800" stroke="#fff" strokeWidth="8" />
          <path d="M0 80H1200M0 240H1200M0 418H1200M0 609H1200M176 0V800M370 0V800M579 0V800M786 0V800M1003 0V800" stroke="#d8d1c5" strokeWidth="2" />
          <path d="M-50 600 1200 120M-50 270 1200 735M245 -50 760 850M835 -50 300 850M-30 480 1200 270" stroke="#f4c778" strokeWidth="16" />
          <path d="M-50 600 1200 120M-50 270 1200 735M245 -50 760 850M835 -50 300 850M-30 480 1200 270" stroke="#fff" strokeWidth="8" />
          <path d="M72 34h145v75H72zM426 174h108v50H426zM823 83h125v69H823zM1023 345h120v61h-120zM409 515h144v78H409zM71 654h104v59H71zM887 627h146v80H887z" fill="#d5e9d0" />
          <path d="M235 120h78v63h-78zM627 317h83v53h-83zM925 463h100v62h-100zM280 678h84v52h-84zM1054 174h90v63h-90z" fill="#dce8f1" />
          <g fill="#758078" fontFamily="Arial, sans-serif" fontSize="13">
            <text x="88" y="52">North Park</text>
            <text x="449" y="199">Central Road</text>
            <text x="827" y="107">Garden District</text>
            <text x="916" y="484">Market Street</text>
            <text x="415" y="554">City Gardens</text>
            <text x="880" y="663">Bengaluru</text>
            <text x="625" y="305">Main Road</text>
            <text x="1030" y="198">East Park</text>
            <text x="92" y="679">West End</text>
          </g>
        </svg>
      </div>
      <div className="salesmen-map-controls">
        <button type="button" aria-label="Zoom in" onClick={() => onZoom((current) => Math.min(current + 0.1, 1.5))}>+</button>
        <button type="button" aria-label="Zoom out" onClick={() => onZoom((current) => Math.max(current - 0.1, 0.8))}>−</button>
      </div>
    </div>
  );
}

function AddSalesmanDialog({ onClose, onAdd }) {
  const { confirm, dialog } = useConfirmDialog();
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const requestClose = async () => {
    if (await confirm({
      title: "Close Salesman Form?",
      message: "Your unsaved user details will be lost.",
      confirmLabel: "Discard changes",
      destructive: true,
    })) onClose();
  };

  const submit = (event) => {
    event.preventDefault();
    onAdd({ id: Date.now(), name: name.trim(), contact: contact.trim() });
  };

  return (
    <div
      className="salesman-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      {dialog}
      <section className="salesman-modal" role="dialog" aria-modal="true" aria-labelledby="salesman-modal-title">
        <header>
          <h2 id="salesman-modal-title">Add Field Salesman</h2>
          <button type="button" aria-label="Close dialog" onClick={requestClose}><X size={21} /></button>
        </header>
        <form onSubmit={submit}>
          <h3>Enter User Details to Add User Role</h3>
          <label>
            <span>Full Name <b>*</b></span>
            <input autoFocus required value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label>
            <span>Phone Number or Email <b>*</b></span>
            <input required value={contact} onChange={(event) => setContact(event.target.value)} />
            <small>A user will receive an invite on this number or email.</small>
          </label>
          <label>
            <span>User Role <b>*</b></span>
            <select required defaultValue="Field Salesman">
              <option value="Field Salesman">Field Salesman</option>
            </select>
          </label>
          <footer>
            <button type="submit">Add User</button>
          </footer>
        </form>
      </section>
    </div>
  );
}

export default function TrackSalesmenPage() {
  const [salesmen, setSalesmen] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [refreshMessage, setRefreshMessage] = useState("");

  const addSalesman = (salesman) => {
    setSalesmen((current) => [...current, salesman]);
    setModalOpen(false);
  };

  return (
    <section className="track-salesmen-page">
      <header className="track-salesmen-heading">
        <h1>Track Your Salesmen</h1>
      </header>
      <main className="track-salesmen-workspace">
        <aside className="salesmen-list-panel">
          <header>
            <h2>Salesmen ({salesmen.length})</h2>
            <button
              type="button"
              onClick={() => setRefreshMessage("Salesmen list refreshed.")}
              aria-label="Refresh salesmen list"
            >
              <RefreshCw size={16} /> Refresh
            </button>
          </header>
          {refreshMessage && <p className="salesmen-refresh-message" role="status">{refreshMessage}</p>}
          {salesmen.length ? (
            <ul className="salesmen-list">
              {salesmen.map((salesman) => (
                <li key={salesman.id}>
                  <span className="salesman-avatar">{salesman.name.charAt(0).toUpperCase()}</span>
                  <span><strong>{salesman.name}</strong><small>{salesman.contact}</small></span>
                  <MapPin size={16} aria-label="Location unavailable" />
                </li>
              ))}
            </ul>
          ) : (
            <div className="salesmen-empty-state">
              <strong>No Field Salesmen are added</strong>
              <p>Add field salesman and start tracking their tasks</p>
              <button type="button" onClick={() => setModalOpen(true)}>
                <Plus size={18} /> Add Field Salesman
              </button>
            </div>
          )}
        </aside>
        <CityMap zoom={zoom} onZoom={setZoom} />
      </main>
      {modalOpen && <AddSalesmanDialog onClose={() => setModalOpen(false)} onAdd={addSalesman} />}
    </section>
  );
}
