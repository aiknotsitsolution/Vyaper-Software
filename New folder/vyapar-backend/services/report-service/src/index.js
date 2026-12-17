import express from "express";
import {
  asyncHandler, asString, badRequest, config, internalRequest, requireAuth, requireBusiness, round2, startService,
} from "@vyapar/shared";

const guard = [requireAuth, requireBusiness];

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

function reportRoutes() {
  const router = express.Router();
  router.use(guard);

  // One call for the home dashboard. Each number comes from the service that owns the data.
  router.get("/dashboard", asyncHandler(async (req, res) => {
    const q = rangeQuery(req).toString();
    const noRange = new URLSearchParams({ businessId: req.businessId }).toString();
    const [sales, purchases, finance, parties, inventory] = await Promise.all([
      internalRequest(config.urls.sales, `/sales/internal/summary?${q}`),
      internalRequest(config.urls.purchase, `/purchases/internal/summary?${q}`),
      internalRequest(config.urls.finance, `/finance/internal/summary?${q}`),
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
      // Simplified: sales - purchases - expenses. It is not a COGS based profit & loss statement.
      estimatedProfit: round2(netSales.total - netPurchases.total - finance.expenses),
      openOrders: {
        saleOrders: (sales["sale-order"] || zero).count,
        purchaseOrders: (purchases["purchase-order"] || zero).count,
      },
    });
  }));

  const trend = (url, base, slug) => asyncHandler(async (req, res) => {
    const params = rangeQuery(req);
    params.set("slug", slug);
    params.set("groupBy", req.query.groupBy === "month" ? "month" : "day");
    res.json(await internalRequest(url, `/${base}/internal/trend?${params}`));
  });
  router.get("/sales-trend", trend(config.urls.sales, "sales", "sale-invoice"));
  router.get("/purchase-trend", trend(config.urls.purchase, "purchases", "purchase-bill"));

  // Output tax (sales) vs input tax (purchases) for the period.
  router.get("/gst-summary", asyncHandler(async (req, res) => {
    const q = rangeQuery(req).toString();
    const [sales, purchases] = await Promise.all([
      internalRequest(config.urls.sales, `/sales/internal/summary?${q}`),
      internalRequest(config.urls.purchase, `/purchases/internal/summary?${q}`),
    ]);
    const outputTax = net(sales, "sale-invoice", "credit-note").tax;
    const inputTax = net(purchases, "purchase-bill", "purchase-return-dr-note").tax;
    res.json({ outputTax, inputTax, netPayable: round2(outputTax - inputTax) });
  }));

  router.use((req, _res, next) => next(badRequest(`Unknown report: ${req.path}`)));
  return router;
}

startService({
  name: "report-service",
  port: 5008,
  dbName: process.env.DB_NAME || "vyapar_reports",
  routes: (app) => app.use("/reports", reportRoutes()),
}).catch((error) => { console.error(error); process.exit(1); });
