import { buildDocumentModel, documentRouter, startService } from "@vyapar/shared";

// party: sign applied to the party balance (+ = customer owes us). stock: sign applied to item quantity.
export const SALE_TYPES = {
  "sale-invoice": { docType: "SALE_INVOICE", label: "Sale Invoice", payable: true, party: 1, stock: -1 },
  "credit-note": { docType: "CREDIT_NOTE", label: "Credit Note", payable: true, party: -1, stock: 1 },
  "estimate-quotation": { docType: "ESTIMATE", label: "Estimate", payable: false, party: 0, stock: 0, convertsTo: ["sale-order", "sale-invoice"] },
  "proforma-invoice": { docType: "PROFORMA", label: "Proforma Invoice", payable: false, party: 0, stock: 0, convertsTo: ["sale-invoice"] },
  "sale-order": { docType: "SALE_ORDER", label: "Sale Order", payable: false, party: 0, stock: 0, convertsTo: ["sale-invoice"] },
  "delivery-challan": { docType: "DELIVERY_CHALLAN", label: "Delivery Challan", payable: false, party: 0, stock: 0, convertsTo: ["sale-invoice"] },
};

const SaleDocument = buildDocumentModel("SaleDocument", "sale_documents");

startService({
  name: "sales-service",
  port: 5005,
  dbName: process.env.DB_NAME || "vyapar_sales",
  routes: (app) => app.use("/sales", documentRouter({ Model: SaleDocument, types: SALE_TYPES })),
}).catch((error) => { console.error(error); process.exit(1); });
