import { useEffect, useState } from "react";
import { FileSpreadsheet, Filter, Printer, Search } from "lucide-react";
import { getDashboardSummary, getGstSummary } from "./reportsApi";

const reportGroups = [
  {
    title: "Transaction report",
    reports: [
      "Sale",
      "Purchase",
      "Day book",
      "All Transactions",
      "Profit And Loss",
      "Bill Wise Profit",
      "Cash flow",
      "Trial Balance Report",
      "Balance Sheet",
    ],
  },
  {
    title: "Party report",
    reports: [
      "Party Statement",
      "Party wise Profit & Loss",
      "All parties",
      "Party Report By Item",
      "Sale Purchase By Party",
      "Sale Purchase By Party Group",
    ],
  },
  {
    title: "GST reports",
    reports: ["GSTR 1", "GSTR 2", "GSTR 3 B", "GSTR 9", "Sale Summary By HSN", "SAC Report"],
  },
  {
    title: "Item/ Stock report",
    reports: [
      "Stock summary",
      "Item Batch Report",
      "Item Report By Party",
      "Item Wise Profit & Loss",
      "Item Category Wise Profit And Loss",
      "Low Stock Summary",
      "Stock Detail",
      "Item Detail",
      "Sale/ Purchase Report By Item Category",
      "Stock Summary Report By Item Category",
      "Item Wise Discount",
    ],
  },
  {
    title: "Business Status",
    reports: [
      "Bank Statement",
      "Taxes",
      "GST Report",
      "GST Rate Report",
      "Form No. 27EQ",
      "TCS Receivable",
      "TDS Payable",
      "TDS Receivable",
    ],
  },
  {
    title: "Expense report",
    reports: ["Expense", "Expense Category Report", "Expense Item Report"],
  },
  {
    title: "Sale Order report",
    reports: ["Sale Orders", "Sale Order Item"],
  },
  {
    title: "Loan Accounts",
    reports: ["Loan Statement"],
  },
];

const periods = [
  "Today",
  "This Month",
  "Last Month",
  "This Quarter",
  "This Year",
  "This Financial Year",
  "Custom",
];
const cashFlowColumns = [
  "DATE",
  "REF NO.",
  "NAME",
  "CATEGORY",
  "TYPE",
  "CASH IN",
  "CASH OUT",
  "RUNNING BALANCE",
  "PRINT / SHARE",
];
const generalColumns = ["DATE", "REF NO.", "NAME", "CATEGORY", "TYPE", "AMOUNT", "PRINT / SHARE"];

function localDateValue(date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

function getPeriodRange(period, now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();
  if (period === "Today") {
    const today = new Date(year, month, now.getDate());
    return { start: today, end: today };
  }
  if (period === "Last Month") {
    return { start: new Date(year, month - 1, 1), end: new Date(year, month, 0) };
  }
  if (period === "This Quarter") {
    const quarterStart = Math.floor(month / 3) * 3;
    return {
      start: new Date(year, quarterStart, 1),
      end: new Date(year, quarterStart + 3, 0),
    };
  }
  if (period === "This Year") {
    return { start: new Date(year, 0, 1), end: new Date(year, 11, 31) };
  }
  if (period === "This Financial Year") {
    const financialYear = month >= 3 ? year : year - 1;
    return {
      start: new Date(financialYear, 3, 1),
      end: new Date(financialYear + 1, 2, 31),
    };
  }
  return { start: new Date(year, month, 1), end: new Date(year, month + 1, 0) };
}

export default function ReportsPage() {
  const [selectedReport, setSelectedReport] = useState("Cash flow");
  const [period, setPeriod] = useState("This Month");
  const [dateRange, setDateRange] = useState(() => {
    const range = getPeriodRange("This Month");
    return { start: localDateValue(range.start), end: localDateValue(range.end) };
  });
  const [firm, setFirm] = useState("ALL FIRMS");
  const [showZero, setShowZero] = useState(false);
  const [search, setSearch] = useState("");
  const [dashboard, setDashboard] = useState(null);
  const [gstSummary, setGstSummary] = useState(null);
  const [reportError, setReportError] = useState("");
  const isCashFlow = selectedReport === "Cash flow";
  const columns = isCashFlow ? cashFlowColumns : generalColumns;

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      getDashboardSummary({ from: dateRange.start, to: dateRange.end }, controller.signal),
      getGstSummary({ from: dateRange.start, to: dateRange.end }, controller.signal),
    ])
      .then(([summary, gst]) => {
        setDashboard(summary);
        setGstSummary(gst);
        setReportError("");
      })
      .catch((error) => {
        if (error.name !== "AbortError") setReportError(error.message);
      });
    return () => controller.abort();
  }, [dateRange.end, dateRange.start]);

  const gstReport = ["GSTR 1", "GSTR 2", "GSTR 3 B", "GSTR 9", "GST Report"].includes(selectedReport);
  const reportValue = (() => {
    if (gstReport) return gstSummary?.netPayable;
    if (!dashboard) return undefined;
    if (selectedReport === "Cash flow") return dashboard.cash.inHand;
    if (selectedReport === "Sale" || selectedReport === "Sale Report") return dashboard.sales.total;
    if (selectedReport === "Purchase") return dashboard.purchases.total;
    if (selectedReport === "Profit And Loss") return dashboard.estimatedProfit;
    if (selectedReport === "Party Statement" || selectedReport === "All parties") {
      return dashboard.receivables.toCollect + dashboard.receivables.toPay;
    }
    if (selectedReport === "Stock summary") return dashboard.stock.stockValue;
    if (selectedReport === "Low Stock Summary") return dashboard.stock.lowStockCount;
    if (selectedReport === "Expense") return dashboard.expenses.total;
    if (selectedReport === "Sale Orders") return dashboard.openOrders.saleOrders;
    return undefined;
  })();

  const updatePeriod = (value) => {
    setPeriod(value);
    if (value !== "Custom") {
      const range = getPeriodRange(value);
      setDateRange({ start: localDateValue(range.start), end: localDateValue(range.end) });
    }
  };

  const exportReport = () => {
    const csv = `${columns.join(",")}\r\n`;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${selectedReport.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-report.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="reports-page">
      <aside className="reports-navigation" aria-label="Reports">
        <label className="reports-mobile-picker">
          <span className="visually-hidden">Select report</span>
          <select value={selectedReport} onChange={(event) => setSelectedReport(event.target.value)}>
            {reportGroups.map((group) => (
              <optgroup label={group.title} key={group.title}>
                {group.reports.map((report) => <option key={report}>{report}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <nav>
          {reportGroups.map((group) => (
            <section className="reports-navigation-group" key={group.title}>
              <h2>{group.title}</h2>
              {group.reports.map((report) => (
                <button
                  type="button"
                  className="reports-navigation-item"
                  key={report}
                  aria-current={selectedReport === report ? "page" : undefined}
                  onClick={() => setSelectedReport(report)}
                >
                  {report}
                  {report === "Trial Balance Report" && <span className="reports-new-indicator" aria-label="New" />}
                </button>
              ))}
            </section>
          ))}
        </nav>
      </aside>

      <section className="reports-workspace" aria-label={`${selectedReport} report`}>
        {!isCashFlow && <h1 className="reports-selected-title">{selectedReport}</h1>}
        {reportError && <p role="alert">{reportError}</p>}
        {reportValue !== undefined && (
          <p className="reports-selected-title">
            {gstReport ? "Net GST payable" : selectedReport}:
            {" "}{typeof reportValue === "number" && (selectedReport === "Low Stock Summary" || selectedReport === "Sale Orders")
              ? reportValue
              : new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(reportValue)}
          </p>
        )}
        <div className="reports-toolbar">
          <label className="reports-period">
            <span className="visually-hidden">Report date range</span>
            <select value={period} onChange={(event) => updatePeriod(event.target.value)}>
              {periods.map((option) => <option key={option}>{option}</option>)}
            </select>
          </label>
          <div className="reports-date-range">
            <span>Between</span>
            <input
              aria-label="Report start date"
              type="date"
              value={dateRange.start}
              onChange={(event) => {
                updatePeriod("Custom");
                setDateRange((range) => ({ ...range, start: event.target.value }));
              }}
            />
            <span>To</span>
            <input
              aria-label="Report end date"
              type="date"
              value={dateRange.end}
              onChange={(event) => {
                updatePeriod("Custom");
                setDateRange((range) => ({ ...range, end: event.target.value }));
              }}
            />
          </div>
          <label className="reports-firm">
            <span className="visually-hidden">Filter by firm</span>
            <select value={firm} onChange={(event) => setFirm(event.target.value)}>
              <option>ALL FIRMS</option>
              <option>Aditya Software</option>
            </select>
          </label>
          <div className="reports-export-actions">
            <button type="button" onClick={exportReport}>
              <FileSpreadsheet size={19} />
              <span>Excel Report</span>
            </button>
            <button type="button" onClick={() => window.print()}>
              <Printer size={19} />
              <span>Print</span>
            </button>
          </div>
        </div>

        {isCashFlow && (
          <div className="reports-cash-options">
            <span>Opening Cash-in Hand: {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(0)}</span>
            <label>
              <input type="checkbox" checked={showZero} onChange={(event) => setShowZero(event.target.checked)} />
              Show zero amount transaction
            </label>
          </div>
        )}

        <label className="reports-search">
          <Search size={16} aria-hidden="true" />
          <input
            aria-label={`Search ${selectedReport} report`}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>

        <div className="reports-table-scroll">
          <table className="reports-table">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column}>
                    <span>{column}</span>
                    <Filter size={12} aria-hidden="true" />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={columns.length}>
                  {reportValue === undefined
                    ? "This report is not available from the backend yet."
                    : "Summary loaded from the backend. Detailed transaction rows are not available in this report API."}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {isCashFlow && (
          <footer className="reports-cash-totals">
            <span>Total Cash-in: {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(dashboard?.payments?.received || 0)}</span>
            <span>Total Cash-out: {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(dashboard?.payments?.paid || 0)}</span>
            <span>Closing Cash-in Hand: {new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(dashboard?.cash?.inHand || 0)}</span>
          </footer>
        )}
      </section>
    </section>
  );
}
