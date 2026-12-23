export function LoadingIndicator({ label = "Loading", overlay = false }) {
  return (
    <span className={`app-loading-indicator${overlay ? " is-overlay" : ""}`} role="status" aria-live="polite">
      <span className="app-loading-spinner" aria-hidden="true" />
      <span className={overlay ? "" : "visually-hidden"}>{label}</span>
    </span>
  );
}
