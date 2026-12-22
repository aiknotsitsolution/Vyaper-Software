import { asyncHandler } from "@myapp/shared";
import { buildDashboard, getDocumentTrend, getGstSummary, getReportDetails } from "../services/reportService.js";

export const dashboard = asyncHandler(async (req, res) => {
  res.json(await buildDashboard(req.workspaceId, req.query));
});

export const salesTrend = asyncHandler(async (req, res) => {
  res.json(await getDocumentTrend(req.workspaceId, "sale", req.query));
});

export const purchaseTrend = asyncHandler(async (req, res) => {
  res.json(await getDocumentTrend(req.workspaceId, "purchase", req.query));
});

export const gstSummary = asyncHandler(async (req, res) => {
  res.json(await getGstSummary(req.workspaceId, req.query));
});

export const reportDetails = asyncHandler(async (req, res) => {
  res.json(await getReportDetails(req.workspaceId, req.query));
});
