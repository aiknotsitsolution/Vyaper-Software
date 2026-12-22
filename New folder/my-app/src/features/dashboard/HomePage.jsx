import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Lightbulb,
  Plus,
} from "lucide-react";
import { fetchHomeData } from "@/features/reports/reportsSlice";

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

function localDateValue(date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

function getChartBuckets(period, now = new Date()) {
  const { start, end } = getPeriodRange(period, now);
  const buckets = [];
  const daily = period === "This Week" || period === "This Month" || period === "Last Month";

  if (daily) {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    while (date <= end) {
      buckets.push({ period: localDateValue(date), label: formatDayLabel(date) });
      date.setDate(date.getDate() + 1);
    }
    return buckets;
  }

  const monthCount = period === "This Quarter" ? 3 : period === "Half Year" ? 6 : 12;
  return Array.from({ length: monthCount }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth() + index, 1);
    return {
      period: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
      label: date.toLocaleDateString("en", { month: "short" }),
    };
  });
}

function getChartLabelIndices(length, maximumLabels) {
  const labelCount = Math.min(length, maximumLabels);
  if (labelCount <= 1) return [0];
  return Array.from({ length: labelCount }, (_, index) => (
    Math.round(index * (length - 1) / (labelCount - 1))
  ));
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function formatChartAxisValue(value) {
  if (value >= 10_000_000) return `₹${(value / 10_000_000).toLocaleString("en-IN", { maximumFractionDigits: 1 })}Cr`;
  if (value >= 100_000) return `₹${(value / 100_000).toLocaleString("en-IN", { maximumFractionDigits: 1 })}L`;
  if (value >= 1_000) return `₹${(value / 1_000).toLocaleString("en-IN", { maximumFractionDigits: 1 })}K`;
  return `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 1 })}`;
}

function SalesChart({ period, trend }) {
  const [activePoint, setActivePoint] = useState(null);
  const buckets = getChartBuckets(period);
  const valuesByPeriod = new Map(trend.map((entry) => [entry.period, Number(entry.total) || 0]));
  const values = buckets.map(({ period: bucketPeriod }) => valuesByPeriod.get(bucketPeriod) || 0);
  const rawMaximum = Math.max(0, ...values);
  const roughStep = rawMaximum > 0 ? rawMaximum / 5 : 0.2;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const normalizedStep = roughStep / magnitude;
  const step = (normalizedStep <= 1 ? 1 : normalizedStep <= 2 ? 2 : normalizedStep <= 5 ? 5 : 10) * magnitude;
  const axisMaximum = step * 5;
  const chartTop = 24;
  const chartBottom = 239;
  const xForIndex = (index) => values.length < 2 ? 391 : 30 + (index * 722) / (values.length - 1);
  const yForValue = (value) => chartBottom - (value / axisMaximum) * (chartBottom - chartTop);
  const points = values.map((value, index) => {
    return `${xForIndex(index)},${yForValue(value)}`;
  }).join(" ");
  const areaPoints = `30,${chartBottom} ${points} 752,${chartBottom}`;
  const labelLimit = period === "This Week" ? 7
    : period === "This Month" || period === "Last Month" ? 11
      : buckets.length;
  const labelIndices = getChartLabelIndices(buckets.length, labelLimit);

  return (
    <svg
      className="sales-chart"
      viewBox="0 0 760 280"
      preserveAspectRatio="none"
      role="img"
      aria-label={`Sales chart for ${period}`}
    >
      <defs>
        <linearGradient id="sales-area-gradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3685ff" stopOpacity="0.28" />
          <stop offset="72%" stopColor="#3685ff" stopOpacity="0.07" />
          <stop offset="100%" stopColor="#3685ff" stopOpacity="0" />
        </linearGradient>
        <filter id="sales-line-shadow" x="-10%" y="-20%" width="120%" height="140%">
          <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#3685ff" floodOpacity="0.22" />
        </filter>
      </defs>
      {Array.from({ length: 6 }, (_, index) => {
        const value = axisMaximum * (1 - index / 5);
        const y = chartTop + (index * (chartBottom - chartTop)) / 5;
        return (
          <g key={index}>
            <text x="0" y={y + 4} className="chart-y-label">
              {formatChartAxisValue(value)}
            </text>
            <line x1="30" x2="752" y1={y} y2={y} className="chart-grid-line" />
          </g>
        );
      })}
      <line x1="30" x2="30" y1={chartTop} y2={chartBottom} className="chart-axis-line" />
      <polygon points={areaPoints} className="chart-sales-area" />
      <polyline points={points} className="chart-sales-line" fill="none" />
      {values.map((value, index) => (
        <circle
          key={buckets[index].period}
          cx={xForIndex(index)}
          cy={yForValue(value)}
          r="2.5"
          className="chart-data-point"
          tabIndex="0"
          aria-label={`${buckets[index].label}: ${formatCurrency(value)}`}
          onMouseEnter={() => setActivePoint({ index, value })}
          onMouseLeave={() => setActivePoint(null)}
          onFocus={() => setActivePoint({ index, value })}
          onBlur={() => setActivePoint(null)}
        />
      ))}
      {activePoint && (
        <g className="chart-tooltip" pointerEvents="none">
          <rect
            x={Math.min(692, Math.max(34, xForIndex(activePoint.index) - 54))}
            y={Math.max(6, yForValue(activePoint.value) - 48)}
            width="108"
            height="36"
            rx="7"
          />
          <text
            x={Math.min(746, Math.max(88, xForIndex(activePoint.index)))}
            y={Math.max(28, yForValue(activePoint.value) - 26)}
            textAnchor="middle"
          >
            {formatCurrency(activePoint.value)}
          </text>
        </g>
      )}
      {labelIndices.map((index, labelIndex) => {
        const anchor = labelIndex === 0 ? "start" : labelIndex === labelIndices.length - 1 ? "end" : "middle";
        return (
          <text
            key={buckets[index].period}
            x={xForIndex(index)}
            y="261"
            textAnchor={anchor}
            className="chart-x-label"
          >
            {buckets[index].label}
          </text>
        );
      })}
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
        title={`Sales period: ${period}`}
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
    <section className="summary-card" title={`${title}: ${formatCurrency(value)}`}>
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

function WhatsAppIcon({ size = 22 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
    >
      <path
        fill="#25D366"
        d="M16.02 3.2A12.55 12.55 0 0 0 5.07 22.16L3.2 28.8l6.83-1.79A12.56 12.56 0 1 0 16.02 3.2Z"
      />
      <path
        fill="#fff"
        d="M23.14 19.55c-.37-.18-2.16-1.06-2.5-1.18-.34-.12-.59-.18-.84.18-.25.37-.96 1.18-1.18 1.43-.22.25-.43.28-.8.09-.37-.18-1.57-.58-2.99-1.84-1.1-.98-1.85-2.19-2.07-2.56-.22-.37-.02-.57.16-.75.17-.16.37-.43.56-.65.19-.22.25-.37.37-.62.12-.25.06-.46-.03-.65-.09-.18-.84-2.02-1.15-2.77-.3-.73-.61-.63-.84-.64h-.72c-.25 0-.65.09-.99.46-.34.37-1.31 1.28-1.31 3.12 0 1.84 1.34 3.62 1.53 3.87.19.25 2.64 4.03 6.39 5.65.89.38 1.59.61 2.13.78.89.28 1.71.24 2.35.15.72-.11 2.16-.88 2.46-1.73.31-.84.31-1.56.22-1.71-.09-.16-.34-.25-.71-.43Z"
        transform="scale(.72) translate(6.2 5)"
      />
    </svg>
  );
}

function ConnectionCard({ type }) {
  const isWhatsApp = type === "whatsapp";

  return (
    <section
      className="connection-card"
      title={isWhatsApp ? "Connect your WhatsApp business account" : "Manage and reply to your Google business profile"}
    >
      <div className="connection-heading">
        <span className={`service-icon ${isWhatsApp ? "whatsapp-icon" : "google-icon"}`}>
          {isWhatsApp ? <WhatsAppIcon size={22} /> : "G"}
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
      <button className="connect-button" title={isWhatsApp ? "Connect WhatsApp Business" : "Connect Google business profile"}>
        {isWhatsApp ? "Connect WhatsApp" : "Connect Now"}
      </button>
    </section>
  );
}

export default function HomePage() {
  const dispatch = useDispatch();
  const [salesPeriod, setSalesPeriod] = useState("This Month");
  const { homeDashboard: dashboard, homeSalesTrend: salesTrend, homeError: loadError, homeLoading } =
    useSelector((state) => state.reports);

  useEffect(() => {
    const { start, end } = getPeriodRange(salesPeriod);
    const params = { from: localDateValue(start), to: localDateValue(end) };
    const request = dispatch(fetchHomeData({
      dashboardParams: params,
      trendParams: {
        ...params,
        groupBy: salesPeriod === "This Month" || salesPeriod === "Last Month" ? "day" : "month",
      },
    }));
    return () => request.abort();
  }, [dispatch, salesPeriod]);

  return (
    <div className={`dashboard-grid${homeLoading ? " is-loading" : ""}`}>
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
            <button className="view-all-button" title="Open all available reports">View All</button>
          </div>
          <div className="report-links">
            {reports.map((report) => (
              <button className="report-link" key={report} title={`Open ${report}`}>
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
        <button className="add-widget-button" title="Add a custom widget to this dashboard">
          <span>Add Widget of Your Choice</span>
          <Plus size={25} strokeWidth={1.5} />
        </button>
      </aside>
    </div>
  );
}

