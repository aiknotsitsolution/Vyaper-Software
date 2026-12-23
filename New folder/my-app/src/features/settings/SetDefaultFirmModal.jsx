import { useCallback, useEffect, useState } from "react";
import { Globe2, Laptop, X } from "lucide-react";
import { LoadingIndicator } from "@/shared/components/LoadingIndicator";
import { useConfirmDialog } from "@/shared/components/useConfirmDialog";

export default function SetDefaultFirmModal({ business, onClose, onSetDefault }) {
  const { confirm, dialog, isOpen: confirmationOpen } = useConfirmDialog();
  const [savingScope, setSavingScope] = useState("");
  const [error, setError] = useState("");
  const requestClose = useCallback(async () => {
    if (savingScope) return;
    if (await confirm({
      title: "Close Default Firm Settings?",
      message: "Your unsaved choice will be discarded.",
      confirmLabel: "Discard choice",
      destructive: true,
    })) onClose();
  }, [confirm, onClose, savingScope]);

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape" && !savingScope && !confirmationOpen) requestClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [confirmationOpen, requestClose, savingScope]);

  const chooseScope = async (scope) => {
    setSavingScope(scope);
    setError("");
    try {
      await onSetDefault(business, scope);
      onClose();
    } catch (saveError) {
      setError(saveError.message || "The default firm could not be saved.");
      setSavingScope("");
    }
  };

  return (
    <div
      className="firm-default-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !savingScope) requestClose();
      }}
    >
      {dialog}
      <section className="firm-default-modal" role="dialog" aria-modal="true" aria-labelledby="firm-default-title">
        <header>
          <div>
            <h2 id="firm-default-title">Set <span>{business.name}</span> as default</h2>
            <p>Choose where this firm should open by default.</p>
          </div>
          <button type="button" aria-label="Close default firm settings" disabled={Boolean(savingScope)} onClick={requestClose}>
            <X size={19} />
          </button>
        </header>
        <div className="firm-default-options">
          <button type="button" disabled={Boolean(savingScope)} onClick={() => chooseScope("all")}>
            <Globe2 size={19} />
            <strong>{savingScope === "all" ? <><LoadingIndicator label="Saving default firm" /> Saving...</> : "All my devices"}</strong>
            <span>This firm will open by default across your devices. You can still change firms anytime.</span>
          </button>
          <button type="button" disabled={Boolean(savingScope)} onClick={() => chooseScope("device")}>
            <Laptop size={19} />
            <strong>{savingScope === "device" ? <><LoadingIndicator label="Saving default firm" /> Saving...</> : "Just this device"}</strong>
            <span>Set this firm as the default only on this device. Other devices won't be affected.</span>
          </button>
        </div>
        {error && <p className="firm-default-error" role="alert">{error}</p>}
      </section>
    </div>
  );
}
