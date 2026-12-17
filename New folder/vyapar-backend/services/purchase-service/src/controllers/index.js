import {
  buildDocumentModel, createDocumentController, documentBodySchema,
} from "@vyapar/shared";

export const PURCHASE_TYPES = {
  "purchase-bill": { docType: "PURCHASE_BILL", label: "Purchase Bill", payable: true, party: -1, stock: 1 },
  "purchase-return-dr-note": { docType: "DEBIT_NOTE", label: "Debit Note", payable: true, party: 1, stock: -1 },
  "purchase-order": { docType: "PURCHASE_ORDER", label: "Purchase Order", payable: false, party: 0, stock: 0, convertsTo: ["purchase-bill"] },
};

const PurchaseDocument = buildDocumentModel("PurchaseDocument", "purchase_documents");

export const purchaseController = createDocumentController({
  Model: PurchaseDocument,
  types: PURCHASE_TYPES,
  bodySchema: documentBodySchema,
});
