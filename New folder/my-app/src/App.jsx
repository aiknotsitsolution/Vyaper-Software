import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Lightbulb,
  MessageCircle,
  MoreVertical,
  Plus,
  Search,
} from "lucide-react";
import Sidebar from "./component/Sidebar";
import ItemsPage from "./component/ItemsPage";
import "./App.css";

const reports = ["Sale Report", "All Transactions", "Daybook Report", "Party Statement"];

const chartLabels = [
  "1 Dec",
  "4 Dec",
  "7 Dec",
  "10 Dec",
  "13 Dec",
  "16 Dec",
  "19 Dec",
  "22 Dec",
  "25 Dec",
  "28 Dec",
  "31 Dec",
];

function SalesChart() {
  return (
    <svg
      className="sales-chart"
      viewBox="0 0 760 280"
      preserveAspectRatio="none"
      role="img"
      aria-label="Sales chart for December, currently showing no sales"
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
          x={30 + index * 72.2}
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

function App() {
  const [activePage, setActivePage] = useState("Home");

  return (
    <div className="app-layout">
      <Sidebar onNavigate={setActivePage} />
      <main className="dashboard">
        <header className="topbar">
          <label className="transaction-search">
            <Search size={19} aria-hidden="true" />
            <input type="search" placeholder="Search Transactions" aria-label="Search Transactions" />
          </label>
          <div className="topbar-actions">
            <button className="action-button sale-button">
              <Plus size={16} strokeWidth={3} />
              Add Sale
            </button>
            <button className="action-button purchase-button">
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

        {activePage === "Items" ? (
          <ItemsPage />
        ) : (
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
                  <button className="period-button">
                    This Month
                    <ChevronDown size={16} />
                  </button>
                </div>
                <div className="chart-container">
                  <SalesChart />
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
        )}
      </main>
    </div>
  );
}

export default App;
