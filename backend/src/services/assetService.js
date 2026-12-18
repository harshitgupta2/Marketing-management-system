import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/errors.js";
import { validateAsset } from "../lib/safety.js";
import { briefFromCampaign, serializeAsset } from "../lib/serializers.js";
import { generateAssetContent } from "../lib/llm.js";
import { getCampaignOrThrow } from "./campaignService.js";
import { writeAudit } from "./auditService.js";

const EDITABLE = new Set(["DRAFTS", "SAFETY", "LAUNCH"]);

function assertEditable(campaign) {
  if (campaign.status === "LAUNCHED") {
    throw new HttpError(409, "Launched campaigns cannot be edited.");
  }
  if (!EDITABLE.has(campaign.status)) {
    throw new HttpError(409, "Assets are available after the recommendation plan is approved.");
  }
}

async function findAsset(campaignId, assetId) {
  const asset = await prisma.asset.findFirst({
    where: { id: assetId, campaignId },
    include: { approvedBy: { select: { id: true, name: true, email: true, role: true } } },
  });
  if (!asset) throw new HttpError(404, "Asset not found");
  return asset;
}

async function resetLaunchStage(tx, campaign) {
  if (campaign.status === "LAUNCH") {
    await tx.campaign.update({ where: { id: campaign.id }, data: { status: "SAFETY" } });
  }
}

export async function listAssets(campaignId) {
  const campaign = await getCampaignOrThrow(campaignId);
  return campaign.assets.map(serializeAsset);
}

export async function getAsset(campaignId, assetId) {
  await getCampaignOrThrow(campaignId);
  return serializeAsset(await findAsset(campaignId, assetId));
}

export async function updateAsset(campaignId, assetId, content, user) {
  const campaign = await getCampaignOrThrow(campaignId);
  assertEditable(campaign);
  const existing = await findAsset(campaignId, assetId);
  if (JSON.stringify(content).length > 20000) {
    throw new HttpError(400, "Asset content is too long.");
  }
  const check = validateAsset({ type: existing.type, channel: existing.channel, content });

  const updated = await prisma.$transaction(async (tx) => {
    const asset = await tx.asset.update({
      where: { id: existing.id },
      data: {
        content,
        approvalStatus: "PENDING",
        approvedById: null,
        approvedAt: null,
        validationErrors: check.errors,
      },
      include: { approvedBy: { select: { id: true, name: true, email: true, role: true } } },
    });
    await resetLaunchStage(tx, campaign);
    await writeAudit(tx, {
      userId: user.id,
      action: "ASSET_EDITED",
      itemType: "ASSET",
      itemId: asset.id,
      campaignId,
      previousValue: { content: existing.content, approvalStatus: existing.approvalStatus },
      newValue: { content, approvalStatus: "PENDING" },
    });
    if (!check.valid) {
      await writeAudit(tx, {
        userId: user.id,
        action: "SAFETY_VALIDATION_FAILED",
        itemType: "ASSET",
        itemId: asset.id,
        campaignId,
        newValue: { errors: check.errors },
      });
    }
    return asset;
  });

  return { asset: serializeAsset(updated), validation: check };
}

export async function regenerateAsset(campaignId, assetId, generator, user) {
  const campaign = await getCampaignOrThrow(campaignId);
  assertEditable(campaign);
  const existing = await findAsset(campaignId, assetId);
  const generated = await generateAssetContent({
    generator,
    brief: briefFromCampaign(campaign),
    assetType: existing.type,
    channel: existing.channel,
  });
  const check = validateAsset({
    type: existing.type,
    channel: existing.channel,
    content: generated.content,
  });

  const updated = await prisma.$transaction(async (tx) => {
    const asset = await tx.asset.update({
      where: { id: existing.id },
      data: {
        content: generated.content,
        approvalStatus: "PENDING",
        approvedById: null,
        approvedAt: null,
        validationErrors: check.errors,
      },
      include: { approvedBy: { select: { id: true, name: true, email: true, role: true } } },
    });
    await resetLaunchStage(tx, campaign);
    await writeAudit(tx, {
      userId: user.id,
      action: "ASSET_REGENERATED",
      itemType: "ASSET",
      itemId: asset.id,
      campaignId,
      previousValue: { approvalStatus: existing.approvalStatus, content: existing.content },
      newValue: { approvalStatus: "PENDING", generatorUsed: generated.generatorUsed },
    });
    if (!check.valid) {
      await writeAudit(tx, {
        userId: user.id,
        action: "SAFETY_VALIDATION_FAILED",
        itemType: "ASSET",
        itemId: asset.id,
        campaignId,
        newValue: { errors: check.errors },
      });
    }
    return asset;
  });

  return {
    asset: serializeAsset(updated),
    validation: check,
    generatorUsed: generated.generatorUsed,
    warning: generated.warning || null,
  };
}

export async function validateStoredAsset(campaignId, assetId, user) {
  const campaign = await getCampaignOrThrow(campaignId);
  assertEditable(campaign);
  const existing = await findAsset(campaignId, assetId);
  const check = validateAsset(existing);

  await prisma.$transaction(async (tx) => {
    await tx.asset.update({
      where: { id: existing.id },
      data: { validationErrors: check.errors },
    });
    if (!check.valid) {
      await writeAudit(tx, {
        userId: user.id,
        action: "SAFETY_VALIDATION_FAILED",
        itemType: "ASSET",
        itemId: existing.id,
        campaignId,
        newValue: { errors: check.errors },
      });
    }
  });

  return check;
}

export async function approveAsset(campaignId, assetId, user) {
  const campaign = await getCampaignOrThrow(campaignId);
  assertEditable(campaign);
  const existing = await findAsset(campaignId, assetId);
  const check = validateAsset(existing);

  if (!check.valid) {
    await prisma.$transaction(async (tx) => {
      await tx.asset.update({
        where: { id: existing.id },
        data: {
          validationErrors: check.errors,
          approvalStatus: "PENDING",
          approvedById: null,
          approvedAt: null,
        },
      });
      await writeAudit(tx, {
        userId: user.id,
        action: "SAFETY_VALIDATION_FAILED",
        itemType: "ASSET",
        itemId: existing.id,
        campaignId,
        newValue: { errors: check.errors },
      });
    });
    throw new HttpError(422, "This asset failed safety checks and was not approved.", check.errors);
  }

  const approvedAt = new Date();
  const updated = await prisma.$transaction(async (tx) => {
    const asset = await tx.asset.update({
      where: { id: existing.id },
      data: {
        approvalStatus: "APPROVED",
        approvedById: user.id,
        approvedAt,
        validationErrors: [],
      },
      include: { approvedBy: { select: { id: true, name: true, email: true, role: true } } },
    });
    await writeAudit(tx, {
      userId: user.id,
      action: "ASSET_APPROVED",
      itemType: "ASSET",
      itemId: asset.id,
      campaignId,
      newValue: { approvedById: user.id, approvedAt: approvedAt.toISOString(), type: asset.type, channel: asset.channel },
    });
    return asset;
  });

  return { asset: serializeAsset(updated), validation: check };
}
