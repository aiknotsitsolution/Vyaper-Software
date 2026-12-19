import test from "node:test";
import assert from "node:assert/strict";
import { validateEnv } from "../src/config.js";

test("MongoDB URI validation rejects an incomplete SRV hostname", () => {
  assert.doesNotThrow(() => validateEnv("mongodb://127.0.0.1:27017"));
  assert.doesNotThrow(() => validateEnv("mongodb+srv://cluster.example.mongodb.net/app"));
  assert.throws(
    () => validateEnv("mongodb+srv://1234"),
    /full DNS hostname/,
  );
});
