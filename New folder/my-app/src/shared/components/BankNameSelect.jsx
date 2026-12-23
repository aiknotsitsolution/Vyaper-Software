const bankGroups = [
  {
    label: "Public Sector Banks",
    banks: [
      "Bank of Baroda",
      "Bank of India",
      "Bank of Maharashtra",
      "Canara Bank",
      "Central Bank of India",
      "Indian Bank",
      "Indian Overseas Bank",
      "Punjab & Sind Bank",
      "Punjab National Bank",
      "State Bank of India",
      "UCO Bank",
      "Union Bank of India",
    ],
  },
  {
    label: "Private Sector Banks",
    banks: [
      "Axis Bank",
      "Bandhan Bank",
      "City Union Bank",
      "CSB Bank",
      "DCB Bank",
      "Dhanlaxmi Bank",
      "Federal Bank",
      "HDFC Bank",
      "ICICI Bank",
      "IDBI Bank",
      "IDFC FIRST Bank",
      "IndusInd Bank",
      "Jammu & Kashmir Bank",
      "Karnataka Bank",
      "Karur Vysya Bank",
      "Kotak Mahindra Bank",
      "Nainital Bank",
      "RBL Bank",
      "South Indian Bank",
      "Tamilnad Mercantile Bank",
      "Yes Bank",
    ],
  },
  {
    label: "Small Finance Banks",
    banks: [
      "AU Small Finance Bank",
      "Capital Small Finance Bank",
      "Equitas Small Finance Bank",
      "ESAF Small Finance Bank",
      "Jana Small Finance Bank",
      "North East Small Finance Bank",
      "Shivalik Small Finance Bank",
      "Suryoday Small Finance Bank",
      "Ujjivan Small Finance Bank",
      "Unity Small Finance Bank",
      "Utkarsh Small Finance Bank",
    ],
  },
  {
    label: "Payments Banks",
    banks: [
      "Airtel Payments Bank",
      "Fino Payments Bank",
      "India Post Payments Bank",
      "Jio Payments Bank",
      "NSDL Payments Bank",
      "Paytm Payments Bank",
    ],
  },
];

const scheduledBankNames = new Set(bankGroups.flatMap(({ banks }) => banks));

export function BankNameSelect({ value = "", onChange, className = "" }) {
  const currentValueIsUnlisted = Boolean(value && !scheduledBankNames.has(value));

  return (
    <select
      className={`bank-name-select${className ? ` ${className}` : ""}`}
      value={value}
      onChange={onChange}
      aria-label="Bank Name"
    >
      <option value="">Select Bank</option>
      {currentValueIsUnlisted && <option value={value}>{value}</option>}
      {bankGroups.map(({ label, banks }) => (
        <optgroup key={label} label={label}>
          {banks.map((bank) => <option key={bank} value={bank}>{bank}</option>)}
        </optgroup>
      ))}
    </select>
  );
}
