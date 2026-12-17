import express from "express";
import {
  crudRouter, requireAuth, requireBusiness, requireInternal, requireWrite,
} from "@vyapar/shared";
import {
  getInternalParty, getLedger, getSummary, importParties, partyCrudConfig, updateInternalBalance,
} from "../controllers/index.js";

export function partyRoutes() {
  const router = express.Router();
  const internal = express.Router();
  router.use("/internal", internal);

  // ---------- internal ----------
  internal.use(requireInternal);
  internal.get("/summary", getSummary);
  internal.get("/:id", getInternalParty);
  internal.post("/:id/balance", updateInternalBalance);

  // ---------- public ----------
  const guard = [requireAuth, requireBusiness];

  router.get("/:id/ledger", guard, getLedger);

  // Bulk import used by "Import Parties".
  router.post("/import", guard, requireWrite, importParties);

  router.use(crudRouter(partyCrudConfig));

  return router;
}
