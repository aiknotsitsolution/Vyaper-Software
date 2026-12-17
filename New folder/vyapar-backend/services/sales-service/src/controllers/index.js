import {
  buildDocumentModel, createDocumentController, documentBodySchema,
} from "@vyapar/shared";

export const SALE_TYPES = {
  "sale-invoice": { docType: "SALE_INVOICE", label: "Sale Invoice", payable: true, party: 1, stock: -1, convertsTo: ["credit-note"] },
  "credit-note": { docType: "CREDIT_NOTE", label: "Credit Note", payable: true, party: -1, stock: 1 },
  "estimate-quotation": { docType: "ESTIMATE", label: "Estimate", payable: false, party: 0, stock: 0, convertsTo: ["sale-order", "sale-invoice"] },
  "proforma-invoice": { docType: "PROFORMA", label: "Proforma Invoice", payable: false, party: 0, stock: 0, convertsTo: ["sale-invoice"] },
  "sale-order": { docType: "SALE_ORDER", label: "Sale Order", payable: false, party: 0, stock: 0, convertsTo: ["sale-invoice"] },
  "delivery-challan": { docType: "DELIVERY_CHALLAN", label: "Delivery Challan", payable: false, party: 0, stock: 0, convertsTo: ["sale-invoice"] },
};

const SaleDocument = buildDocumentModel("SaleDocument", "sale_documents");

export const salesController = createDocumentController({
  Model: SaleDocument,
  types: SALE_TYPES,
  bodySchema: documentBodySchema,
});
