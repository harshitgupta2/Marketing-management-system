import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { brief, createCampaign, loginMarketing } from "./helpers.js";

describe("campaign brief", () => {
  it("creates a valid brief and keeps it in PostgreSQL", async () => {
    const { agent, csrf } = await loginMarketing();
    const response = await createCampaign(agent, csrf);
    expect(response.status).toBe(201);
    expect(response.body.campaign.title).toBe(brief.title);
    expect(response.body.campaign.status).toBe("RECOMMENDATIONS");
    const stored = await prisma.campaign.findUnique({ where: { id: response.body.campaign.id } });
    expect(stored.registrationGoal).toBe(120);
    expect(Number(stored.paidBudget)).toBe(450);
    const second = await createCampaign(agent, csrf, { title: "Evening MBA Webinar" });
    expect(second.status).toBe(201);
    expect(await prisma.campaign.count()).toBe(2);
    const reloaded = await agent.get("/api/campaigns");
    expect(reloaded.body.total).toBe(2);
  });

  it("rejects missing fields, a negative budget, and an invalid registration goal", async () => {
    const { agent, csrf } = await loginMarketing();
    const missing = await agent.post("/api/campaigns").set("X-CSRF-Token", csrf).send({});
    const negative = await createCampaign(agent, csrf, { paidBudget: -25 });
    const zeroGoal = await createCampaign(agent, csrf, { registrationGoal: 0 });
    const fractionalGoal = await createCampaign(agent, csrf, { registrationGoal: 1.5 });
    const pastDate = await createCampaign(agent, csrf, { eventDate: "2020-01-01" });
    expect(missing.status).toBe(400);
    expect(negative.status).toBe(400);
    expect(negative.body.errors.some((error) => /negative/i.test(error.message))).toBe(true);
    expect(zeroGoal.status).toBe(400);
    expect(fractionalGoal.status).toBe(400);
    expect(pastDate.status).toBe(400);
    expect(await prisma.campaign.count()).toBe(0);
  });
});
