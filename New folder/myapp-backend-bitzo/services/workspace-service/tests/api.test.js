import test from "node:test";
import assert from "node:assert/strict";
process.env.NODE_ENV = "test";
const { createApp } = await import("@myapp/shared");
const { serviceConfig } = await import("../config/index.js");
const { workspaceRoutes } = await import("../routes/index.js");
const { workspaceSchema } = await import("../controller/workspaceController.js");
const { businessTermSchema } = await import("../controller/businessTermController.js");
const {
  createGoogleOAuthState, googleProfileSetupSchema, verifyGoogleOAuthState,
} = await import("../controller/workspaceController.js");

test("workspace schema accepts the business profile form payload", () => {
  const logoUrl = "x".repeat(580_000);
  const parsed = workspaceSchema.partial().parse({
    email: "",
    businessType: "Retailer",
    logoUrl,
    signatureUrl: logoUrl,
  });

  test("Google Profile setup and OAuth state validate", () => {
    const setup = googleProfileSetupSchema.parse({
      businessName: "  Test Business ",
      category: "Shopping",
      businessType: ["local"],
      address: { country: "India", city: "Bhopal", pincode: "462001", state: "Madhya Pradesh" },
      status: "in-progress",
    });
    assert.equal(setup.businessName, "Test Business");
    assert.equal(setup.category, "Shopping");
    const state = createGoogleOAuthState("65d000000000000000000001");
    assert.equal(verifyGoogleOAuthState(state, "65d000000000000000000001").businessId, "65d000000000000000000001");
    assert.throws(() => verifyGoogleOAuthState(state, "65d000000000000000000002"), /Google OAuth state has expired/);
  });
  assert.equal(parsed.email, "");
  assert.equal(parsed.businessType, "Retailer");
  assert.equal(parsed.logoUrl.length, 580_000);
  assert.equal(parsed.signatureUrl.length, 580_000);
});

test("business terms require valid content and unique document applicability", () => {
  const term = businessTermSchema.parse({
    title: "  Payment terms  ",
    content: "  Payment is due within 30 days.  ",
    appliesTo: ["proforma-invoice", "sale-invoice"],
  });
  assert.equal(term.title, "Payment terms");
  assert.equal(term.content, "Payment is due within 30 days.");
  assert.throws(() => businessTermSchema.parse({
    title: "Invalid",
    content: "Terms",
    appliesTo: ["proforma-invoice", "proforma-invoice"],
  }));
  assert.throws(() => businessTermSchema.parse({
    title: "Invalid",
    content: "Terms",
    appliesTo: ["unknown-document"],
  }));
});

test("workspace-service: /health, auth guard, internal guard", async () => {
  const app = createApp({ name: serviceConfig.name, routes: (a) => a.use(serviceConfig.mount, workspaceRoutes()) });
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const health = await fetch(`${base}/health`);
    assert.equal(health.status, 200);
    assert.equal((await health.json()).service, "workspace-service");

    const protectedPath = serviceConfig.mount === "/auth" ? "/auth/me" : serviceConfig.mount === "/reports" ? "/reports/dashboard" : serviceConfig.mount;
    assert.equal((await fetch(`${base}${protectedPath}`)).status, 401);
    assert.equal((await fetch(`${base}${serviceConfig.mount}/65d000000000000000000001/terms`)).status, 401);

    const internal = await fetch(`${base}${serviceConfig.mount}/internal/summary`);
    assert.ok([401, 403, 404].includes(internal.status), `internal returned ${internal.status}`);
  } finally {
    server.close();
  }
});
