const STORAGE_KEY = "vyapar-purchase-bills";

export const initialPurchaseBills = [
  {
    id: "purchase-05",
    number: "05",
    date: "2026-12-09",
    party: "Umar Events",
    phone: "8871686668",
    paymentType: "Cash",
    total: 1965290,
    paid: 0,
    balance: 1965290,
    stateOfSupply: "Madhya Pradesh",
    items: [
      {
        category: "ALL",
        item: "Aluminium Dome (132x500)",
        hsn: "",
        expiry: "",
        qty: "66000",
        unit: "Sqf",
        price: "25",
        tax: "18",
      },
      {
        category: "ALL",
        item: "Transport Bhopal to Jabalpur to Bhopal",
        hsn: "",
        expiry: "",
        qty: "620",
        unit: "Kmt",
        price: "25",
        tax: "18",
      },
    ],
    history: [{ action: "Purchase bill created", date: "2026-12-09" }],
  },
];

export function loadPurchaseBills() {
  let serialized;
  try {
    serialized = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    throw new Error("Purchase bills could not be loaded from this browser.");
  }
  if (serialized === null) return initialPurchaseBills;

  let bills;
  try {
    bills = JSON.parse(serialized);
  } catch {
    throw new Error("Saved purchase bill data is invalid.");
  }
  if (!Array.isArray(bills) || bills.some((bill) => !bill || typeof bill.party !== "string")) {
    throw new Error("Saved purchase bill data is invalid.");
  }
  return bills;
}

export function savePurchaseBill(bill) {
  const bills = loadPurchaseBills();
  const existingIndex = bills.findIndex((entry) => entry.id === bill.id);
  const updatedBills = existingIndex < 0
    ? [bill, ...bills]
    : bills.map((entry, index) => index === existingIndex ? bill : entry);

  savePurchaseBills(updatedBills);
  return updatedBills;
}

export function savePurchaseBills(bills) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bills));
  } catch {
    throw new Error("Purchase bills could not be saved. Check this browser's storage and try again.");
  }
}

export function getNextPurchaseNumber(bills) {
  return String(bills.reduce(
    (largest, bill) => Math.max(largest, Number(bill.number) || 0),
    0,
  ) + 1).padStart(2, "0");
}
