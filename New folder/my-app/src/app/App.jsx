import { lazy, Suspense, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import LoginModal from "@/features/auth/LoginModal";
import { getSession } from "@/features/auth/authApi";
import { clearAccessToken, readAccessToken, saveAccessToken } from "@/features/auth/authStorage";
import { getBusinesses } from "@/features/businesses/businessApi";
import { LoadingIndicator } from "@/shared/components/LoadingIndicator";
import {
  getActiveBusinessId, getActiveBusinessOverrideVersion, getBusinessDefaultVersion,
  saveActiveBusinessAsDefault,
} from "@/features/businesses/businessStorage";
import {
  retrySession, sessionAuthenticated, sessionChecking, sessionUnauthenticated, sessionUnavailable,
} from "@/features/auth/authSlice";
import { businessAddedOrUpdated, businessesCleared, businessesLoaded } from "@/features/businesses/businessSlice";
import { businessTermsCleared } from "@/features/sales/businessTermsSlice";
import DashboardLayout from "./layout/DashboardLayout";
import HomePage from "@/features/dashboard/HomePage";
import EstimateQuotationPage, { AddEstimatePage } from "@/features/sales/EstimateQuotationPage";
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
const BusinessProfilePage = lazy(() => import("@/features/settings/BusinessProfilePage"));
const ToastNotifications = lazy(() => import("@/shared/notifications/ToastNotifications"));
const GoogleProfileManagerPage = lazy(() => import("@/features/integrations/GoogleProfileManagerPage"));
const TrackSalesmenPage = lazy(() => import("@/features/integrations/TrackSalesmenPage"));
const MarketingToolsPage = lazy(() => import("@/features/marketing/MarketingToolsPage"));
const SmartAdsPage = lazy(() => import("@/features/marketing/SmartAdsPage"));

export default function App() {
  const dispatch = useDispatch();
  const { status: authStatus, error: authError, retryCount } = useSelector((state) => state.auth);
  const businesses = useSelector((state) => state.businesses);
  const [accessToken, setAccessToken] = useState(readAccessToken);

  useEffect(() => {
    if (!accessToken) {
      dispatch(businessesCleared());
      dispatch(businessTermsCleared());
      return undefined;
    }

    const controller = new AbortController();
    dispatch(sessionChecking());

    const restoreSession = async () => {
      try {
        await getSession(accessToken, controller.signal);
        const ownedBusinesses = await getBusinesses(accessToken, controller.signal);
        if (!Array.isArray(ownedBusinesses)) {
          throw new Error("The Business API returned an invalid business list.");
        }
        if (controller.signal.aborted) return;

        dispatch(businessesLoaded(ownedBusinesses));
        const storedBusinessId = getActiveBusinessId();
        const storedBusiness = ownedBusinesses.find((business) => business.id === storedBusinessId);
        const defaultBusiness = ownedBusinesses.find((business) => business.isDefault);
        const defaultVersion = getBusinessDefaultVersion(ownedBusinesses);
        const hasCurrentDeviceOverride = storedBusiness
          && getActiveBusinessOverrideVersion() === defaultVersion;
        const activeBusiness = hasCurrentDeviceOverride
          ? storedBusiness
          : defaultBusiness || storedBusiness || ownedBusinesses[0];
        if (activeBusiness && !hasCurrentDeviceOverride) saveActiveBusinessAsDefault(activeBusiness.id);
        dispatch(sessionAuthenticated());
      } catch (error) {
        if (controller.signal.aborted || error.name === "AbortError") return;
        if (error.status === 401) {
          let storageError = "";
          try {
            clearAccessToken();
          } catch (errorWhileClearing) {
            storageError = errorWhileClearing.message;
          }
          setAccessToken(null);
          dispatch(businessesCleared());
          dispatch(businessTermsCleared());
          dispatch(sessionUnauthenticated(
            storageError || error.message || "Your session is no longer valid. Please sign in again.",
          ));
          return;
        }
        dispatch(sessionUnavailable(error.message));
      }
    };

    restoreSession();
    return () => controller.abort();
  }, [accessToken, dispatch, retryCount]);

  const authenticate = (token) => {
    if (!token) {
      throw new Error("The authentication service did not return an access token.");
    }
    saveAccessToken(token);
    setAccessToken(token);
    dispatch(sessionChecking());
  };

  const onBusinessCreated = (business) => {
    dispatch(businessAddedOrUpdated(business));
  };

  return (
    <>
      {authStatus === "unauthenticated" && (
        <LoginModal onAuthenticated={authenticate} initialError={authError} />
      )}
      {authStatus === "checking" && (
        <AuthStatusScreen message="Checking your Vyapar session..." />
      )}
      {authStatus === "unavailable" && (
        <AuthStatusScreen
          message={authError || "The backend is unavailable. Your saved session has been kept."}
          onRetry={() => dispatch(retrySession())}
        />
      )}
      {authStatus === "authenticated" && (
        <>
          <Suspense fallback={<LoadingIndicator label="Loading notifications..." overlay />}>
            <ToastNotifications />
          </Suspense>
          <Suspense fallback={<LoadingIndicator label="Loading page..." overlay />}>
            <Routes>
                <Route path="set-up-my-business" element={<DashboardLayout hideTopbar />}>
                  <Route index element={
                    <SetUpMyBusinessPage
                      token={accessToken}
                      onBusinessCreated={onBusinessCreated}
                      canClose={businesses.length > 0}
                    />
                  } />
                  
                </Route>
                {businesses.length > 0 ? (
                <>
                <Route element={<DashboardLayout hideSidebar hideHeader />}>
                  <Route path="settings" element={<SettingsRoute />} />
                </Route>
                <Route element={<DashboardLayout />}>
                  <Route path="edit-profile" element={<BusinessProfilePage token={accessToken} />} />
                  <Route path="google-profile-manager" element={<GoogleProfileManagerPage />} />
                  <Route path="track-your-salesmen" element={<TrackSalesmenPage />} />
                  <Route path="marketing-tools" element={<MarketingToolsPage />} />
                  <Route path="smart-ads" element={<SmartAdsPage />} />
                  <Route path="sale/add" element={<AddSalePage />} />
                  <Route path="proforma/add" element={<AddSalePage kind="proforma" />} />
                  <Route path="estimate/add" element={<AddEstimatePage />} />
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
                  <Route path="estimate-quotation" element={<EstimateQuotationPage />} />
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
                  <Route path="*" element={<NotFoundPage />} />
                </Route>
                </>
                ) : (
                  <Route path="*" element={<Navigate to="/set-up-my-business" replace />} />
                )}
            </Routes>
          </Suspense>
        </>
      )}
    </>
  );
}

function AuthStatusScreen({ message, onRetry }) {
  return (
    <div className="login-modal-backdrop">
      <section className="login-modal" role={onRetry ? "alert" : "status"}>
        <div className="login-brand" aria-label="Vyapar">
          <span className="login-brand-mark">V</span>
          <strong>Vyapar</strong>
        </div>
        <p className="login-error">{message}</p>
        {onRetry && (
          <button type="button" className="login-primary-button" onClick={onRetry}>
            Retry connection
          </button>
        )}
      </section>
    </div>
  );
}

function NotFoundPage() {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <main role="status" style={{ maxWidth: 640, margin: "4rem auto", padding: "2rem" }}>
      <h1>Page unavailable</h1>
      <p>No screen is configured for <code>{location.pathname}</code> in this version.</p>
      <button type="button" className="login-primary-button" onClick={() => navigate("/")}>
        Return to dashboard
      </button>
    </main>
  );
}
