import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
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
const ToastNotifications = lazy(() => import("@/shared/notifications/ToastNotifications"));
const GoogleProfileManagerPage = lazy(() => import("@/features/integrations/GoogleProfileManagerPage"));

export default function App() {
  return (
    <BrowserRouter>
      <>
        <Suspense fallback={null}>
          <ToastNotifications />
        </Suspense>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/settings" element={<SettingsRoute />} />
            <Route path="/google-profile-manager" element={<DashboardLayout />}>
              <Route index element={<GoogleProfileManagerPage />} />
            </Route>
            <Route path="/sale/add" element={<AddSalePage />} />
            <Route path="/proforma/add" element={<AddSalePage kind="proforma" />} />
            <Route path="/estimate/add" element={<AddSalePage kind="estimate" />} />
            <Route path="/sale-order/add" element={<SaleOrderForm />} />
            <Route path="/delivery-challan/add" element={<DeliveryChallanForm />} />
            <Route path="/credit-note/add" element={<CreditNoteForm />} />
            <Route path="/purchase-return-dr-note/add" element={<CreditNoteForm kind="debit" />} />
            <Route path="/expenses/add" element={<ExpenseForm />} />
            <Route path="/purchase-order/add" element={<PurchaseOrderForm />} />
            <Route path="/bank-accounts/add" element={<DashboardLayout />}>
              <Route index element={<BankAccountForm />} />
            </Route>
            <Route path="/bank-accounts" element={<DashboardLayout />}>
              <Route index element={<BankAccountsPage />} />
            </Route>
            <Route path="/vyaper-pos" element={<VyaperPOSPage />} />
            <Route path="/delivery-challan" element={<DashboardLayout />}>
              <Route index element={<DeliveryChallanPage />} />
            </Route>
            <Route path="/credit-note" element={<DashboardLayout />}>
              <Route index element={<CreditNotePage />} />
            </Route>
            <Route path="/purchase-return-dr-note" element={<DashboardLayout />}>
              <Route index element={<CreditNotePage kind="debit" />} />
            </Route>
            <Route path="/sale-order" element={<DashboardLayout />}>
              <Route index element={<SaleOrdersPage />} />
            </Route>
            <Route path="/online-store" element={<DashboardLayout />}>
              <Route index element={<OnlineStorePage />} />
            </Route>
            <Route path="/purchase-order" element={<DashboardLayout />}>
              <Route index element={<PurchaseOrderPage />} />
            </Route>
            <Route path="/proforma-invoice" element={<DashboardLayout />}>
              <Route index element={<SalesPage kind="proforma" />} />
            </Route>
            <Route path="/estimate-quotation" element={<DashboardLayout />}>
              <Route index element={<SalesPage kind="estimate" />} />
            </Route>
            <Route path="/" element={<DashboardLayout />}>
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
