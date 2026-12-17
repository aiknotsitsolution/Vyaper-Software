import { useEffect, useState } from "react";
import { MoreVertical, Plus, X } from "lucide-react";
import { createFinanceRecord, listFinanceRecords } from "@/features/finance/financeApi";
import { notify } from "@/shared/notifications/toastQueue";

const emptyCheque = () => ({
  kind: "received",
  chequeNumber: "",
  date: new Date().toISOString().slice(0, 10),
  partyName: "",
  amount: "",
  description: "",
});

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function ChequeEmptyIllustration() {
  return (
    <svg
      className="cheques-empty-illustration"
      viewBox="0 0 128 128"
      aria-hidden="true"
    >
      <circle cx="64" cy="64" r="51" fill="#d9ebff" />
      <path d="m18 39 5-2 2-5 2 5 5 2-5 2-2 5-2-5-5-2Z" fill="#80c1ff" />
      <path d="m96 29 4-2 2-4 2 4 4 2-4 2-2 4-2-4-4-2Z" fill="#80c1ff" />
      <path d="m99 87 4-2 2-4 2 4 4 2-4 2-2 4-2-4-4-2Z" fill="#80c1ff" />
      <rect x="31" y="37" width="69" height="31" rx="6" fill="#72b9fa" />
      <rect x="38" y="44" width="13" height="12" rx="3" fill="#eaf5ff" />
      <path d="m41 53 3-5 4 5h-7Z" fill="#8bcaff" />
      <path d="M57 47h34M57 55h22M38 62h48" stroke="#eaf5ff" strokeLinecap="round" strokeWidth="3" />
      <rect x="42" y="75" width="55" height="19" rx="5" fill="#a8d7ff" />
      <rect x="48" y="80" width="10" height="9" rx="2" fill="#dff1ff" />
      <path d="M64 82h25M64 88h17" stroke="#ecf7ff" strokeLinecap="round" strokeWidth="2.5" />
      <path d="m30 94 3-1 1-3 1 3 3 1-3 1-1 3-1-3-3-1ZM80 103l2-1 1-2 1 2 2 1-2 1-1 2-1-2-2-1Z" fill="#8bcaff" />
    </svg>
  );
}

export default function ChequesPage() {
  const [cheques, setCheques] = useState([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState(emptyCheque);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    listFinanceRecords("cheques", { limit: 200 }, controller.signal)
      .then((result) => {
        setCheques(result.data);
        setError("");
      })
      .catch((loadError) => {
        if (loadError.name !== "AbortError") setError(loadError.message);
      });
    return () => controller.abort();
  }, []);

  const saveCheque = async (event) => {
    event.preventDefault();
    if (!(Number(form.amount) > 0)) {
      setError("Enter an amount greater than zero.");
      return;
    }

    setSaving(true);
    try {
      const cheque = await createFinanceRecord("cheques", {
        ...form,
        chequeNumber: form.chequeNumber.trim(),
        partyName: form.partyName.trim(),
        amount: Number(form.amount),
        description: form.description.trim(),
        status: "pending",
      });
      setCheques((current) => [cheque, ...current]);
      setForm(emptyCheque());
      setFormOpen(false);
      setError("");
      notify("Cheque saved", `Cheque ${cheque.chequeNumber} was saved successfully.`);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="cheques-page">
      <header className="cheques-heading">
        <h1>Cheque Details</h1>
        <div className="cheques-actions">
          <button type="button" onClick={() => { setError(""); setFormOpen((open) => !open); }}>
            {formOpen ? <X size={16} /> : <Plus size={16} />}
            {formOpen ? "Cancel" : "Add Cheque"}
          </button>
          <MoreVertical size={19} aria-hidden="true" />
        </div>
      </header>
      <div className="cheques-panel">
        {error && <p className="cheques-error" role="alert">{error}</p>}
        {formOpen && (
          <form className="cheques-form" onSubmit={saveCheque}>
            <label>
              <span>Type</span>
              <select value={form.kind} onChange={(event) => setForm((current) => ({ ...current, kind: event.target.value }))}>
                <option value="received">Received</option>
                <option value="issued">Issued</option>
              </select>
            </label>
            <label>
              <span>Cheque number</span>
              <input required maxLength={30} value={form.chequeNumber} onChange={(event) => setForm((current) => ({ ...current, chequeNumber: event.target.value }))} />
            </label>
            <label>
              <span>Date</span>
              <input type="date" value={form.date} onChange={(event) => setForm((current) => ({ ...current, date: event.target.value }))} />
            </label>
            <label>
              <span>Party</span>
              <input maxLength={200} value={form.partyName} onChange={(event) => setForm((current) => ({ ...current, partyName: event.target.value }))} />
            </label>
            <label>
              <span>Amount</span>
              <input type="number" min="0.01" step="0.01" required value={form.amount} onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))} />
            </label>
            <label>
              <span>Description</span>
              <input maxLength={300} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} />
            </label>
            <button type="submit" disabled={saving}>{saving ? "Saving..." : "Save Cheque"}</button>
          </form>
        )}
        {cheques.length === 0 ? (
          <div className="cheques-empty">
            <ChequeEmptyIllustration />
            <h2>No Cheques to Show</h2>
            <p>You haven&apos;t added any Cheque transactions yet.</p>
          </div>
        ) : (
          <div className="cheques-list">
            {cheques.map((cheque) => (
              <article className="cheques-row" key={cheque.id}>
                <div>
                  <strong>{cheque.chequeNumber}</strong>
                  <span>{[cheque.kind === "received" ? "Received" : "Issued", cheque.partyName, cheque.date?.slice(0, 10)].filter(Boolean).join(" · ")}</span>
                </div>
                <div>
                  <strong>{formatCurrency(cheque.amount)}</strong>
                  <span>{cheque.status || "pending"}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
