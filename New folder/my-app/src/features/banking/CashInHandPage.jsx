import { useState } from "react";
import {
  Banknote,
  HandCoins,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { notify } from "@/shared/notifications/toastQueue";

const STORAGE_KEY = "vyapar-cash-adjustments";

function localDateValue(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function readAdjustments() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return { adjustments: [], error: "" };
    const adjustments = JSON.parse(stored);
    if (
      !Array.isArray(adjustments) ||
      adjustments.some((adjustment) => !Number.isFinite(Number(adjustment.delta)))
    ) {
      throw new Error("Saved cash adjustment data is invalid.");
    }
    return { adjustments, error: "" };
  } catch {
    return { adjustments: [], error: "Cash balance could not be loaded from this browser." };
  }
}

function getCashBalance(adjustments) {
  return adjustments.reduce((balance, adjustment) => balance + Number(adjustment.delta || 0), 0);
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

export default function CashInHandPage() {
  const [stored, setStored] = useState(readAdjustments);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [adjustmentType, setAdjustmentType] = useState("add");
  const [amount, setAmount] = useState("");
  const [adjustmentDate, setAdjustmentDate] = useState(localDateValue());
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const balance = getCashBalance(stored.adjustments);
  const numericAmount = Number(amount) || 0;
  const updatedCash = balance + (adjustmentType === "add" ? numericAmount : -numericAmount);

  const openDialog = () => {
    setAdjustmentType("add");
    setAmount("");
    setAdjustmentDate(localDateValue());
    setDescription("");
    setError("");
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setError("");
  };

  const saveAdjustment = (event) => {
    event.preventDefault();
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Enter an amount greater than zero.");
      return;
    }
    if (adjustmentType === "reduce" && numericAmount > balance) {
      setError("Reduce amount cannot be greater than the available cash.");
      return;
    }
    if (!adjustmentDate) {
      setError("Select an adjustment date.");
      return;
    }

    const adjustment = {
      id: `${Date.now()}`,
      type: adjustmentType,
      delta: adjustmentType === "add" ? numericAmount : -numericAmount,
      amount: numericAmount,
      date: adjustmentDate,
      description: description.trim(),
    };
    const adjustments = [adjustment, ...stored.adjustments];

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(adjustments));
      setStored({ adjustments, error: "" });
      setDialogOpen(false);
      notify(
        adjustmentType === "add" ? "Cash added" : "Cash reduced",
        `${formatCurrency(numericAmount)} ${adjustmentType === "add" ? "was added to" : "was reduced from"} cash in hand.`,
      );
    } catch {
      setError("Cash adjustment could not be saved in this browser.");
    }
  };

  return (
    <section className="cash-in-hand-page">
      <header className="cash-in-hand-heading">
        <h1>Cash In Hand</h1>
        <span aria-label={`Current cash balance ${formatCurrency(balance)}`}>{formatCurrency(balance)}</span>
      </header>
      <div className="cash-in-hand-panel">
        {stored.error && <p className="cash-in-hand-error" role="alert">{stored.error}</p>}
        <div className="cash-in-hand-empty">
          <div className="cash-in-hand-illustration" aria-hidden="true">
            <HandCoins className="cash-in-hand-hands" size={114} strokeWidth={1.6} />
            <Banknote className="cash-in-hand-note" size={44} strokeWidth={1.7} />
          </div>
          <p>Whenever you choose payment type as cash in your invoices,<br className="cash-in-hand-desktop-break" /> that amount will be reflected in cash in hand.</p>
          <button type="button" className="cash-in-hand-adjust-button" onClick={openDialog}>
            <SlidersHorizontal size={15} /> Adjust Cash
          </button>
        </div>
      </div>

      {dialogOpen && (
        <div
          className="cash-adjust-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDialog();
          }}
        >
          <section className="cash-adjust-dialog" role="dialog" aria-modal="true" aria-labelledby="cash-adjust-title">
            <header>
              <h2 id="cash-adjust-title">Adjust Cash</h2>
              <button type="button" aria-label="Close Adjust Cash dialog" onClick={closeDialog}><X size={20} /></button>
            </header>
            <form onSubmit={saveAdjustment}>
              <fieldset className="cash-adjust-types">
                <legend className="cash-adjust-sr-only">Cash adjustment type</legend>
                <label>
                  <input type="radio" name="cash-adjustment-type" checked={adjustmentType === "add"} onChange={() => setAdjustmentType("add")} />
                  Add Cash
                </label>
                <label>
                  <input type="radio" name="cash-adjustment-type" checked={adjustmentType === "reduce"} onChange={() => setAdjustmentType("reduce")} />
                  Reduce Cash
                </label>
              </fieldset>
              <label className="cash-adjust-field">
                <span>Enter Amount<b>*</b></span>
                <div className="cash-adjust-amount">
                  <span aria-hidden="true">₹</span>
                  <input
                    autoFocus
                    type="number"
                    min="0"
                    step="0.01"
                    value={amount}
                    onChange={(event) => {
                      setAmount(event.target.value);
                      setError("");
                    }}
                    aria-label="Enter Amount"
                    placeholder="0"
                  />
                </div>
              </label>
              <p className="cash-adjust-updated">Updated Cash: <strong>{formatCurrency(updatedCash)}</strong></p>
              <label className="cash-adjust-field">
                <span>Adjustment Date</span>
                <input
                  type="date"
                  value={adjustmentDate}
                  onChange={(event) => setAdjustmentDate(event.target.value)}
                  aria-label="Adjustment Date"
                />
              </label>
              <label className="cash-adjust-field">
                <span>Description</span>
                <input
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  aria-label="Description"
                  placeholder="Enter Description"
                />
              </label>
              {error && <p className="cash-adjust-error" role="alert">{error}</p>}
              <footer>
                <button type="button" onClick={closeDialog}>Cancel</button>
                <button type="submit" className="cash-adjust-save">Save</button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}

