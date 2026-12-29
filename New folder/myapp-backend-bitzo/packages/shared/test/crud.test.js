import test from "node:test";
import assert from "node:assert/strict";
import { paging } from "../src/crud.js";

test("paging supports returning every record with limit=all", () => {
  assert.deepEqual(paging({ limit: "all", page: "99" }), {
    page: 1,
    limit: null,
    skip: 0,
    all: true,
  });
});
