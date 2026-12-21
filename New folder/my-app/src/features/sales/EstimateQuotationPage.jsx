import SalesPage, { AddSalePage } from "./SalesPage";

export default function EstimateQuotationPage() {
  return <SalesPage kind="estimate" />;
}

export function AddEstimatePage() {
  return <AddSalePage kind="estimate" />;
}
