import { AlertTriangle, X } from "lucide-react";

export function ConfirmDialog({ request, onResolve }) {
  if (!request) return null;
  return (
    <div
      className="app-confirm-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onResolve(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onResolve(false);
        }
      }}
    >
      <section
        className="app-confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="app-confirm-title"
        aria-describedby="app-confirm-message"
      >
        <button className="app-confirm-close" type="button" aria-label="Close confirmation" onClick={() => onResolve(false)}>
          <X size={18} />
        </button>
        <div className={`app-confirm-icon${request.destructive ? " is-destructive" : ""}`}>
          <AlertTriangle size={22} />
        </div>
        <h2 id="app-confirm-title">{request.title}</h2>
        <p id="app-confirm-message">{request.message}</p>
        <footer>
          <button type="button" className="app-confirm-cancel" autoFocus onClick={() => onResolve(false)}>
            {request.cancelLabel}
          </button>
          <button
            type="button"
            className={`app-confirm-accept${request.destructive ? " is-destructive" : ""}`}
            onClick={() => onResolve(true)}
          >
            {request.confirmLabel}
          </button>
        </footer>
      </section>
    </div>
  );
}
