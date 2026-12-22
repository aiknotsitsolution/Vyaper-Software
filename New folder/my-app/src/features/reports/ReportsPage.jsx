import { useEffect, useState } from "react";
import { FileSpreadsheet, Filter, Printer, Search } from "lucide-react";
import { getDashboardSummary, getGstSummary, getReportDetails } from "./reportsApi";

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

function formatReportAmount(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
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
  const [reportView, setReportView] = useState("Vyapar");
  const [expandAllAccounts, setExpandAllAccounts] = useState(true);
  const [search, setSearch] = useState("");
  const [dashboard, setDashboard] = useState(null);
  const [gstSummary, setGstSummary] = useState(null);
  const [reportDetails, setReportDetails] = useState(null);
  const [reportError, setReportError] = useState("");
  const isCashFlow = selectedReport === "Cash flow";
  const isAllTransactions = selectedReport === "All Transactions";
  const isProfitAndLoss = selectedReport === "Profit And Loss";
  const isTrialBalance = selectedReport === "Trial Balance Report";
  const isBalanceSheet = selectedReport === "Balance Sheet";
  const columns = isCashFlow ? cashFlowColumns : generalColumns;

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      getDashboardSummary({ from: dateRange.start, to: dateRange.end }, controller.signal),
      getGstSummary({ from: dateRange.start, to: dateRange.end }, controller.signal),
      getReportDetails({ from: dateRange.start, to: dateRange.end }, controller.signal),
    ])
      .then(([summary, gst, details]) => {
        setDashboard(summary);
        setGstSummary(gst);
        setReportDetails(details);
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
    const rows = [];
    if (isAllTransactions) {
      rows.push(["DATE", "REF NO.", "PARTY NAME", "CATEGORY", "TYPE", "TOTAL", "RECEIVED", "BALANCE"]);
      (reportDetails?.documents || []).forEach((document) => rows.push([
        String(document.date || "").slice(0, 10),
        document.number || "",
        document.partyName || "",
        document.category || "",
        document.direction === "sale" ? "Sale" : "Purchase",
        document.total || 0,
        document.paid || 0,
        document.balance || 0,
      ]));
    } else {
      rows.push(columns);
    }
    const csv = rows.map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")).join("\r\n");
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
        {isProfitAndLoss && (
          <div className="reports-profit-toolbar">
            <span>View :</span>
            {["Vyapar", "Accounting"].map((option) => (
              <label key={option}>
                <input type="radio" name="profit-view" checked={reportView === option} onChange={() => setReportView(option)} />
                {option}
              </label>
            ))}
            <button type="button" onClick={() => setExpandAllAccounts((expanded) => !expanded)}>
              {expandAllAccounts ? "⌄ Collapse all accounts" : "› Expand all accounts"}
            </button>
          </div>
        )}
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
          {isAllTransactions ? (
            <table className="reports-table reports-transactions-table">
              <thead>
                <tr>
                  {["DATE", "REF NO.", "PARTY NAME", "CATEGORY", "TYPE", "TOTAL", "RECEIVED", "BALANCE", "PRINT / SHARE"].map((column) => (
                    <th key={column}><span>{column}</span><Filter size={12} aria-hidden="true" /></th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(reportDetails?.documents || [])
                  .filter((document) => !search || JSON.stringify(document).toLowerCase().includes(search.toLowerCase()))
                  .map((document) => (
                    <tr key={document.id}>
                      <td>{String(document.date || "").slice(0, 10)}</td>
                      <td>{document.number || "—"}</td>
                      <td>{document.partyName || "—"}</td>
                      <td>{document.category || "—"}</td>
                      <td>{document.direction === "sale" ? "Sale" : "Purchase"}</td>
                      <td className="reports-number">{formatReportAmount(document.total)}</td>
                      <td className="reports-number">{formatReportAmount(document.paid)}</td>
                      <td className="reports-number">{formatReportAmount(document.balance)}</td>
                      <td>—</td>
                    </tr>
                  ))}
                {(!reportDetails?.documents || reportDetails.documents.length === 0) && (
                  <tr><td className="reports-empty-row" colSpan="9">No transactions found for this period.</td></tr>
                )}
              </tbody>
            </table>
          ) : isProfitAndLoss && reportDetails ? (
            <div className="reports-account-table reports-profit-loss">
              <div className="reports-profit-heading"><span>Particulars</span><span>Amount</span></div>
              <section>
                <button type="button" className="reports-profit-group" onClick={() => setExpandAllAccounts((expanded) => !expanded)}>
                  <span>{expandAllAccounts ? "⌄" : "›"} Incomes</span>
                </button>
                {expandAllAccounts && (
                  <div className="reports-profit-children">
                    <div><span>⌄ Sale Accounts</span><strong>{formatReportAmount(reportDetails.profitAndLoss.sales)}</strong></div>
                    <div><span>⌄ Other Incomes (Direct)</span><strong>{formatReportAmount(0)}</strong></div>
                    <div><span>⌄ Other Incomes (Indirect)</span><strong>{formatReportAmount(0)}</strong></div>
                  </div>
                )}
              </section>
              <section>
                <button type="button" className="reports-profit-group" onClick={() => setExpandAllAccounts((expanded) => !expanded)}>
                  <span>{expandAllAccounts ? "⌄" : "›"} Expenses</span>
                </button>
                {expandAllAccounts && (
                  <div className="reports-profit-children">
                    <div><span>⌄ Cost of Goods Sold</span><strong>{formatReportAmount(reportDetails.profitAndLoss.purchases)}</strong></div>
                    <div className="reports-profit-nested"><span>• Purchase Accounts</span><strong>{formatReportAmount(reportDetails.profitAndLoss.purchases)}</strong></div>
                    <div className="reports-profit-nested"><span>• Opening Stock</span><strong>{formatReportAmount(reportDetails.profitAndLoss.openingStock)}</strong></div>
                    <div className="reports-profit-nested"><span>• Closing Stock</span><strong>{formatReportAmount(reportDetails.profitAndLoss.closingStock)}</strong></div>
                    <div><span>⌄ Direct Expenses</span><strong>{formatReportAmount(reportDetails.profitAndLoss.directExpenses)}</strong></div>
                    <div><span>⌄ Indirect Expenses</span><strong>{formatReportAmount(0)}</strong></div>
                  </div>
                )}
              </section>
              <div className="reports-account-row reports-account-total"><span>{reportDetails.profitAndLoss.netProfit >= 0 ? "Net Profit" : "Net Loss"}</span><strong>{formatReportAmount(Math.abs(reportDetails.profitAndLoss.netProfit))}</strong></div>
            </div>
          ) : isTrialBalance && reportDetails ? (
            <div className="reports-account-table reports-trial-balance">
              <div className="reports-account-heading"><span>ACCOUNT</span><div><span>CLOSING BALANCE</span><span>DEBIT</span><span>CREDIT</span></div></div>
              {[
                ["Sundry Debtors", reportDetails.trialBalance.sundryDebtors, "debit"],
                ["Cash Accounts", reportDetails.trialBalance.cashInHand, "debit"],
                ["Bank Accounts", 0, "debit"],
                ["Sundry Creditors", reportDetails.trialBalance.sundryCreditors, "credit"],
                ["Outward Duties & Taxes", reportDetails.trialBalance.taxPayable > 0 ? reportDetails.trialBalance.taxPayable : 0, "credit"],
                ["Sale Accounts", reportDetails.trialBalance.sales, "credit"],
                ["Purchase Accounts", reportDetails.trialBalance.purchases, "debit"],
                ["Direct Expenses", reportDetails.trialBalance.directExpenses, "debit"],
              ].map(([label, amount, side]) => (
                <div className="reports-account-row" key={label}>
                  <span>{label}</span>
                  <div><strong>{formatReportAmount(amount)}</strong><strong>{side === "debit" ? formatReportAmount(amount) : "-"}</strong><strong>{side === "credit" ? formatReportAmount(amount) : "-"}</strong></div>
                </div>
              ))}
              <div className="reports-account-row reports-account-total"><span>Total</span><div><strong>{formatReportAmount(reportDetails.trialBalance.debit ?? 0)}</strong><strong>{formatReportAmount(reportDetails.trialBalance.paymentsOut + reportDetails.trialBalance.purchases + reportDetails.trialBalance.directExpenses)}</strong><strong>{formatReportAmount(reportDetails.trialBalance.paymentsIn + reportDetails.trialBalance.sales)}</strong></div></div>
            </div>
          ) : isBalanceSheet && reportDetails ? (
            <div className="reports-balance-sheet">
              <section>
                <h2>Equities &amp; Liabilities</h2>
                <div className="reports-account-row"><span>Capital Account</span><strong>{formatReportAmount(reportDetails.balanceSheet.capital)}</strong></div>
                <div className="reports-account-row"><span>Reserves &amp; Surplus</span><strong>{formatReportAmount(reportDetails.balanceSheet.reserves)}</strong></div>
                <div className="reports-account-row"><span>Current Liabilities</span><strong>{formatReportAmount(reportDetails.balanceSheet.currentLiabilities)}</strong></div>
                <div className="reports-account-row reports-account-total"><span>Total Equities &amp; Liabilities</span><strong>{formatReportAmount(reportDetails.balanceSheet.totalLiabilities)}</strong></div>
              </section>
              <section>
                <h2>Assets</h2>
                <div className="reports-account-row"><span>Fixed Assets</span><strong>{formatReportAmount(reportDetails.balanceSheet.fixedAssets)}</strong></div>
                <div className="reports-account-row"><span>Current Assets</span><strong>{formatReportAmount(reportDetails.balanceSheet.currentAssets)}</strong></div>
                <div className="reports-account-row"><span>Sundry Debtors</span><strong>{formatReportAmount(reportDetails.balanceSheet.sundryDebtors)}</strong></div>
                <div className="reports-account-row"><span>Cash &amp; Bank Accounts</span><strong>{formatReportAmount(reportDetails.balanceSheet.cashInHand)}</strong></div>
                <div className="reports-account-row reports-account-total"><span>Total Assets</span><strong>{formatReportAmount(reportDetails.balanceSheet.totalAssets)}</strong></div>
              </section>
            </div>
          ) : (
            <table className="reports-table">
              <thead><tr>{columns.map((column) => <th key={column}><span>{column}</span><Filter size={12} aria-hidden="true" /></th>)}</tr></thead>
              <tbody><tr><td colSpan={columns.length}>{reportValue === undefined ? "This report is not available yet." : "Summary loaded from the backend."}</td></tr></tbody>
            </table>
          )}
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
