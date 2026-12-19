import mongoose from "mongoose";
import { forbidden, notFound } from "@myapp/shared";
import { Membership } from "../models/index.js";

// Returns the caller's membership of a workspace or throws 404/403.
export async function requireMembership(workspaceId, userId) {
  if (!mongoose.isValidObjectId(workspaceId)) throw notFound();
  const membership = await Membership.findOne({ workspaceId, userId });
  if (!membership) throw forbidden("You do not have access to this workspace.");
  return membership;
}
