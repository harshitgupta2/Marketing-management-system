import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { createCampaign, loginMarketing } from "./helpers.js";

describe("audit logs", () => {
  it("records creation, budget changes, edits, approvals, and launch details", async () => {
    const { agent, csrf, response } = await loginMarketing();
    const created = await createCampaign(agent, csrf);
    const id = created.body.campaign.id;
    const channels = created.body.campaign.recommendations.map((item) => ({
      channel: item.channel,
      budget: item.channel === "EMAIL" ? 40 : 0,
      selected: item.channel === "EMAIL" || item.channel === "ORGANIC_SOCIAL",
    }));
    await agent.patch(`/api/campaigns/${id}/recommendations`).set("X-CSRF-Token", csrf).send({ channels });
    const drafted = await agent.post(`/api/campaigns/${id}/recommendations/approve`).set("X-CSRF-Token", csrf);
    const email = drafted.body.campaign.assets.find((asset) => asset.channel === "EMAIL");
    await agent.patch(`/api/campaigns/${id}/assets/${email.id}`).set("X-CSRF-Token", csrf).send({
      content: { ...email.content, body: "A shorter invitation for the inquiry list." },
    });
    const current = await agent.get(`/api/campaigns/${id}`);
    for (const asset of current.body.campaign.assets) {
      const approved = await agent.post(`/api/campaigns/${id}/assets/${asset.id}/approve`).set("X-CSRF-Token", csrf);
      expect(approved.status).toBe(200);
    }
    await agent.post(`/api/campaigns/${id}/continue`).set("X-CSRF-Token", csrf).send({ stage: "SAFETY" });
    await agent.post(`/api/campaigns/${id}/continue`).set("X-CSRF-Token", csrf).send({ stage: "LAUNCH" });
    await agent.post(`/api/campaigns/${id}/launch`).set("X-CSRF-Token", csrf);

    const logs = await prisma.auditLog.findMany({ where: { campaignId: id } });
    const actions = logs.map((log) => log.action);
    expect(actions).toContain("CAMPAIGN_CREATED");
    expect(actions).toContain("BUDGET_CHANGED");
    expect(actions).toContain("ASSET_EDITED");
    expect(actions).toContain("ASSET_APPROVED");
    expect(actions).toContain("CAMPAIGN_LAUNCHED");
    logs.forEach((log) => {
      expect(log.userId).toBe(response.body.user.id);
      expect(log.createdAt).toBeInstanceOf(Date);
    });

    const listed = await agent.get("/api/audit-logs").query({ action: "CAMPAIGN_CREATED", campaignId: id });
    expect(listed.status).toBe(200);
    expect(listed.body.logs.every((log) => log.action === "CAMPAIGN_CREATED")).toBe(true);
    expect(listed.body.logs[0].user.email).toBe("maya@connected.example.edu");
  });

  it("does not expose update or delete routes", async () => {
    const { agent, csrf } = await loginMarketing();
    const patch = await agent.patch("/api/audit-logs/log-1").set("X-CSRF-Token", csrf).send({ action: "CAMPAIGN_CREATED" });
    const removed = await agent.delete("/api/audit-logs/log-1").set("X-CSRF-Token", csrf);
    const created = await agent.post("/api/audit-logs").set("X-CSRF-Token", csrf).send({ action: "CAMPAIGN_CREATED" });
    expect(patch.status).toBe(404);
    expect(removed.status).toBe(404);
    expect(created.status).toBe(404);
  });
});
