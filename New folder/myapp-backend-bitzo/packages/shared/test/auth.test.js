import test from "node:test";
import assert from "node:assert/strict";
import { requireAuth } from "../src/auth.js";

test("invalid bearer tokens return a safe sign-in message", () => {
  let receivedError;
  requireAuth(
    { headers: { authorization: "Bearer invalid-token" } },
    {},
    (error) => { receivedError = error; },
  );

  assert.equal(receivedError.status, 401);
  assert.equal(receivedError.message, "Your session is no longer valid. Please sign in again.");
});
