// Resolves x-workspace-id, checks membership (asks workspace-service), sets req.workspaceId / req.role.
export { requireWorkspace, requireWrite, requireRole } from "@myapp/shared";
