// End-to-end check against a RUNNING stack (gateway on :5000 by default).
//   node scripts/smoke-test.mjs [http://localhost:5000/api/v1]
const BASE = process.argv[2] || process.env.API_BASE || "http://localhost:5000/api/v1";
let failures = 0;
const ok = (name, condition, extra = "") => {
  console.log(`${condition ? "PASS" : "FAIL"}  ${name}${condition ? "" : `  ${extra}`}`);
  if (!condition) failures += 1;
};

let token;
let businessId;
async function call(method, path, body, { auth = true, business = true, headers = {} } = {}) {
  const response = await fetch(`${BASE}/${path}`, {
    method,
    headers: {
      "content-type": "application/json",
      ...(auth && token ? { authorization: `Bearer ${token}` } : {}),
      ...(business && businessId ? { "x-business-id": businessId } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: response.status, data };
}

const phone = `+9198${String(Date.now()).slice(-8)}`;

// ---- auth
let r = await call("POST", "auth/otp/send", { phone, email: null }, { auth: false });
ok("send OTP", r.status === 200 && /^\d{6}$/.test(r.data?.developmentOtp), JSON.stringify(r));
const otp = r.data.developmentOtp;
r = await call("POST", "auth/otp/send", { phone, email: null }, { auth: false });
ok("OTP resend cooldown -> 429", r.status === 429, JSON.stringify(r));
r = await call("POST", "auth/otp/verify", { phone, email: null, otp: otp === "000000" ? "111111" : "000000" }, { auth: false });
ok("wrong OTP rejected", r.status === 400, JSON.stringify(r));
r = await call("POST", "auth/otp/verify", { phone, email: null, otp }, { auth: false });
ok("verify OTP returns accessToken", r.status === 200 && r.data?.accessToken, JSON.stringify(r));
token = r.data.accessToken;
r = await call("GET", "auth/session");
ok("session valid", r.status === 200 && r.data.user.phone === phone, JSON.stringify(r));
r = await call("GET", "parties", undefined, { auth: false });
ok("no token -> 401", r.status === 401, JSON.stringify(r));
r = await call("GET", "auth/internal/introspect", undefined, { auth: false });
ok("/internal blocked at gateway", r.status === 404, JSON.stringify(r));

// ---- business
r = await call("GET", "businesses");
ok("businesses empty array", r.status === 200 && Array.isArray(r.data) && r.data.length === 0, JSON.stringify(r));
r = await call("POST", "businesses", { name: "", phone: "1", category: "Retail" });
ok("business name validated", r.status === 400, JSON.stringify(r));
r = await call("POST", "businesses", { name: "Test Traders", phone: "9876543210", category: "Retail" });
ok("create business", r.status === 201 && r.data.id && r.data.role === "owner" && r.data.financialYear?.label, JSON.stringify(r));
businessId = r.data.id;
r = await call("GET", "businesses");
ok("list businesses", r.data.length === 1 && r.data[0].id === businessId);
r = await call("GET", "parties", undefined, { business: false });
ok("missing x-business-id -> 400", r.status === 400, JSON.stringify(r));
r = await call("GET", "parties", undefined, { headers: { "x-business-id": "64b000000000000000000000" } });
ok("foreign business -> 403", r.status === 403, JSON.stringify(r));

// ---- parties & items
r = await call("POST", "parties", { name: "Aditya Jain", phone: "9876500000", openingBalance: "500", balanceType: "toCollect", gstin: "" });
ok("create party w/ opening balance", r.status === 201 && r.data.balance === 500 && r.data.amount === "500.00", JSON.stringify(r));
const customer = r.data.id;
r = await call("POST", "parties", { name: "aditya jain" });
ok("duplicate party name -> 409", r.status === 409, JSON.stringify(r));
r = await call("POST", "parties", { name: "Super Supplier", openingBalance: 0 });
const supplier = r.data.id;
r = await call("POST", "parties", { name: "Bad GST", gstin: "123" });
ok("invalid GSTIN -> 400", r.status === 400, JSON.stringify(r));

r = await call("POST", "items", { name: "Pen", type: "Product", salePrice: "10", purchasePrice: "6", tax: "GST@18%", openingQuantity: "100", minStock: "20" });
ok("create item with opening stock", r.status === 201 && r.data.stock === 100 && r.data.taxPct === 18, JSON.stringify(r));
const pen = r.data.id;
r = await call("POST", "items/import", { items: [{ name: "Notebook", salePrice: 40 }, { name: "pen" }, { name: "" }] });
ok("item import (1 created, 2 skipped)", r.status === 201 && r.data.created === 1 && r.data.skipped.length === 2, JSON.stringify(r));

// ---- sales
r = await call("POST", "sales/sale-invoice", { partyId: customer, items: [{ itemId: pen, name: "Pen", qty: 10, price: 10, tax: "GST@18%" }], roundOff: false });
ok("sale invoice totals", r.status === 201 && r.data.total === 118 && r.data.balance === 118 && r.data.status === "unpaid" && !r.data.warning, JSON.stringify(r));
const invoice = r.data.id;
r = await call("GET", `parties/${customer}`);
ok("party balance = 500 + 118", r.data.balance === 618, JSON.stringify(r.data));
r = await call("GET", `items/${pen}`);
ok("stock reduced to 90", r.data.stock === 90, JSON.stringify(r.data));

r = await call("POST", "finance/payment-in", { partyId: customer, amount: 50, paymentType: "Cash", allocations: [{ slug: "sale-invoice", docId: invoice, amount: 50 }] });
ok("payment-in recorded", r.status === 201 && !r.data.warning && r.data.number === "1", JSON.stringify(r));
const paymentId = r.data.id;
r = await call("GET", `sales/sale-invoice/${invoice}`);
ok("invoice partial after payment", r.data.paid === 50 && r.data.balance === 68 && r.data.status === "partial", JSON.stringify(r.data));
r = await call("GET", `parties/${customer}`);
ok("party balance = 568", r.data.balance === 568, JSON.stringify(r.data));
r = await call("POST", "finance/payment-in", { partyId: customer, amount: 500, allocations: [{ slug: "sale-invoice", docId: invoice, amount: 500 }] });
ok("over-allocation rejected", r.status === 400, JSON.stringify(r));
r = await call("DELETE", `sales/sale-invoice/${invoice}`);
ok("cannot delete invoice with payments", r.status === 400, JSON.stringify(r));

r = await call("PUT", `sales/sale-invoice/${invoice}`, { partyId: customer, items: [{ itemId: pen, name: "Pen", qty: 5, price: 10, tax: "GST@18%" }], roundOff: false });
ok("edit invoice recalculates", r.status === 200 && r.data.total === 59 && r.data.balance === 9, JSON.stringify(r));
r = await call("GET", `parties/${customer}`);
ok("party balance after edit = 500 + 59 - 50", r.data.balance === 509, JSON.stringify(r.data));
r = await call("GET", `items/${pen}`);
ok("stock after edit = 95", r.data.stock === 95, JSON.stringify(r.data));

r = await call("POST", "sales/estimate-quotation", { partyId: customer, items: [{ name: "Pen", itemId: pen, qty: 2, price: 10 }] });
ok("estimate has no ledger effect", r.status === 201 && r.data.total === 20, JSON.stringify(r));
const estimate = r.data.id;
r = await call("POST", `sales/estimate-quotation/${estimate}/convert`, { toType: "sale-invoice" });
ok("estimate -> invoice", r.status === 201 && r.data.slug === "sale-invoice" && r.data.refDoc?.slug === "estimate-quotation", JSON.stringify(r));
r = await call("GET", `items/${pen}`);
ok("stock after converted invoice = 93", r.data.stock === 93, JSON.stringify(r.data));
r = await call("GET", "sales/sale-invoice");
ok("invoice list + totals", r.data.data.length === 2 && r.data.totals.total === 79, JSON.stringify(r.data.totals));

// ---- purchases
r = await call("POST", "purchases/purchase-bill", { partyId: supplier, items: [{ itemId: pen, name: "Pen", qty: 20, price: 6 }], roundOff: false });
ok("purchase bill", r.status === 201 && r.data.total === 120 && !r.data.warning, JSON.stringify(r));
r = await call("GET", `parties/${supplier}`);
ok("supplier balance = -120 (to pay)", r.data.balance === -120 && r.data.balanceStatus === "toPay", JSON.stringify(r.data));
r = await call("GET", `items/${pen}`);
ok("stock after purchase = 113", r.data.stock === 113, JSON.stringify(r.data));
r = await call("POST", "finance/payment-out", { partyId: supplier, amount: 120 });
ok("payment-out", r.status === 201, JSON.stringify(r));
r = await call("GET", `parties/${supplier}`);
ok("supplier settled", r.data.balance === 0, JSON.stringify(r.data));
r = await call("DELETE", `parties/${customer}`);
ok("party with transactions cannot be deleted", r.status === 400, JSON.stringify(r));

// ---- banking, expenses, cash
r = await call("POST", "finance/bank-accounts", { name: "HDFC", openingBalance: "1000", bankName: "HDFC" });
ok("create bank account", r.status === 201, JSON.stringify(r));
const bank = r.data.id;
r = await call("POST", "finance/payment-in", { partyId: customer, amount: 200, paymentType: "Bank Transfer", bankAccountId: bank });
r = await call("POST", `finance/bank-accounts/${bank}/adjust`, { type: "withdrawal", amount: 100 });
ok("bank adjust", r.status === 201 && r.data.currentBalance === 1100, JSON.stringify(r));
r = await call("POST", "finance/bank-accounts/transfer", { from: bank, to: "cash", amount: 300 });
ok("bank -> cash transfer", r.status === 201, JSON.stringify(r));
r = await call("GET", "finance/cash");
ok("cash = +300 transfer +50 payment-in -120 payment-out", r.status === 200 && r.data.balance === 230, JSON.stringify(r.data?.balance));
r = await call("POST", "finance/expenses", { category: "Rent", paymentType: "Cash", gstEnabled: false, items: [{ item: "Shop rent", qty: 1, price: 1000, tax: "" }, { item: "", qty: "", price: "" }] });
ok("expense (blank row ignored)", r.status === 201 && r.data.total === 1000 && r.data.items.length === 1, JSON.stringify(r));
r = await call("GET", "finance/cash");
ok("cash after 1000 expense = -770", r.data.balance === -770, JSON.stringify(r.data?.balance));
r = await call("GET", "finance/bank-accounts");
ok("bank balance listed = 800", r.data.data[0].currentBalance === 800, JSON.stringify(r.data.data[0]));
r = await call("POST", "finance/cheques", { kind: "received", chequeNumber: "000123", amount: 500, partyName: "Aditya Jain" });
ok("cheque", r.status === 201 && r.data.status === "pending", JSON.stringify(r));
r = await call("POST", "finance/loans", { accountName: "Business loan", loanAmount: 50000 });
ok("loan", r.status === 201 && r.data.currentBalance === 50000, JSON.stringify(r));

// ---- reports
r = await call("GET", "reports/dashboard");
ok("dashboard", r.status === 200 && r.data.sales.total === 79 && r.data.purchases.total === 120 && r.data.expenses.total === 1000, JSON.stringify(r.data));
r = await call("GET", "reports/gst-summary");
ok("gst summary", r.status === 200 && typeof r.data.netPayable === "number", JSON.stringify(r));
r = await call("GET", "reports/sales-trend?groupBy=month");
ok("sales trend", r.status === 200 && Array.isArray(r.data) && r.data.length === 1, JSON.stringify(r));

// ---- reversals
r = await call("DELETE", `finance/payment-in/${paymentId}`);
ok("delete payment reverses allocation", r.status === 204, JSON.stringify(r));
r = await call("GET", `sales/sale-invoice/${invoice}`);
ok("invoice unpaid again", r.data.paid === 0 && r.data.status === "unpaid", JSON.stringify(r.data));
r = await call("DELETE", `sales/sale-invoice/${invoice}`);
ok("delete invoice", r.status === 204, JSON.stringify(r));
r = await call("GET", `items/${pen}`);
ok("stock restored after delete (113 + 5 = 118)", r.data.stock === 118, JSON.stringify(r.data));
r = await call("GET", `parties/${customer}/ledger`);
ok("party ledger recorded", r.status === 200 && r.data.pagination.total >= 4, JSON.stringify(r.data?.pagination));

// ---- logout / revocation
r = await call("POST", "auth/logout");
ok("logout", r.status === 204, JSON.stringify(r));
r = await call("GET", "parties");
ok("token revoked after logout -> 401", r.status === 401, JSON.stringify(r));

console.log(failures ? `\n${failures} check(s) FAILED` : "\nAll checks passed");
process.exit(failures ? 1 : 0);
