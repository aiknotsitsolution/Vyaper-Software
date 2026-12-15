import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import LoginModal from "@/features/auth/LoginModal";
import DashboardLayout from "./layout/DashboardLayout";
import HomePage from "@/features/dashboard/HomePage";
import ItemsPage from "@/features/items/ItemsPage";
import PartiesPage from "@/features/parties/PartiesPage";
import WhatsAppConnectPage from "@/features/integrations/WhatsAppConnectPage";
import VyaparNetworkPage from "@/features/integrations/VyaparNetworkPage";
import SalesPage, { AddSalePage } from "@/features/sales/SalesPage";
import PaymentInPage from "@/features/payments/PaymentInPage";
import SaleOrdersPage, { SaleOrderForm } from "@/features/sales/SaleOrdersPage";
import OnlineStorePage from "@/features/online-store/OnlineStorePage";
import DeliveryChallanPage, { DeliveryChallanForm } from "@/features/delivery-challans/DeliveryChallanPage";
import CreditNotePage, { CreditNoteForm } from "@/features/credit-notes/CreditNotePage";
import VyaperPOSPage from "@/features/pos/VyaperPOSPage";
import SettingsRoute from "@/features/settings/SettingsRoute";

const PurchasePage = lazy(() => import("@/features/purchases/PurchasePage"));
const PurchaseBillsPage = lazy(() => import("@/features/purchases/PurchaseBillsPage"));
const PaymentOutPage = lazy(() => import("@/features/payments/PaymentOutPage"));
const ExpensesPage = lazy(() => import("@/features/expenses/ExpensesPage"));
const ExpenseForm = lazy(() => import("@/features/expenses/ExpensesPage").then((module) => ({ default: module.ExpenseForm })));
const PurchaseOrderPage = lazy(() => import("@/features/purchases/PurchaseOrderPage"));
const PurchaseOrderForm = lazy(() => import("@/features/purchases/PurchaseOrderPage").then((module) => ({ default: module.PurchaseOrderForm })));
const BankAccountsPage = lazy(() => import("@/features/banking/BankAccountsPage"));
const BankAccountForm = lazy(() => import("@/features/banking/BankAccountsPage").then((module) => ({ default: module.BankAccountForm })));
const CashInHandPage = lazy(() => import("@/features/banking/CashInHandPage"));
const ChequesPage = lazy(() => import("@/features/banking/ChequesPage"));
const LoanAccountsPage = lazy(() => import("@/features/banking/LoanAccountsPage"));
const ReportsPage = lazy(() => import("@/features/reports/ReportsPage"));
const SyncSharePage = lazy(() => import("@/features/integrations/SyncSharePage"));
const ImportItemsPage = lazy(() => import("@/features/items/ImportItemsPage"));
const ImportPartiesPage = lazy(() => import("@/features/parties/ImportPartiesPage"));
const ImportFromTallyPage = lazy(() => import("@/features/items/ImportFromTallyPage"));
const BulkUpdateItemsPage = lazy(() => import("@/features/items/BulkUpdateItemsPage"));
const BarcodeGeneratorPage = lazy(() => import("@/features/items/BarcodeGeneratorPage"));
const SetUpMyBusinessPage = lazy(() => import("@/features/settings/SetUpMyBusinessPage"));
const ToastNotifications = lazy(() => import("@/shared/notifications/ToastNotifications"));
const GoogleProfileManagerPage = lazy(() => import("@/features/integrations/GoogleProfileManagerPage"));
const TrackSalesmenPage = lazy(() => import("@/features/integrations/TrackSalesmenPage"));

export default function App() {
  const [authenticated, setAuthenticated] = useState(() => {
    try {
      return window.localStorage.getItem("vyapar-authenticated") === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const token = window.localStorage.getItem("vyapar-access-token");
    if (!token) return;

    const baseUrl = import.meta.env.VITE_API_BASE_URL || "http://localhost:5165/api/v1";
    fetch(`${baseUrl}/auth/session`, {
      headers: { Authorization: `Bearer ${token}` },
    }).then((response) => {
      if (response.ok) {
        setAuthenticated(true);
      } else {
        window.localStorage.removeItem("vyapar-access-token");
        window.localStorage.removeItem("vyapar-authenticated");
        setAuthenticated(false);
      }
    }).catch(() => {
      window.localStorage.removeItem("vyapar-access-token");
      window.localStorage.removeItem("vyapar-authenticated");
      setAuthenticated(false);
    });
  }, []);

  const authenticate = (token) => {
    try {
      window.localStorage.setItem("vyapar-authenticated", "true");
      if (token) window.localStorage.setItem("vyapar-access-token", token);
    } catch {
      // Authentication can still proceed when browser storage is restricted.
    }
    setAuthenticated(true);
  };

  return (
    <BrowserRouter>
      <>
        {!authenticated && (
          <LoginModal
            onAuthenticated={authenticate}
            onClose={() => setAuthenticated(true)}
          />
        )}
        <Suspense fallback={null}>
          <ToastNotifications />
        </Suspense>
        <Suspense fallback={null}>
          <Routes>
            <Route path="set-up-my-business" element={<DashboardLayout hideTopbar />}>
              <Route index element={<SetUpMyBusinessPage />} />
            </Route>
            <Route element={<DashboardLayout />}>
              <Route path="settings" element={<SettingsRoute />} />
              <Route path="google-profile-manager" element={<GoogleProfileManagerPage />} />
              <Route path="track-your-salesmen" element={<TrackSalesmenPage />} />
              <Route path="sale/add" element={<AddSalePage />} />
              <Route path="proforma/add" element={<AddSalePage kind="proforma" />} />
              <Route path="estimate/add" element={<AddSalePage kind="estimate" />} />
              <Route path="sale-order/add" element={<SaleOrderForm />} />
              <Route path="delivery-challan/add" element={<DeliveryChallanForm />} />
              <Route path="credit-note/add" element={<CreditNoteForm />} />
              <Route path="purchase-return-dr-note/add" element={<CreditNoteForm kind="debit" />} />
              <Route path="expenses/add" element={<ExpenseForm />} />
              <Route path="purchase-order/add" element={<PurchaseOrderForm />} />
              <Route path="bank-accounts/add" element={<BankAccountForm />} />
              <Route path="bank-accounts" element={<BankAccountsPage />} />
              <Route path="cheques" element={<ChequesPage />} />
              <Route path="loan-accounts" element={<LoanAccountsPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="sync-share" element={<SyncSharePage />} />
              <Route path="import-items" element={<ImportItemsPage />} />
              <Route path="import-parties" element={<ImportPartiesPage />} />
              <Route path="import-from-tally" element={<ImportFromTallyPage />} />
              <Route path="update-items-in-bulk" element={<BulkUpdateItemsPage />} />
              <Route path="barcode-generator" element={<BarcodeGeneratorPage />} />
              <Route path="vyaper-pos" element={<VyaperPOSPage />} />
              <Route path="delivery-challan" element={<DeliveryChallanPage />} />
              <Route path="credit-note" element={<CreditNotePage />} />
              <Route path="purchase-return-dr-note" element={<CreditNotePage kind="debit" />} />
              <Route path="sale-order" element={<SaleOrdersPage />} />
              <Route path="online-store" element={<OnlineStorePage />} />
              <Route path="purchase-order" element={<PurchaseOrderPage />} />
              <Route path="proforma-invoice" element={<SalesPage kind="proforma" />} />
              <Route path="estimate-quotation" element={<SalesPage kind="estimate" />} />
              <Route index element={<HomePage />} />
              <Route path="items" element={<ItemsPage />} />
              <Route path="parties" element={<PartiesPage />} />
              <Route path="whatsapp-connect" element={<WhatsAppConnectPage />} />
              <Route path="vyapar-network" element={<VyaparNetworkPage />} />
              <Route path="purchase-bills" element={<PurchaseBillsPage />} />
              <Route path="cash-in-hand" element={<CashInHandPage />} />
              <Route path="payment-out" element={<PaymentOutPage />} />
              <Route path="expenses" element={<ExpensesPage />} />
              <Route path="purchase" element={<PurchasePage />} />
              <Route path="sale-invoice" element={<SalesPage />} />
              <Route path="payment-in" element={<PaymentInPage />} />
              <Route path="*" element={<HomePage />} />
            </Route>
          </Routes>
        </Suspense>
      </>
    </BrowserRouter>
  );
}
