import test from "node:test";
import assert from "node:assert/strict";
process.env.NODE_ENV = "test";
const { createApp } = await import("@myapp/shared");
const { serviceConfig } = await import("../config/index.js");
const { authRoutes } = await import("../routes/index.js");

test("auth-service: /health, auth guard, internal guard", async () => {
  const app = createApp({ name: serviceConfig.name, routes: (a) => a.use(serviceConfig.mount, authRoutes()) });
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const health = await fetch(`${base}/health`);
    assert.equal(health.status, 200);
    assert.equal((await health.json()).service, "auth-service");

    const protectedPath = serviceConfig.mount === "/auth" ? "/auth/me" : serviceConfig.mount === "/reports" ? "/reports/dashboard" : serviceConfig.mount;
    assert.equal((await fetch(`${base}${protectedPath}`)).status, 401);

    const invalidOtp = await fetch(`${base}/auth/otp/send`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(invalidOtp.status, 400);

    const internal = await fetch(`${base}${serviceConfig.mount}/internal/summary`);
    assert.ok([401, 403, 404].includes(internal.status), `internal returned ${internal.status}`);
  } finally {
    server.close();
  }
});
