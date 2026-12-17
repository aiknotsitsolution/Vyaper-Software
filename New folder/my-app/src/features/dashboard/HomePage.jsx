import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Lightbulb,
  MessageCircle,
  Plus,
} from "lucide-react";
import { getDashboardSummary, getSalesTrend } from "@/features/reports/reportsApi";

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

function localDateValue(date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function SalesChart({ period, trend }) {
  const chartLabels = getChartLabels(period);
  const values = trend.map((entry) => Number(entry.total) || 0);
  const maximum = Math.max(1, ...values);
  const points = values.map((value, index) => {
    const x = values.length < 2 ? 391 : 30 + (index * 722) / (values.length - 1);
    const y = 239 - (value / maximum) * 190;
    return `${x},${y}`;
  }).join(" ");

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
      {points
        ? <polyline points={points} className="chart-sales-line" fill="none" />
        : <line x1="30" x2="752" y1="239" y2="239" className="chart-sales-line" />}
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

function SummaryCard({ title, direction, tone, value }) {
  const DirectionIcon = direction === "down" ? ArrowDown : ArrowUp;

  return (
    <section className="summary-card">
      <div>
        <p className="card-label">{title}</p>
        <p className="summary-amount">{formatCurrency(value)}</p>
      </div>
      <span className={`summary-icon ${tone}`} aria-hidden="true">
        <DirectionIcon size={25} strokeWidth={1.8} />
      </span>
      <p className="summary-note">Current business balance</p>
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

export default function HomePage() {
  const [salesPeriod, setSalesPeriod] = useState("This Month");
  const [dashboard, setDashboard] = useState(null);
  const [salesTrend, setSalesTrend] = useState([]);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    const { start, end } = getPeriodRange(salesPeriod);
    const params = { from: localDateValue(start), to: localDateValue(end) };
    const controller = new AbortController();
    Promise.all([
      getDashboardSummary(params, controller.signal),
      getSalesTrend({ ...params, groupBy: salesPeriod === "This Month" || salesPeriod === "Last Month" ? "day" : "month" }, controller.signal),
    ])
      .then(([summary, trend]) => {
        setDashboard(summary);
        setSalesTrend(trend);
        setLoadError("");
      })
      .catch((error) => {
        if (error.name !== "AbortError") setLoadError(error.message);
      });
    return () => controller.abort();
  }, [salesPeriod]);

  return (
    <div className="dashboard-grid">
      <div className="dashboard-main-column">
        <div className="summary-row">
          <SummaryCard title="Total Receivable" direction="down" tone="green" value={dashboard?.receivables?.toCollect} />
          <SummaryCard title="Total Payable" direction="up" tone="pink" value={dashboard?.receivables?.toPay} />
        </div>
        {loadError && <p role="alert">{loadError}</p>}

        <section className="sales-card">
          <div className="sales-card-heading">
            <div>
              <h1 className="card-label">Total Sale</h1>
              <p className="summary-amount">{formatCurrency(dashboard?.sales?.total)}</p>
            </div>
            <PeriodSelector period={salesPeriod} onChange={setSalesPeriod} />
          </div>
          <div className="chart-container">
            <SalesChart period={salesPeriod} trend={salesTrend} />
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

