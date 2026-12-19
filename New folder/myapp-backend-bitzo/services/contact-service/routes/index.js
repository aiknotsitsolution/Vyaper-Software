import express from "express";
import { crudRouter } from "@myapp/shared";
import { requireAuth } from "../middlewares/isAuthenticated.js";
import { requireInternal } from "../middlewares/requireInternal.js";
import { requireWorkspace, requireWrite } from "../middlewares/requireWorkspace.js";
import { contactCrudConfig, getInternalContact, importContacts, partyLedger } from "../controller/contactController.js";

export function contactRoutes() {
  const router = express.Router();
  const internal = express.Router();
  router.use("/internal", internal);

  internal.use(requireInternal);
  internal.get("/:id", getInternalContact);

  router.post("/import", requireAuth, requireWorkspace, requireWrite, importContacts);
  router.get("/:id/ledger", requireAuth, requireWorkspace, partyLedger);
  router.use(crudRouter(contactCrudConfig));
  return router;
}
