import { buildDocumentModel, documentRouter, startService } from "@vyapar/shared";

// Purchases mirror sales: the party balance goes negative (we owe the supplier) and stock goes up.
export const PURCHASE_TYPES = {
  "purchase-bill": { docType: "PURCHASE_BILL", label: "Purchase Bill", payable: true, party: -1, stock: 1 },
  "purchase-return-dr-note": { docType: "DEBIT_NOTE", label: "Debit Note", payable: true, party: 1, stock: -1 },
  "purchase-order": { docType: "PURCHASE_ORDER", label: "Purchase Order", payable: false, party: 0, stock: 0, convertsTo: ["purchase-bill"] },
};

const PurchaseDocument = buildDocumentModel("PurchaseDocument", "purchase_documents");

startService({
  name: "purchase-service",
  port: 5006,
  dbName: process.env.DB_NAME || "vyapar_purchase",
  routes: (app) => app.use("/purchases", documentRouter({ Model: PurchaseDocument, types: PURCHASE_TYPES })),
}).catch((error) => { console.error(error); process.exit(1); });
