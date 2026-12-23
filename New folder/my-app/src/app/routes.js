const fixedRoutes = {
  Home: "/",
  Items: "/items",
  Parties: "/parties",
  "Sale Invoice": "/sale-invoice",
  "Sale Invoices": "/sale-invoice",
  Sale: "/sale-invoice",
  "Add Sale": "/sale/add",
  "Proforma Invoice": "/proforma-invoice",
  "Add Proforma": "/proforma/add",
  "Estimate/Quotation": "/estimate-quotation",
  "Add Estimate": "/estimate/add",
  "Payment-In": "/payment-in",
  "Payment-Out": "/payment-out",
  "Sale Order": "/sale-order",
  "Add Sale Order": "/sale-order/add",
  "Purchase Bills": "/purchase-bills",
  "Bank Accounts": "/bank-accounts",
  "Cash in Hand": "/cash-in-hand",
  Cheques: "/cheques",
  "Loan Accounts": "/loan-accounts",
  Reports: "/reports",
  "Sync & Share": "/sync-share",
  "Import Items": "/import-items",
  "Barcode Generator": "/barcode-generator",
  "Set Up My Business": "/set-up-my-business",
  "Edit Profile": "/edit-profile",
  "Purchase Order": "/purchase-order",
  Expenses: "/expenses",
  Purchase: "/purchase",
  "Online Store": "/online-store",
  "Delivery Challan": "/delivery-challan",
  "Add Delivery Challan": "/delivery-challan/add",
  "Sale Return/ Credit Note": "/credit-note",
  "Credit Note": "/credit-note",
  "Purchase Return/Dr. Note": "/purchase-return-dr-note",
  "Google Profile Manager": "/google-profile-manager",
  "Marketing Tools": "/marketing-tools",
  "Whatsapp Marketing": "/marketing-tools",
  "Smart Ads": "/smart-ads",
  "Vyaper POS": "/vyaper-pos",
  "Party details": "/parties",
  "Whatsapp connect": "/whatsapp-connect",
  "Whatsapp Connect": "/whatsapp-connect",
  "Vyapar network": "/vyapar-network",
  Settings: "/settings",
};

export function getPagePath(page) {
  if (fixedRoutes[page]) return fixedRoutes[page];

  const slug = page
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return `/${slug}`;
}
