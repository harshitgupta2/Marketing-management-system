import { prisma } from "../lib/prisma.js";
import { money } from "../lib/money.js";
import { serializeCampaignListItem } from "../lib/serializers.js";

export async function getDashboard() {
  const [totalCampaigns, draftCampaigns, activeCampaigns, launchedCampaigns, budget, estimates, recentCampaigns, recentActivities] =
    await Promise.all([
      prisma.campaign.count(),
      prisma.campaign.count({ where: { status: { in: ["BRIEF", "RECOMMENDATIONS", "DRAFTS"] } } }),
      prisma.campaign.count({ where: { status: { in: ["SAFETY", "LAUNCH"] } } }),
      prisma.campaign.count({ where: { status: "LAUNCHED" } }),
      prisma.campaign.aggregate({ _sum: { paidBudget: true } }),
      prisma.recommendation.aggregate({
        where: { selected: true },
        _sum: { estimatedRegistrations: true },
      }),
      prisma.campaign.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 8,
        include: { user: { select: { id: true, name: true, email: true } } },
      }),
    ]);

  return {
    stats: {
      totalCampaigns,
      activeCampaigns,
      draftCampaigns,
      launchedCampaigns,
      totalBudget: money(budget._sum.paidBudget || 0),
      totalEstimatedRegistrations: estimates._sum.estimatedRegistrations || 0,
    },
    recentCampaigns: recentCampaigns.map(serializeCampaignListItem),
    recentActivities: recentActivities.map((entry) => ({
      id: entry.id,
      action: entry.action,
      itemType: entry.itemType,
      itemId: entry.itemId,
      campaignId: entry.campaignId,
      createdAt: entry.createdAt,
      user: entry.user,
    })),
  };
}
