import express from "express";
import { requireAuth, requireInternal } from "@vyapar/shared";
import {
  createBusiness, deleteBusiness, getBusiness, internalMembership, listBusinesses, updateBusiness,
} from "../controllers/index.js";

export function businessRoutes() {
  const router = express.Router();

  // Used by every other service to authorise a user for a business.
  router.get("/internal/membership", requireInternal, internalMembership);

  router.use(requireAuth);

  // The frontend expects a plain array here.
  router.get("/", listBusinesses);
  router.post("/", createBusiness);
  router.get("/:id", getBusiness);
  router.put("/:id", updateBusiness);
  router.patch("/:id", updateBusiness);

  // Archive instead of hard delete: the other services keep their data for audit.
  router.delete("/:id", deleteBusiness);

  return router;
}
