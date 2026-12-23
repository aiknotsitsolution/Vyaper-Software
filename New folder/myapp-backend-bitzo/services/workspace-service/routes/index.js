import express from "express";
import { requireAuth } from "../middlewares/isAuthenticated.js";
import { requireInternal } from "../middlewares/requireInternal.js";
import {
  createBusinessTerm, deleteBusinessTerm, listBusinessTerms, updateBusinessTerm,
} from "../controller/businessTermController.js";
import {
  addMember, completeGoogleOAuth, create, getGoogleProfileSetup, getOne, internalMembership, listMembers,
  listMine, removeMember, saveGoogleProfileSetup, setDefault, startGoogleOAuth, update,
} from "../controller/workspaceController.js";

export function workspaceRoutes() {
  const router = express.Router();
  const internal = express.Router();
  router.use("/internal", internal);

  internal.use(requireInternal);
  internal.get("/membership", internalMembership);

  router.use(requireAuth);
  router.get("/", listMine);
  router.post("/", create);
  router.post("/:id/default", setDefault);
  router.get("/:id/google-profile", getGoogleProfileSetup);
  router.patch("/:id/google-profile", saveGoogleProfileSetup);
  router.post("/:id/google-profile/oauth/start", startGoogleOAuth);
  router.post("/:id/google-profile/oauth/callback", completeGoogleOAuth);
  router.get("/:id/terms", listBusinessTerms);
  router.post("/:id/terms", createBusinessTerm);
  router.put("/:id/terms/:termId", updateBusinessTerm);
  router.delete("/:id/terms/:termId", deleteBusinessTerm);
  router.get("/:id", getOne);
  router.patch("/:id", update);
  router.get("/:id/members", listMembers);
  router.post("/:id/members", addMember);
  router.delete("/:id/members/:userId", removeMember);
  return router;
}
