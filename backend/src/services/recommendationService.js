import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/errors.js";
import { centsToDecimalString, money, toCents } from "../lib/money.js";
import { estimateRegistrations, selectedPaidCents } from "../lib/channels.js";
import { getCampaign, getCampaignOrThrow } from "./campaignService.js";
import { writeAudit } from "./auditService.js";

export async function updateRecommendations(id, channels, user) {
  const existing = await getCampaignOrThrow(id);
  if (existing.status !== "RECOMMENDATIONS") {
    throw new HttpError(409, "Channel budgets can only be edited during the recommendations stage.");
  }

  if (selectedPaidCents(channels) > toCents(existing.paidBudget)) {
    throw new HttpError(
      400,
      `Selected paid channel budgets cannot exceed the campaign paid budget of $${money(existing.paidBudget)}.`,
    );
  }

  await prisma.$transaction(async (tx) => {
    for (const item of channels) {
      const current = existing.recommendations.find((recommendation) => recommendation.channel === item.channel);
      if (!current) throw new HttpError(400, "A recommendation for one of the channels is missing.");
      const budget = centsToDecimalString(toCents(item.budget));
      await tx.recommendation.update({
        where: { id: current.id },
        data: {
          budget,
          selected: item.selected,
          estimatedRegistrations: estimateRegistrations(item.channel, budget, current.costPerRegistration),
        },
      });

      if (toCents(current.budget) !== toCents(budget)) {
        await writeAudit(tx, {
          userId: user.id,
          action: "BUDGET_CHANGED",
          itemType: "RECOMMENDATION",
          itemId: current.id,
          campaignId: id,
          previousValue: { channel: current.channel, budget: money(current.budget) },
          newValue: { channel: item.channel, budget },
        });
      }

      if (current.selected !== item.selected) {
        await writeAudit(tx, {
          userId: user.id,
          action: "CHANNEL_SELECTION_CHANGED",
          itemType: "RECOMMENDATION",
          itemId: current.id,
          campaignId: id,
          previousValue: { channel: current.channel, selected: current.selected },
          newValue: { channel: item.channel, selected: item.selected },
        });
      }
    }
  });

  return getCampaign(id);
}
