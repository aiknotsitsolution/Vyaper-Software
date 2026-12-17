import {
  asyncHandler, asString, config, internalRequest, round2,
} from "@vyapar/shared";

function rangeQuery(req) {
  const params = new URLSearchParams({ businessId: req.businessId });
  for (const key of ["from", "to"]) if (req.query[key]) params.set(key, asString(req.query[key], key));
  return params;
}

const zero = { count: 0, total: 0, paid: 0, balance: 0, tax: 0 };
const net = (summary, main, returns) => ({
  count: (summary[main] || zero).count,
  total: round2((summary[main] || zero).total - (summary[returns] || zero).total),
  received: round2((summary[main] || zero).paid - (summary[returns] || zero).paid),
  pending: round2((summary[main] || zero).balance - (summary[returns] || zero).balance),
  tax: round2((summary[main] || zero).tax - (summary[returns] || zero).tax),
});

export function reportController() {
  const dashboard = asyncHandler(async (req, res) => {
    const query = rangeQuery(req).toString();
    const noRange = new URLSearchParams({ businessId: req.businessId }).toString();
    const [sales, purchases, finance, parties, inventory] = await Promise.all([
      internalRequest(config.urls.sales, `/sales/internal/summary?${query}`),
      internalRequest(config.urls.purchase, `/purchases/internal/summary?${query}`),
      internalRequest(config.urls.finance, `/finance/internal/summary?${query}`),
      internalRequest(config.urls.party, `/parties/internal/summary?${noRange}`),
      internalRequest(config.urls.inventory, `/items/internal/summary?${noRange}`),
    ]);
    const netSales = net(sales, "sale-invoice", "credit-note");
    const netPurchases = net(purchases, "purchase-bill", "purchase-return-dr-note");
    res.json({
      period: { from: req.query.from || null, to: req.query.to || null },
      sales: netSales,
      purchases: netPurchases,
      expenses: { total: finance.expenses, count: finance.expenseCount },
      payments: { received: finance.paymentIn, paid: finance.paymentOut },
      receivables: { toCollect: parties.toCollect, toPay: parties.toPay },
      cash: { inHand: finance.cashInHand, inBanks: finance.bankBalance, loanBalance: finance.loanBalance },
      stock: inventory,
      estimatedProfit: round2(netSales.total - netPurchases.total - finance.expenses),
      openOrders: {
        saleOrders: (sales["sale-order"] || zero).count,
        purchaseOrders: (purchases["purchase-order"] || zero).count,
      },
    });
  });

  const trend = (url, base, slug) => asyncHandler(async (req, res) => {
    const params = rangeQuery(req);
    params.set("slug", slug);
    params.set("groupBy", req.query.groupBy === "month" ? "month" : "day");
    res.json(await internalRequest(url, `/${base}/internal/trend?${params}`));
  });

  const gstSummary = asyncHandler(async (req, res) => {
    const query = rangeQuery(req).toString();
    const [sales, purchases] = await Promise.all([
      internalRequest(config.urls.sales, `/sales/internal/summary?${query}`),
      internalRequest(config.urls.purchase, `/purchases/internal/summary?${query}`),
    ]);
    const outputTax = net(sales, "sale-invoice", "credit-note").tax;
    const inputTax = net(purchases, "purchase-bill", "purchase-return-dr-note").tax;
    res.json({ outputTax, inputTax, netPayable: round2(outputTax - inputTax) });
  });

  return {
    dashboard,
    salesTrend: trend(config.urls.sales, "sales", "sale-invoice"),
    purchaseTrend: trend(config.urls.purchase, "purchases", "purchase-bill"),
    gstSummary,
  };
}
