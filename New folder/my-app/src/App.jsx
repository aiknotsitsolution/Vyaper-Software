import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  BrowserRouter,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Lightbulb,
  Menu,
  MessageCircle,
  MoreVertical,
  Plus,
  Search,
} from "lucide-react";
import Sidebar from "./component/Sidebar";
import ItemsPage from "./component/ItemsPage";
import SettingsPage from "./component/SettingsPage";
import PartiesPage from "./component/PartiesPage";
import WhatsAppConnectPage from "./component/WhatsAppConnectPage";
import VyaparNetworkPage from "./component/VyaparNetworkPage";
import SalesPage, { AddSalePage } from "./component/SalesPage";
import PaymentInPage from "./component/PaymentInPage";
import SaleOrdersPage, { SaleOrderForm } from "./component/SaleOrdersPage";
import OnlineStorePage from "./component/OnlineStorePage";
import DeliveryChallanPage, { DeliveryChallanForm } from "./component/DeliveryChallanPage";
import CreditNotePage, { CreditNoteForm } from "./component/CreditNotePage";
import VyaperPOSPage from "./component/VyaperPOSPage";
import { getPagePath } from "./routes";
import "./App.css";

const PurchasePage = lazy(() => import("./component/PurchasePage"));
const PurchaseBillsPage = lazy(() => import("./component/PurchaseBillsPage"));
const PaymentOutPage = lazy(() => import("./component/PaymentOutPage"));
const ExpensesPage = lazy(() => import("./component/ExpensesPage"));
const ExpenseForm = lazy(() => import("./component/ExpensesPage").then((module) => ({ default: module.ExpenseForm })));
const PurchaseOrderPage = lazy(() => import("./component/PurchaseOrderPage"));
const PurchaseOrderForm = lazy(() => import("./component/PurchaseOrderPage").then((module) => ({ default: module.PurchaseOrderForm })));
const BankAccountsPage = lazy(() => import("./component/BankAccountsPage"));
const BankAccountForm = lazy(() => import("./component/BankAccountsPage").then((module) => ({ default: module.BankAccountForm })));
const CashInHandPage = lazy(() => import("./component/CashInHandPage"));
const ToastNotifications = lazy(() => import("./component/ToastNotifications"));
const GoogleProfileManagerPage = lazy(() => import("./component/GoogleProfileManagerPage"));

const reports = ["Sale Report", "All Transactions", "Daybook Report", "Party Statement"];
const periodOptions = [
  "Last Month",
  "This Week",
  "This Month",
  "This Quarter",
  "Half Year",
  "This year",
];

function getPeriodRange(period, now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();

  if (period === "Last Month") {
    return {
      start: new Date(year, month - 1, 1),
      end: new Date(year, month, 0),
    };
  }
  if (period === "This Week") {
    const start = new Date(year, month, now.getDate() - ((now.getDay() + 6) % 7));
    return { start, end: new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6) };
  }
  if (period === "This Quarter") {
    const quarterStart = Math.floor(month / 3) * 3;
    return {
      start: new Date(year, quarterStart, 1),
      end: new Date(year, quarterStart + 3, 0),
    };
  }
  if (period === "Half Year") {
    const halfYearStart = Math.floor(month / 6) * 6;
    return {
      start: new Date(year, halfYearStart, 1),
      end: new Date(year, halfYearStart + 6, 0),
    };
  }
  if (period === "This year") {
    return { start: new Date(year, 0, 1), end: new Date(year, 11, 31) };
  }

  return { start: new Date(year, month, 1), end: new Date(year, month + 1, 0) };
}

function formatDayLabel(date) {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function getChartLabels(period) {
  const { start, end } = getPeriodRange(period);
  if (period === "This Week") {
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
      return formatDayLabel(date);
    });
  }

  if (period === "This Month" || period === "Last Month") {
    const daysInMonth = end.getDate();
    return Array.from({ length: 11 }, (_, index) => {
      const day = Math.round((index * (daysInMonth - 1)) / 10) + 1;
      return formatDayLabel(new Date(start.getFullYear(), start.getMonth(), day));
    });
  }

  const monthCount = period === "This Quarter" ? 3 : period === "Half Year" ? 6 : 12;
  return Array.from({ length: monthCount }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth() + index, 1);
    return date.toLocaleDateString("en", { month: "short" });
  });
}

function SalesChart({ period }) {
  const chartLabels = getChartLabels(period);

  return (
    <svg
      className="sales-chart"
      viewBox="0 0 760 280"
      preserveAspectRatio="none"
      role="img"
      aria-label={`Sales chart for ${period}; currently showing no sales`}
    >
      {[24, 67, 110, 153, 196, 239].map((y, index) => (
        <g key={y}>
          <text x="0" y={y + 4} className="chart-y-label">
            {(1 - index * 0.2).toFixed(index === 0 || index === 5 ? 0 : 1)}
          </text>
          <line x1="30" x2="752" y1={y} y2={y} className="chart-grid-line" />
        </g>
      ))}
      <line x1="30" x2="30" y1="24" y2="239" className="chart-axis-line" />
      <line x1="30" x2="752" y1="239" y2="239" className="chart-sales-line" />
      {chartLabels.map((label, index) => (
        <text
          key={label}
          x={30 + (index * 722) / (chartLabels.length - 1)}
          y="261"
          textAnchor={index === 0 ? "start" : index === chartLabels.length - 1 ? "end" : "middle"}
          className="chart-x-label"
        >
          {label}
        </text>
      ))}
    </svg>
  );
}

function PeriodSelector({ period, onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const selectorRef = useRef(null);

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (!selectorRef.current?.contains(event.target)) setIsOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, []);

  return (
    <div className="period-picker" ref={selectorRef}>
      <button
        className="period-button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        {period}
        <ChevronDown size={16} />
      </button>
      {isOpen && (
        <div className="period-menu" role="listbox" aria-label="Sales period">
          {periodOptions.map((option) => (
            <button
              className={`period-option${period === option ? " selected" : ""}`}
              key={option}
              role="option"
              aria-selected={period === option}
              onClick={() => {
                onChange(option);
                setIsOpen(false);
              }}
            >
              <span>{option}</span>
              {period === option && <Check size={16} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SummaryCard({ title, direction, tone }) {
  const DirectionIcon = direction === "down" ? ArrowDown : ArrowUp;

  return (
    <section className="summary-card">
      <div>
        <p className="card-label">{title}</p>
        <p className="summary-amount">₹ 0</p>
      </div>
      <span className={`summary-icon ${tone}`} aria-hidden="true">
        <DirectionIcon size={25} strokeWidth={1.8} />
      </span>
      <p className="summary-note">You don’t have any {title.toLowerCase().replace("total ", "")} as of now.</p>
    </section>
  );
}

function ConnectionCard({ type }) {
  const isWhatsApp = type === "whatsapp";

  return (
    <section className="connection-card">
      <div className="connection-heading">
        <span className={`service-icon ${isWhatsApp ? "whatsapp-icon" : "google-icon"}`}>
          {isWhatsApp ? <MessageCircle size={16} fill="currentColor" /> : "G"}
        </span>
        <h2>{isWhatsApp ? "WhatsApp Connect" : "Google Profile Manager"}</h2>
        {isWhatsApp && <span className="logged-out">LOGGED OUT</span>}
      </div>
      <p className="connection-description">
        <Lightbulb size={15} />
        {isWhatsApp
          ? "Digital-first MSMEs grow 2x faster"
          : "Reply to negative reviews professionally to build trust"}
      </p>
      <button className="connect-button">
        {isWhatsApp ? "Connect WhatsApp" : "Connect Now"}
      </button>
    </section>
  );
}

function HomePage() {
  const [salesPeriod, setSalesPeriod] = useState("This Month");

  return (
    <div className="dashboard-grid">
      <div className="dashboard-main-column">
        <div className="summary-row">
          <SummaryCard title="Total Receivable" direction="down" tone="green" />
          <SummaryCard title="Total Payable" direction="up" tone="pink" />
        </div>

        <section className="sales-card">
          <div className="sales-card-heading">
            <div>
              <h1 className="card-label">Total Sale</h1>
              <p className="summary-amount">₹ 0</p>
            </div>
            <PeriodSelector period={salesPeriod} onChange={setSalesPeriod} />
          </div>
          <div className="chart-container">
            <SalesChart period={salesPeriod} />
          </div>
        </section>

        <section className="reports-card">
          <div className="reports-heading">
            <h2>Most Used Reports</h2>
            <button className="view-all-button">View All</button>
          </div>
          <div className="report-links">
            {reports.map((report) => (
              <button className="report-link" key={report}>
                <span>{report}</span>
                <ChevronRight size={22} />
              </button>
            ))}
          </div>
        </section>
      </div>

      <aside className="dashboard-side-column" aria-label="Business services">
        <div className="connection-list">
          <ConnectionCard type="whatsapp" />
          <ConnectionCard type="google" />
        </div>
        <button className="add-widget-button">
          <span>Add Widget of Your Choice</span>
          <Plus size={25} strokeWidth={1.5} />
        </button>
      </aside>
    </div>
  );
}

function DashboardLayout({ hideSidebar = false }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const navigateToPage = (page) => {
    const options = page === "Settings"
      ? { state: { from: location.pathname } }
      : undefined;
    navigate(getPagePath(page), options);
  };

  const handleSidebarNavigate = (page) => {
    setMobileNavOpen(false);
    navigateToPage(page);
  };

  return (
    <div className="app-layout">
      {!hideSidebar && mobileNavOpen && (
        <button
          className="mobile-nav-backdrop"
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      {!hideSidebar && (
        <Sidebar
          activePage={location.pathname}
          onNavigate={handleSidebarNavigate}
          onClose={() => setMobileNavOpen(false)}
          mobileNavOpen={mobileNavOpen}
        />
      )}
      <main className="dashboard">
        <header className="topbar">
          {!hideSidebar && (
            <button
              className="mobile-nav-toggle"
              type="button"
              aria-label="Open navigation menu"
              aria-controls="app-sidebar"
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen(true)}
            >
              <Menu size={20} />
            </button>
          )}
          <label className="transaction-search">
            <Search size={19} aria-hidden="true" />
            <input type="search" placeholder="Search Transactions" aria-label="Search Transactions" />
          </label>
          <div className="topbar-actions">
            <button
              className="action-button sale-button"
              onClick={() => navigateToPage("Add Sale")}
            >
              <Plus size={16} strokeWidth={3} />
              Add Sale
            </button>
            <button
              className="action-button purchase-button"
              onClick={() => navigateToPage("Purchase")}
            >
              <Plus size={16} strokeWidth={3} />
              Add Purchase
            </button>
            <button className="quick-add-button" aria-label="More quick actions">
              <Plus size={19} />
            </button>
            <span className="topbar-divider" />
            <button className="more-button" aria-label="More options">
              <MoreVertical size={19} />
            </button>
          </div>
        </header>
        <Outlet />
      </main>
    </div>
  );
}

function SettingsRoute() {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <SettingsPage
      onClose={() => navigate(location.state?.from || "/")}
      initialCategory={location.state?.category || "General"}
    />
  );
}

function App() {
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

export default App;
