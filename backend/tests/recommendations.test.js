import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { estimateFromCost } from "../src/lib/channels.js";
import { prisma } from "../src/lib/prisma.js";
import { createCampaign, loginMarketing } from "./helpers.js";

describe("recommendations", () => {
  it("generates six channels with the correct cost and estimates", async () => {
    const { agent, csrf } = await loginMarketing();
    const response = await createCampaign(agent, csrf);
    const recommendations = response.body.campaign.recommendations;
    expect(recommendations).toHaveLength(6);
    const byChannel = Object.fromEntries(recommendations.map((item) => [item.channel, item]));
    expect(byChannel.GOOGLE_SEARCH.costPerRegistration).toBe("45.00");
    expect(byChannel.LINKEDIN.costPerRegistration).toBe("55.00");
    expect(byChannel.META.costPerRegistration).toBe("28.00");
    expect(byChannel.RETARGETING.costPerRegistration).toBe("18.00");
    expect(byChannel.EMAIL.costPerRegistration).toBe("2.00");
    expect(byChannel.ORGANIC_SOCIAL.costPerRegistration).toBe("0.00");
    expect(byChannel.GOOGLE_SEARCH.estimatedRegistrations).toBe(2);
    expect(byChannel.LINKEDIN.estimatedRegistrations).toBe(1);
    expect(byChannel.META.estimatedRegistrations).toBe(3);
    expect(byChannel.RETARGETING.estimatedRegistrations).toBe(5);
    expect(byChannel.EMAIL.estimatedRegistrations).toBe(45);
    expect(byChannel.ORGANIC_SOCIAL.estimatedRegistrations).toBe(15);
    expect(response.body.campaign.summary.selectedBudget).toBe("450.00");
    expect(response.body.campaign.summary.estimatedRegistrations).toBe(71);
    expect(response.body.costSource).toBe("catalog");
    expect(response.body.warning).toMatch(/standard channel costs/i);
  });

  it("recalculates estimates, ignores unselected channels, and rejects negative or oversized budgets", async () => {
    const { agent, csrf } = await loginMarketing();
    const created = await createCampaign(agent, csrf);
    const current = created.body.campaign.recommendations;
    const edited = current.map((item) => {
      if (item.channel === "GOOGLE_SEARCH") return { channel: item.channel, budget: 180, selected: true };
      if (item.channel === "ORGANIC_SOCIAL") return { channel: item.channel, budget: 0, selected: true };
      return { channel: item.channel, budget: Number(item.budget), selected: false };
    });
    const saved = await agent
      .patch(`/api/campaigns/${created.body.campaign.id}/recommendations`)
      .set("X-CSRF-Token", csrf)
      .send({ channels: edited });
    expect(saved.status).toBe(200);
    const google = saved.body.campaign.recommendations.find((item) => item.channel === "GOOGLE_SEARCH");
    expect(google.estimatedRegistrations).toBe(4);
    expect(saved.body.campaign.summary.selectedBudget).toBe("180.00");
    expect(saved.body.campaign.summary.estimatedRegistrations).toBe(19);

    const stored = await prisma.recommendation.findFirst({
      where: { campaignId: created.body.campaign.id, channel: "GOOGLE_SEARCH" },
    });
    expect(stored.estimatedRegistrations).toBe(4);

    const negative = await agent
      .patch(`/api/campaigns/${created.body.campaign.id}/recommendations`)
      .set("X-CSRF-Token", csrf)
      .send({
        channels: current.map((item) => ({ channel: item.channel, budget: item.channel === "EMAIL" ? -5 : 0, selected: true })),
      });
    expect(negative.status).toBe(400);

    const tooHigh = await agent
      .patch(`/api/campaigns/${created.body.campaign.id}/recommendations`)
      .set("X-CSRF-Token", csrf)
      .send({
        channels: current.map((item) => ({
          channel: item.channel,
          budget: item.channel === "GOOGLE_SEARCH" || item.channel === "LINKEDIN" ? 200 : item.channel === "META" ? 100 : 0,
          selected: item.channel !== "ORGANIC_SOCIAL",
        })),
      });
    expect(tooHigh.status).toBe(400);
  });

  it("does not divide by zero when the cost per registration is zero", () => {
    expect(estimateFromCost(100, 0)).toBe(0);
    expect(Number.isFinite(estimateFromCost(100, 0))).toBe(true);
    expect(estimateFromCost(0, 0, 15)).toBe(15);
  });

  it("cannot approve recommendations before a brief exists", async () => {
    const { agent, csrf } = await loginMarketing();
    const missing = await agent.post("/api/campaigns/missing-campaign/recommendations/approve").set("X-CSRF-Token", csrf);
    expect(missing.status).toBe(404);
    const unauthenticated = await request(app).post("/api/campaigns/missing-campaign/recommendations/approve");
    expect(unauthenticated.status).toBe(401);
  });
});
