// End-to-end check against a running stack: npm run dev, then npm run smoke.
const BASE = process.env.API_BASE_URL || "http://127.0.0.1:5000/api/v1";
let passed = 0;
const check = (name, condition, extra = "") => {
  if (!condition) {
    console.error("FAIL:", name, extra);
    process.exit(1);
  }
  passed += 1;
  console.log("ok  ", name);
};

async function call(method, path, { token, business, body } = {}) {
  const response = await fetch(BASE + path, {
    method,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(business ? { "x-business-id": business } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, data: text ? JSON.parse(text) : null };
}

const email = `smoke${Date.now()}@example.com`;
let response = await call("POST", "/auth/otp/send", { body: { email } });
check("send development OTP", response.status === 200 && response.data.developmentOtp, JSON.stringify(response.data));
response = await call("POST", "/auth/otp/verify", {
  body: { email, otp: response.data.developmentOtp },
});
check("verify OTP", response.status === 200 && response.data.accessToken, JSON.stringify(response.data));
const token = response.data.accessToken;

response = await call("GET", "/auth/session", { token });
check("restore session", response.status === 200 && response.data.email === email);
response = await call("GET", "/parties");
check("protect business APIs", response.status === 401);

response = await call("POST", "/businesses", {
  token,
  body: { name: "Smoke Co", phone: "+919876543210", category: "Retail" },
});
check("create business", response.status === 201 && response.data.id, JSON.stringify(response.data));
const business = response.data.id;

response = await call("POST", "/parties", {
  token, business, body: { name: "Acme Ltd", type: "customer", phone: "+919876543211" },
});
check("create party", response.status === 201, JSON.stringify(response.data));
const partyId = response.data.id;
response = await call("GET", "/parties?page=1&limit=200", { token, business });
check("list parties with query parameters", response.status === 200 && response.data.data.length === 1);
response = await call("POST", "/parties", {
  token, business, body: { name: "Supply Co", type: "supplier", phone: "+919876543212" },
});
check("create supplier party", response.status === 201, JSON.stringify(response.data));
const supplierId = response.data.id;

response = await call("POST", "/items", {
  token, business, body: { name: "Widget", price: 100, salePrice: 100, taxRate: 18, stock: 10 },
});
check("create item", response.status === 201, JSON.stringify(response.data));
const itemId = response.data.id;

response = await call("POST", "/sales/sale-invoice", {
  token,
  business,
  body: {
    partyId, partyName: "Acme Ltd",
    items: [{ itemId, name: "Widget", qty: 2, price: 100, taxPct: 18 }],
  },
});
check("create sales invoice", response.status === 201 && response.data.total === 236, JSON.stringify(response.data));
const invoice = response.data;

response = await call("POST", "/purchases/purchase-bill", {
  token,
  business,
  body: {
    partyId: supplierId, partyName: "Supply Co",
    items: [{ itemId, name: "Widget", qty: 2, price: 100, taxPct: 18 }],
  },
});
check("create purchase bill through query-rewritten route", response.status === 201 && response.data.total === 236, JSON.stringify(response.data));
const purchase = response.data;

response = await call("POST", "/finance/payment-in", {
  token,
  business,
  body: {
    partyId, partyName: "Acme Ltd", amount: 236, paymentType: "UPI",
    allocations: [{ slug: "sale-invoice", docId: invoice.id, amount: 236 }],
  },
});
check("record payment and update invoice", response.status === 201, JSON.stringify(response.data));
response = await call("POST", "/finance/payment-out", {
  token,
  business,
  body: {
    partyId: supplierId, partyName: "Supply Co", amount: 236, paymentType: "Bank Transfer",
    allocations: [{ slug: "purchase-bill", docId: purchase.id, amount: 236 }],
  },
});
check("record supplier payment", response.status === 201, JSON.stringify(response.data));

response = await call("GET", "/sales/sale-invoice?limit=200", { token, business });
check("invoice balance updated", response.status === 200 && response.data.data[0]?.balance === 0);
response = await call("GET", "/purchases/purchase-bill?limit=200", { token, business });
check("purchase bill balance updated", response.status === 200 && response.data.data[0]?.balance === 0);
response = await call("GET", "/items?limit=200", { token, business });
check("sale and purchase stock movements", response.status === 200 && response.data.data[0]?.stock === 10);
response = await call("GET", "/parties/" + partyId + "/ledger", { token, business });
check("party ledger", response.status === 200 && response.data.data.length === 1);
response = await call("GET", "/reports/dashboard", { token, business });
check("dashboard totals", response.status === 200 && response.data.sales.total === 236, JSON.stringify(response.data));
response = await call("GET", "/reports/sales-trend?groupBy=month", { token, business });
check("sales trend", response.status === 200 && Array.isArray(response.data));

response = await call("POST", "/auth/logout", { token });
check("logout", response.status === 204 || response.status === 200);
console.log(`\n${passed} checks passed`);
