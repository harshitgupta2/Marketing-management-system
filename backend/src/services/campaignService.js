import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/errors.js";
import { money, toCents } from "../lib/money.js";
import { selectedPaidCents } from "../lib/channels.js";
import { lookupChannelCosts } from "../lib/llm.js";
import { briefFromCampaign, serializeCampaign, serializeCampaignListItem } from "../lib/serializers.js";
import { missingRequiredAssets, validateAsset } from "../lib/safety.js";
import { buildTemplate } from "../lib/templates.js";
import { writeAudit } from "./auditService.js";

const detailInclude = {
  createdBy: { select: { id: true, name: true, email: true, role: true } },
  recommendations: true,
  assets: {
    include: {
      approvedBy: { select: { id: true, name: true, email: true, role: true } },
    },
  },
};

function briefData(input) {
  return {
    eventType: input.eventType,
    program: input.program,
    title: input.title.trim(),
    eventDate: new Date(`${input.eventDate}T00:00:00.000Z`),
    eventTime: input.eventTime,
    targetAudience: input.targetAudience,
    registrationGoal: input.registrationGoal,
    paidBudget: money(input.paidBudget),
  };
}

function briefSnapshot(input) {
  return {
    eventType: input.eventType,
    program: input.program,
    title: input.title,
    eventDate: input.eventDate,
    eventTime: input.eventTime,
    targetAudience: input.targetAudience,
    registrationGoal: input.registrationGoal,
    paidBudget: money(input.paidBudget),
  };
}

export async function getCampaignOrThrow(id) {
  const campaign = await prisma.campaign.findUnique({ where: { id }, include: detailInclude });
  if (!campaign) throw new HttpError(404, "Campaign not found");
  return campaign;
}

export async function createCampaign(input, user) {
  const costs = await lookupChannelCosts(input);
  const campaignId = await prisma.$transaction(async (tx) => {
    const campaign = await tx.campaign.create({
      data: {
        ...briefData(input),
        status: "RECOMMENDATIONS",
        createdById: user.id,
      },
    });

    await tx.recommendation.createMany({
      data: costs.drafts.map((item) => ({
        ...item,
        campaignId: campaign.id,
      })),
    });

    await writeAudit(tx, {
      userId: user.id,
      action: "CAMPAIGN_CREATED",
      itemType: "CAMPAIGN",
      itemId: campaign.id,
      campaignId: campaign.id,
      newValue: { ...briefSnapshot(input), status: "RECOMMENDATIONS", costSource: costs.costSource },
    });

    return campaign.id;
  });

  return {
    campaign: serializeCampaign(await getCampaignOrThrow(campaignId)),
    costSource: costs.costSource,
    warning: costs.warning,
  };
}

export async function listCampaigns(query) {
  const where = {
    AND: [
      query.status ? { status: query.status } : {},
      query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: "insensitive" } },
              { program: { contains: query.search, mode: "insensitive" } },
            ],
          }
        : {},
    ],
  };

  const [total, campaigns] = await Promise.all([
    prisma.campaign.count({ where }),
    prisma.campaign.findMany({
      where,
      orderBy: { [query.sort]: query.direction },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
  ]);

  return {
    campaigns: campaigns.map(serializeCampaignListItem),
    page: query.page,
    limit: query.limit,
    total,
  };
}

export async function getCampaign(id) {
  return serializeCampaign(await getCampaignOrThrow(id));
}

export async function updateBrief(id, input, user) {
  const existing = await getCampaignOrThrow(id);
  if (!["BRIEF", "RECOMMENDATIONS"].includes(existing.status)) {
    throw new HttpError(409, "The brief can only be edited before the recommendation plan is approved.");
  }

  const selectedPaid = selectedPaidCents(
    existing.recommendations.map((item) => ({
      channel: item.channel,
      budget: Number(item.budget),
      selected: item.selected,
    })),
  );
  if (selectedPaid > toCents(input.paidBudget)) {
    throw new HttpError(
      400,
      "Selected paid channel budgets exceed the new campaign budget. Lower those budgets first.",
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.campaign.update({ where: { id }, data: briefData(input) });
    await writeAudit(tx, {
      userId: user.id,
      action: "BRIEF_UPDATED",
      itemType: "CAMPAIGN",
      itemId: id,
      campaignId: id,
      previousValue: briefFromCampaign(existing),
      newValue: briefSnapshot(input),
    });
  });

  return getCampaign(id);
}

async function createAssets(tx, campaign, recommendations, userId) {
  const brief = briefFromCampaign(campaign);
  const selected = recommendations.filter((item) => item.selected);
  const drafts = selected.map((item) => ({
    type: "ADVERTISEMENT",
    channel: item.channel,
    content: buildTemplate({ brief, assetType: "ADVERTISEMENT", channel: item.channel }),
  }));
  drafts.push({
    type: "LANDING_PAGE",
    channel: null,
    content: buildTemplate({ brief, assetType: "LANDING_PAGE", channel: null }),
  });
  drafts.push({
    type: "REGISTRATION_FORM",
    channel: null,
    content: buildTemplate({ brief, assetType: "REGISTRATION_FORM", channel: null }),
  });

  for (const draft of drafts) {
    const asset = await tx.asset.create({
      data: {
        campaignId: campaign.id,
        type: draft.type,
        channel: draft.channel,
        content: draft.content,
        validationErrors: [],
      },
    });
    await writeAudit(tx, {
      userId,
      action: "ASSET_CREATED",
      itemType: "ASSET",
      itemId: asset.id,
      campaignId: campaign.id,
      newValue: { type: asset.type, channel: asset.channel },
    });
  }
}

export async function approveRecommendations(id, user) {
  const existing = await getCampaignOrThrow(id);
  if (existing.status !== "RECOMMENDATIONS") {
    throw new HttpError(409, "Recommendations can only be approved after the brief, and before drafts begin.");
  }
  if (!existing.recommendations.some((item) => item.selected)) {
    throw new HttpError(400, "Select at least one channel before approving the plan.");
  }

  await prisma.$transaction(async (tx) => {
    await createAssets(tx, existing, existing.recommendations, user.id);
    await tx.campaign.update({ where: { id }, data: { status: "DRAFTS" } });
    await writeAudit(tx, {
      userId: user.id,
      action: "RECOMMENDATIONS_APPROVED",
      itemType: "CAMPAIGN",
      itemId: id,
      campaignId: id,
      newValue: {
        status: "DRAFTS",
        selectedChannels: existing.recommendations.filter((item) => item.selected).map((item) => item.channel),
      },
    });
  });

  return getCampaign(id);
}

export async function continueCampaign(id, stage, user) {
  const existing = await getCampaignOrThrow(id);
  const selected = existing.recommendations.filter((item) => item.selected);
  const missing = missingRequiredAssets(selected, existing.assets);

  if (stage === "SAFETY") {
    if (existing.status !== "DRAFTS") {
      throw new HttpError(409, "Campaign stages cannot be skipped. Finish drafts before safety checks.");
    }
    if (missing.length > 0) {
      throw new HttpError(422, "Required marketing assets are missing.", missing);
    }
    await prisma.campaign.update({ where: { id }, data: { status: "SAFETY" } });
    return getCampaign(id);
  }

  if (existing.status !== "SAFETY") {
    throw new HttpError(409, "Campaign stages cannot be skipped. Finish safety checks before launch.");
  }
  if (missing.length > 0) {
    throw new HttpError(422, "Required marketing assets are missing.", missing);
  }

  const failures = [];
  await prisma.$transaction(async (tx) => {
    for (const asset of existing.assets) {
      const check = validateAsset(asset);
      if (!check.valid || asset.approvalStatus !== "APPROVED") {
        failures.push({
          assetId: asset.id,
          type: asset.type,
          channel: asset.channel,
          approvalStatus: check.valid ? asset.approvalStatus : "PENDING",
          errors: check.errors,
        });
      }
      if (!check.valid) {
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
      }
    }
    if (failures.length === 0) {
      await tx.campaign.update({ where: { id }, data: { status: "LAUNCH" } });
    }
  });

  if (failures.length > 0) {
    throw new HttpError(422, "Every asset must pass safety checks and be approved before launch.", failures);
  }
  return getCampaign(id);
}
