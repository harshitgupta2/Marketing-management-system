import { channelIndex, getChannel, summarizeRecommendations } from "./channels.js";
import { money } from "./money.js";
import { validateAsset, missingRequiredAssets } from "./safety.js";

export function dateOnly(value) {
  return new Date(value).toISOString().slice(0, 10);
}

export function serializeUser(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

export function serializeRecommendation(recommendation) {
  const channel = getChannel(recommendation.channel);
  return {
    id: recommendation.id,
    channel: recommendation.channel,
    channelName: channel?.name || recommendation.channel,
    reason: channel?.reason || "",
    audience: channel?.audience || "",
    paid: Boolean(channel?.paid),
    costPerRegistration: money(recommendation.costPerRegistration),
    budget: money(recommendation.budget),
    estimatedRegistrations: recommendation.estimatedRegistrations,
    selected: recommendation.selected,
  };
}

export function serializeAsset(asset) {
  return {
    id: asset.id,
    campaignId: asset.campaignId,
    type: asset.type,
    channel: asset.channel,
    channelName: asset.channel ? getChannel(asset.channel)?.name || asset.channel : null,
    content: asset.content,
    approvalStatus: asset.approvalStatus,
    validationErrors: Array.isArray(asset.validationErrors) ? asset.validationErrors : [],
    approvedBy: asset.approvedBy ? serializeUser(asset.approvedBy) : null,
    approvedAt: asset.approvedAt,
    createdAt: asset.createdAt,
    updatedAt: asset.updatedAt,
  };
}

function sortAssets(assets) {
  return [...assets].sort((left, right) => {
    const rank = (asset) => {
      if (asset.type === "LANDING_PAGE") return 100;
      if (asset.type === "REGISTRATION_FORM") return 101;
      return channelIndex(asset.channel);
    };
    return rank(left) - rank(right);
  });
}

export function readinessFor(campaign, recommendations, assets) {
  const selected = recommendations.filter((item) => item.selected);
  const missing = missingRequiredAssets(selected, assets);
  const checks = assets.map((asset) => ({
    asset,
    validation: validateAsset(asset),
  }));
  const allApproved = assets.length > 0 && assets.every((asset) => asset.approvalStatus === "APPROVED");
  const allValid = assets.length > 0 && checks.every((item) => item.validation.valid);
  const pastBrief = campaign.status !== "BRIEF";
  const pastRecommendations = ["DRAFTS", "SAFETY", "LAUNCH", "LAUNCHED"].includes(campaign.status);
  return {
    briefComplete: pastBrief,
    recommendationsApproved: pastRecommendations,
    channelSelected: selected.length > 0,
    assetsGenerated: missing.length === 0 && assets.length > 0,
    allAssetsApproved: allApproved,
    allAssetsValid: allValid,
    canLaunch: campaign.status === "LAUNCH" && missing.length === 0 && allApproved && allValid,
    launched: campaign.status === "LAUNCHED",
  };
}

export function serializeCampaignListItem(campaign) {
  return {
    id: campaign.id,
    title: campaign.title,
    program: campaign.program,
    eventType: campaign.eventType,
    eventDate: dateOnly(campaign.eventDate),
    eventTime: campaign.eventTime,
    targetAudience: campaign.targetAudience,
    registrationGoal: campaign.registrationGoal,
    paidBudget: money(campaign.paidBudget),
    status: campaign.status,
    launchedAt: campaign.launchedAt,
    createdAt: campaign.createdAt,
  };
}

export function serializeCampaign(campaign, extras = {}) {
  const recommendations = (campaign.recommendations || [])
    .map(serializeRecommendation)
    .sort((left, right) => channelIndex(left.channel) - channelIndex(right.channel));
  const assets = sortAssets(campaign.assets || []).map(serializeAsset);
  return {
    id: campaign.id,
    eventType: campaign.eventType,
    program: campaign.program,
    title: campaign.title,
    eventDate: dateOnly(campaign.eventDate),
    eventTime: campaign.eventTime,
    targetAudience: campaign.targetAudience,
    registrationGoal: campaign.registrationGoal,
    paidBudget: money(campaign.paidBudget),
    status: campaign.status,
    launchedAt: campaign.launchedAt,
    createdAt: campaign.createdAt,
    updatedAt: campaign.updatedAt,
    createdBy: campaign.createdBy ? serializeUser(campaign.createdBy) : null,
    recommendations,
    assets,
    summary: summarizeRecommendations(recommendations, campaign.paidBudget),
    readiness: readinessFor(campaign, recommendations, assets),
    ...extras,
  };
}

export function briefFromCampaign(campaign) {
  return {
    eventType: campaign.eventType,
    program: campaign.program,
    title: campaign.title,
    eventDate: dateOnly(campaign.eventDate),
    eventTime: campaign.eventTime,
    targetAudience: campaign.targetAudience,
    registrationGoal: campaign.registrationGoal,
    paidBudget: money(campaign.paidBudget),
  };
}
