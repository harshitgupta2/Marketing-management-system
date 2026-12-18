import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/errors.js";

const ACTIONS = [
  "CAMPAIGN_CREATED",
  "BRIEF_UPDATED",
  "BUDGET_CHANGED",
  "CHANNEL_SELECTION_CHANGED",
  "RECOMMENDATIONS_APPROVED",
  "ASSET_CREATED",
  "ASSET_EDITED",
  "ASSET_REGENERATED",
  "SAFETY_VALIDATION_FAILED",
  "ASSET_APPROVED",
  "CAMPAIGN_LAUNCHED",
];

function parseDay(value, endOfDay) {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new HttpError(400, "Enter dates as YYYY-MM-DD.");
  }
  return new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`);
}

export async function listAuditLogs(query) {
  if (query.action && !ACTIONS.includes(query.action)) {
    throw new HttpError(400, "That action filter is not recognized.");
  }
  const from = parseDay(query.from, false);
  const to = parseDay(query.to, true);
  if (from && to && from > to) {
    throw new HttpError(400, "Start date cannot be after the end date.");
  }

  const where = {
    AND: [
      query.userId ? { userId: query.userId } : {},
      query.action ? { action: query.action } : {},
      query.campaignId ? { campaignId: query.campaignId } : {},
      from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {},
      query.search
        ? {
            OR: [
              { action: { contains: query.search, mode: "insensitive" } },
              { itemType: { contains: query.search, mode: "insensitive" } },
              { itemId: { contains: query.search, mode: "insensitive" } },
              { user: { name: { contains: query.search, mode: "insensitive" } } },
              { user: { email: { contains: query.search, mode: "insensitive" } } },
            ],
          }
        : {},
    ],
  };

  const [total, logs, users, campaigns] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      include: {
        user: { select: { id: true, name: true, email: true, role: true } },
        campaign: { select: { id: true, title: true } },
      },
    }),
    prisma.user.findMany({ select: { id: true, name: true, email: true }, orderBy: { name: "asc" } }),
    prisma.campaign.findMany({ select: { id: true, title: true }, orderBy: { createdAt: "desc" }, take: 100 }),
  ]);

  return {
    logs: logs.map((entry) => ({
      id: entry.id,
      action: entry.action,
      itemType: entry.itemType,
      itemId: entry.itemId,
      campaignId: entry.campaignId,
      previousValue: entry.previousValue,
      newValue: entry.newValue,
      createdAt: entry.createdAt,
      user: entry.user,
      campaign: entry.campaign,
    })),
    page: query.page,
    limit: query.limit,
    total,
    users,
    campaigns,
    actions: ACTIONS,
  };
}
