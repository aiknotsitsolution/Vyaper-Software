import { MoreVertical } from "lucide-react";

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
  return (
    <section className="cheques-page">
      <header className="cheques-heading">
        <h1>Cheque Details</h1>
        <MoreVertical size={19} aria-hidden="true" />
      </header>
      <div className="cheques-panel">
        <div className="cheques-empty">
          <ChequeEmptyIllustration />
          <h2>No Cheques to Show</h2>
          <p>You haven&apos;t added any Cheque transactions yet.</p>
        </div>
      </div>
    </section>
  );
}
