import * as campaignService from "../services/campaignService.js";
import { updateRecommendations } from "../services/recommendationService.js";
import * as assetService from "../services/assetService.js";
import { launchCampaign } from "../services/launchService.js";

export async function createCampaign(req, res) {
  const result = await campaignService.createCampaign(req.validated.body, req.user);
  res.status(201).json(result);
}

export async function listCampaigns(req, res) {
  res.json(await campaignService.listCampaigns(req.validated.query));
}

export async function getCampaign(req, res) {
  res.json({ campaign: await campaignService.getCampaign(req.params.id) });
}

export async function updateBrief(req, res) {
  const campaign = await campaignService.updateBrief(req.params.id, req.validated.body, req.user);
  res.json({ campaign });
}

export async function saveRecommendations(req, res) {
  const campaign = await updateRecommendations(req.params.id, req.validated.body.channels, req.user);
  res.json({ campaign });
}

export async function approvePlan(req, res) {
  const campaign = await campaignService.approveRecommendations(req.params.id, req.user);
  res.json({ campaign });
}

export async function continueCampaign(req, res) {
  const campaign = await campaignService.continueCampaign(req.params.id, req.validated.body.stage, req.user);
  res.json({ campaign });
}

export async function listAssets(req, res) {
  res.json({ assets: await assetService.listAssets(req.params.id) });
}

export async function getAsset(req, res) {
  res.json({ asset: await assetService.getAsset(req.params.id, req.params.assetId) });
}

export async function updateAsset(req, res) {
  res.json(await assetService.updateAsset(req.params.id, req.params.assetId, req.validated.body.content, req.user));
}

export async function regenerateAsset(req, res) {
  const result = await assetService.regenerateAsset(
    req.params.id,
    req.params.assetId,
    req.validated.body.generator,
    req.user,
  );
  res.json(result);
}

export async function validateAsset(req, res) {
  res.json(await assetService.validateStoredAsset(req.params.id, req.params.assetId, req.user));
}

export async function approveAsset(req, res) {
  res.json(await assetService.approveAsset(req.params.id, req.params.assetId, req.user));
}

export async function launch(req, res) {
  const campaign = await launchCampaign(req.params.id, req.user);
  res.json({ campaign });
}
