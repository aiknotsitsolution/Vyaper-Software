import test from "node:test";
import assert from "node:assert/strict";
process.env.NODE_ENV = "test";
const { createApp } = await import("@myapp/shared");
const { serviceConfig } = await import("../config/index.js");
const { paymentRoutes } = await import("../routes/index.js");
const { getFinancialBalanceEffect } = await import("../controller/financeController.js");

test("payment-service: /health, auth guard, internal guard", async () => {
  const app = createApp({ name: serviceConfig.name, routes: (a) => a.use(serviceConfig.mount, paymentRoutes()) });
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const health = await fetch(`${base}/health`);
    assert.equal(health.status, 200);
    assert.equal((await health.json()).service, "payment-service");

    const protectedPath = serviceConfig.mount === "/auth" ? "/auth/me" : serviceConfig.mount === "/reports" ? "/reports/dashboard" : serviceConfig.mount;
    assert.equal((await fetch(`${base}${protectedPath}`)).status, 401);

    const internal = await fetch(`${base}${serviceConfig.mount}/internal/summary`);
    assert.ok([401, 403, 404].includes(internal.status), `internal returned ${internal.status}`);
  } finally {
    server.close();
  }
});

test("financial balance effects use cash or the selected bank account", () => {
  assert.deepEqual(
    getFinancialBalanceEffect("payment-in", { amount: 125, paymentType: "Cash" }),
    { type: "cash", delta: 125 },
  );
  assert.deepEqual(
    getFinancialBalanceEffect("payment-out", {
      amount: 80, paymentType: "Bank Transfer", bankAccountId: "65d000000000000000000001",
    }),
    { type: "bank", accountId: "65d000000000000000000001", delta: -80 },
  );
  assert.deepEqual(
    getFinancialBalanceEffect("expenses", { amount: 45, paymentType: "UPI", bankAccountId: "65d000000000000000000002" }),
    { type: "bank", accountId: "65d000000000000000000002", delta: -45 },
  );
  assert.equal(getFinancialBalanceEffect("payment-in", { amount: 10, paymentType: "UPI" }), null);
  assert.equal(getFinancialBalanceEffect("payment-out", { amount: 0, paymentType: "Cash" }), null);
});
