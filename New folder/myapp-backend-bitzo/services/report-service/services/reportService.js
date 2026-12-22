import { config, internalRequest, round2 } from "@myapp/shared";

function queryString(workspaceId, query = {}) {
  const params = new URLSearchParams({ workspaceId });
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  return `?${params}`;
}

function sum(rows, direction, key) {
  return round2(rows.filter((row) => row.direction === direction).reduce((total, row) => total + row[key], 0));
}

// report-service owns no data: it aggregates other services over their /internal endpoints.
export async function buildDashboard(workspaceId, query = {}) {
  const q = queryString(workspaceId, query);
  const [documents, finance, stock] = await Promise.all([
    internalRequest(config.urls.order, `/orders/internal/documents/summary${q}`),
    internalRequest(config.urls.payment, `/payments/internal/finance/summary${q}`),
    internalRequest(config.urls.catalog, `/items/internal/summary${q}`),
  ]);
  const sales = sum(documents, "sale", "total");
  const salesPaid = sum(documents, "sale", "paid");
  const purchases = sum(documents, "purchase", "total");
  const purchasesPaid = sum(documents, "purchase", "paid");
  const expenses = round2(finance.expenses?.total || 0);
  return {
    sales: { total: sales, received: salesPaid },
    purchases: { total: purchases, paid: purchasesPaid },
    receivables: {
      toCollect: round2(Math.max(0, sales - salesPaid)),
      toPay: round2(Math.max(0, purchases - purchasesPaid)),
    },
    expenses: { total: expenses },
    payments: {
      received: round2(finance["payment-in"]?.total || 0),
      paid: round2(finance["payment-out"]?.total || 0),
    },
    cash: { inHand: round2((finance.cash?.balance || 0) + (finance["bank-accounts"]?.balance || 0)) },
    estimatedProfit: round2(sales - purchases - expenses),
    stock: { stockValue: round2(stock.stockValue || 0), lowStockCount: stock.lowStockCount || 0 },
    openOrders: {
      saleOrders: documents.filter((row) => row.direction === "sale").reduce((n, row) => n + row.count, 0),
    },
  };
}

export async function getDocumentTrend(workspaceId, direction, query = {}) {
  const rows = await internalRequest(
    config.urls.order,
    `/orders/internal/documents/summary${queryString(workspaceId, { ...query, groupBy: query.groupBy || "month" })}`,
  );
  return rows
    .filter((row) => row.direction === direction)
    .map(({ period, total, count }) => ({ period, total, count }));
}

export async function getGstSummary(workspaceId, query = {}) {
  const rows = await internalRequest(config.urls.order, `/orders/internal/documents/summary${queryString(workspaceId, query)}`);
  const salesTax = sum(rows, "sale", "tax");
  const purchaseTax = sum(rows, "purchase", "tax");
  return {
    salesTax, purchaseTax, netPayable: round2(salesTax - purchaseTax),
  };
}

export async function getReportDetails(workspaceId, query = {}) {
  const q = queryString(workspaceId, query);
  const [documents, finance, stock] = await Promise.all([
    internalRequest(config.urls.order, `/orders/internal/documents/list${q}`),
    internalRequest(config.urls.payment, `/payments/internal/finance/summary${q}`),
    internalRequest(config.urls.catalog, `/items/internal/summary${q}`),
  ]);
  const sales = round2(documents.filter((document) => document.direction === "sale").reduce((sum, document) => sum + Number(document.total || 0), 0));
  const purchases = round2(documents.filter((document) => document.direction === "purchase").reduce((sum, document) => sum + Number(document.total || 0), 0));
  const expenses = round2(finance.expenses?.total || 0);
  const paymentsIn = round2(finance["payment-in"]?.total || 0);
  const paymentsOut = round2(finance["payment-out"]?.total || 0);
  const cashInHand = round2((finance.cash?.balance || 0) + (finance["bank-accounts"]?.balance || 0));
  const sundryDebtors = round2(documents.filter((document) => document.direction === "sale").reduce((sum, document) => sum + Math.max(0, Number(document.balance || 0)), 0));
  const sundryCreditors = round2(documents.filter((document) => document.direction === "purchase").reduce((sum, document) => sum + Math.max(0, Number(document.balance || 0)), 0));
  const profit = round2(sales - purchases - expenses);

  return {
    documents,
    profitAndLoss: {
      sales,
      creditNotes: 0,
      purchases,
      debitNotes: 0,
      openingStock: 0,
      closingStock: round2(stock.stockValue || 0),
      directExpenses: expenses,
      otherExpenses: 0,
      grossProfit: round2(sales - purchases),
      netProfit: profit,
    },
    trialBalance: {
      cashInHand,
      sundryDebtors,
      sundryCreditors,
      sales,
      purchases,
      directExpenses: expenses,
      paymentsIn,
      paymentsOut,
      taxPayable: round2(documents.reduce((sum, document) => sum + Number(document.taxTotal || 0), 0) * (sales >= purchases ? 1 : -1)),
    },
    balanceSheet: {
      currentAssets: round2(cashInHand + sundryDebtors),
      fixedAssets: 0,
      sundryDebtors,
      cashInHand,
      capital: profit,
      reserves: 0,
      retainedEarnings: profit,
      currentLiabilities: sundryCreditors,
      sundryCreditors,
      totalAssets: round2(cashInHand + sundryDebtors),
      totalLiabilities: round2(sundryCreditors + profit),
    },
  };
}
