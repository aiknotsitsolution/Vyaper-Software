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
