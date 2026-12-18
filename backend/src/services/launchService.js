import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/errors.js";
import { missingRequiredAssets, validateAsset } from "../lib/safety.js";
import { getCampaign } from "./campaignService.js";
import { writeAudit } from "./auditService.js";

export async function launchCampaign(id, user) {
  const launchedAt = new Date();

  const outcome = await prisma.$transaction(async (tx) => {
    const campaign = await tx.campaign.findUnique({
      where: { id },
      include: { recommendations: true, assets: true },
    });
    if (!campaign) return { type: "notfound" };
    if (campaign.status === "LAUNCHED") return { type: "duplicate" };
    if (campaign.status !== "LAUNCH") return { type: "workflow" };

    const selected = campaign.recommendations.filter((item) => item.selected);
    if (selected.length === 0) return { type: "channels" };

    const missing = missingRequiredAssets(selected, campaign.assets);
    if (missing.length > 0) return { type: "missing", missing };

    const failures = [];
    for (const asset of campaign.assets) {
      const check = validateAsset(asset);
      if (!check.valid) {
        failures.push({
          assetId: asset.id,
          type: asset.type,
          channel: asset.channel,
          approvalStatus: "PENDING",
          errors: check.errors,
        });
        await tx.asset.update({
          where: { id: asset.id },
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
          itemId: asset.id,
          campaignId: id,
          newValue: { errors: check.errors },
        });
      } else if (asset.approvalStatus !== "APPROVED") {
        failures.push({
          assetId: asset.id,
          type: asset.type,
          channel: asset.channel,
          approvalStatus: asset.approvalStatus,
          errors: [],
        });
      }
    }

    if (failures.length > 0) return { type: "invalid", failures };

    const updated = await tx.campaign.updateMany({
      where: { id, status: "LAUNCH" },
      data: { status: "LAUNCHED", launchedAt },
    });
    if (updated.count !== 1) return { type: "duplicate" };

    await writeAudit(tx, {
      userId: user.id,
      action: "CAMPAIGN_LAUNCHED",
      itemType: "CAMPAIGN",
      itemId: id,
      campaignId: id,
      newValue: { status: "LAUNCHED", launchedAt: launchedAt.toISOString() },
    });

    return { type: "launched" };
  });

  if (outcome.type === "notfound") throw new HttpError(404, "Campaign not found");
  if (outcome.type === "duplicate") throw new HttpError(409, "This campaign has already launched.");
  if (outcome.type === "workflow") {
    throw new HttpError(409, "Campaign stages cannot be skipped. Finish every earlier stage before launch.");
  }
  if (outcome.type === "channels") throw new HttpError(422, "Select at least one marketing channel before launch.");
  if (outcome.type === "missing") throw new HttpError(422, "Required marketing assets are missing.", outcome.missing);
  if (outcome.type === "invalid") {
    throw new HttpError(422, "Every asset must be approved and pass safety checks before launch.", outcome.failures);
  }

  return getCampaign(id);
}
