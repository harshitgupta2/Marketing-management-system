import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { requireAuth, requireMarketing } from "../middleware/auth.js";
import { csrfProtection } from "../middleware/csrf.js";
import { validate } from "../middleware/validate.js";
import {
  auditQuerySchema,
  briefSchema,
  continueSchema,
  listCampaignsSchema,
  regenerateSchema,
  updateAssetSchema,
  updateRecommendationsSchema,
} from "../validators/schemas.js";
import {
  approveAsset,
  approvePlan,
  continueCampaign,
  createCampaign,
  getAsset,
  getCampaign,
  launch,
  listAssets,
  listCampaigns,
  regenerateAsset,
  saveRecommendations,
  updateAsset,
  updateBrief,
  validateAsset,
} from "../controllers/campaignController.js";
import { getAuditLogs } from "../controllers/auditController.js";
import { dashboard } from "../controllers/dashboardController.js";

export const campaignRouter = Router();
campaignRouter.use(requireAuth, requireMarketing);
campaignRouter.get("/", validate(listCampaignsSchema), asyncHandler(listCampaigns));
campaignRouter.post("/", csrfProtection, validate(briefSchema), asyncHandler(createCampaign));
campaignRouter.get("/:id", asyncHandler(getCampaign));
campaignRouter.patch("/:id/brief", csrfProtection, validate(briefSchema), asyncHandler(updateBrief));
campaignRouter.patch("/:id/recommendations", csrfProtection, validate(updateRecommendationsSchema), asyncHandler(saveRecommendations));
campaignRouter.post("/:id/recommendations/approve", csrfProtection, asyncHandler(approvePlan));
campaignRouter.post("/:id/continue", csrfProtection, validate(continueSchema), asyncHandler(continueCampaign));
campaignRouter.get("/:id/assets", asyncHandler(listAssets));
campaignRouter.get("/:id/assets/:assetId", asyncHandler(getAsset));
campaignRouter.patch("/:id/assets/:assetId", csrfProtection, validate(updateAssetSchema), asyncHandler(updateAsset));
campaignRouter.post("/:id/assets/:assetId/regenerate", csrfProtection, validate(regenerateSchema), asyncHandler(regenerateAsset));
campaignRouter.post("/:id/assets/:assetId/validate", csrfProtection, asyncHandler(validateAsset));
campaignRouter.post("/:id/assets/:assetId/approve", csrfProtection, asyncHandler(approveAsset));
campaignRouter.post("/:id/launch", csrfProtection, asyncHandler(launch));

export const auditRouter = Router();
auditRouter.use(requireAuth, requireMarketing);
auditRouter.get("/", validate(auditQuerySchema), asyncHandler(getAuditLogs));

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth, requireMarketing);
dashboardRouter.get("/", asyncHandler(dashboard));
