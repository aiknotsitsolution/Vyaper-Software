import { Calculator } from "lucide-react";

export default function SystemCalculatorButton({ label = "Open Calculator" }) {
  return (
    <a
      className="system-calculator-button"
      href="calculator:"
      aria-label={label}
      title="Open Windows Calculator"
    >
      <Calculator size={18} />
    </a>
  );
}
