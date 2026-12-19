import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { approveAllAssets, createCampaign, loginMarketing, moveToLaunch } from "./helpers.js";

describe("asset approval", () => {
  it("approves a valid asset, records the user, and writes an audit log", async () => {
    const { agent, csrf, response } = await loginMarketing();
    const created = await createCampaign(agent, csrf);
    const id = created.body.campaign.id;
    const drafted = await agent.post(`/api/campaigns/${id}/recommendations/approve`).set("X-CSRF-Token", csrf);
    const asset = drafted.body.campaign.assets.find((item) => item.type === "LANDING_PAGE");
    const approved = await agent.post(`/api/campaigns/${id}/assets/${asset.id}/approve`).set("X-CSRF-Token", csrf);
    expect(approved.status).toBe(200);
    expect(approved.body.asset.approvalStatus).toBe("APPROVED");
    expect(approved.body.asset.approvedBy.id).toBe(response.body.user.id);
    expect(approved.body.asset.approvedAt).toBeTruthy();
    const log = await prisma.auditLog.findFirst({ where: { action: "ASSET_APPROVED", itemId: asset.id } });
    expect(log.userId).toBe(response.body.user.id);
    expect(log.createdAt).toBeInstanceOf(Date);
  });

  it("rejects invalid assets and does not let the API skip safety checks", async () => {
    const { agent, csrf } = await loginMarketing();
    const created = await createCampaign(agent, csrf);
    const id = created.body.campaign.id;
    const drafted = await agent.post(`/api/campaigns/${id}/recommendations/approve`).set("X-CSRF-Token", csrf);
    const asset = drafted.body.campaign.assets.find((item) => item.channel === "GOOGLE_SEARCH");
    await agent.patch(`/api/campaigns/${id}/assets/${asset.id}`).set("X-CSRF-Token", csrf).send({
      content: { headline: "x".repeat(31), description: "Visit the open house." },
    });
    const rejected = await agent.post(`/api/campaigns/${id}/assets/${asset.id}/approve`).set("X-CSRF-Token", csrf);
    expect(rejected.status).toBe(422);
    expect(rejected.body.valid).toBe(false);
    expect(rejected.body.errors[0].rule).toBe("GOOGLE_HEADLINE_LENGTH");
    const stored = await prisma.asset.findUnique({ where: { id: asset.id } });
    expect(stored.approvalStatus).toBe("PENDING");
  });

  it("clears approval after an edit or regeneration", async () => {
    const { agent, csrf } = await loginMarketing();
    const created = await createCampaign(agent, csrf);
    const id = created.body.campaign.id;
    const drafted = await agent.post(`/api/campaigns/${id}/recommendations/approve`).set("X-CSRF-Token", csrf);
    const linkedin = drafted.body.campaign.assets.find((item) => item.channel === "LINKEDIN");
    const meta = drafted.body.campaign.assets.find((item) => item.channel === "META");
    await agent.post(`/api/campaigns/${id}/assets/${linkedin.id}/approve`).set("X-CSRF-Token", csrf);
    await agent.post(`/api/campaigns/${id}/assets/${meta.id}/approve`).set("X-CSRF-Token", csrf);

    const edited = await agent.patch(`/api/campaigns/${id}/assets/${linkedin.id}`).set("X-CSRF-Token", csrf).send({
      content: { ...linkedin.content, body: "A revised note for working professionals." },
    });
    expect(edited.body.asset.approvalStatus).toBe("PENDING");
    expect(edited.body.asset.approvedAt).toBeNull();

    const regenerated = await agent
      .post(`/api/campaigns/${id}/assets/${meta.id}/regenerate`)
      .set("X-CSRF-Token", csrf)
      .send({ generator: "template" });
    expect(regenerated.body.asset.approvalStatus).toBe("PENDING");
    expect(regenerated.body.generatorUsed).toBe("template");
  });
});

describe("campaign launch", () => {
  async function readyCampaign() {
    const session = await loginMarketing();
    const created = await createCampaign(session.agent, session.csrf);
    const id = created.body.campaign.id;
    const drafted = await session.agent.post(`/api/campaigns/${id}/recommendations/approve`).set("X-CSRF-Token", session.csrf);
    const approvals = await approveAllAssets(session.agent, session.csrf, drafted.body.campaign);
    approvals.forEach((response) => expect(response.status).toBe(200));
    const moved = await moveToLaunch(session.agent, session.csrf, id);
    expect(moved.ready.status).toBe(200);
    expect(moved.ready.body.campaign.status).toBe("LAUNCH");
    return { ...session, id };
  }

  it("blocks launch until recommendations, assets, approval, and safety checks are complete", async () => {
    const { agent, csrf } = await loginMarketing();
    const created = await createCampaign(agent, csrf);
    const id = created.body.campaign.id;
    const skipped = await agent.post(`/api/campaigns/${id}/launch`).set("X-CSRF-Token", csrf);
    expect(skipped.status).toBe(409);

    const drafted = await agent.post(`/api/campaigns/${id}/recommendations/approve`).set("X-CSRF-Token", csrf);
    await agent.post(`/api/campaigns/${id}/continue`).set("X-CSRF-Token", csrf).send({ stage: "SAFETY" });
    const unapproved = await agent.post(`/api/campaigns/${id}/continue`).set("X-CSRF-Token", csrf).send({ stage: "LAUNCH" });
    expect(unapproved.status).toBe(422);

    await approveAllAssets(agent, csrf, drafted.body.campaign);
    await agent.post(`/api/campaigns/${id}/continue`).set("X-CSRF-Token", csrf).send({ stage: "LAUNCH" });
    const landing = drafted.body.campaign.assets.find((asset) => asset.type === "LANDING_PAGE");
    await prisma.asset.update({
      where: { id: landing.id },
      data: { content: { intro: "Guaranteed admission for every guest." }, approvalStatus: "APPROVED" },
    });
    const invalid = await agent.post(`/api/campaigns/${id}/launch`).set("X-CSRF-Token", csrf);
    expect(invalid.status).toBe(422);
    expect((await prisma.campaign.findUnique({ where: { id } })).status).toBe("LAUNCH");

    await prisma.asset.deleteMany({ where: { campaignId: id, type: "REGISTRATION_FORM" } });
    const missing = await agent.post(`/api/campaigns/${id}/launch`).set("X-CSRF-Token", csrf);
    expect(missing.status).toBe(422);
  });

  it("launches once, stores the timestamp, writes an audit log, and rejects a duplicate", async () => {
    const { agent, csrf, response, id } = await readyCampaign();
    const launched = await agent.post(`/api/campaigns/${id}/launch`).set("X-CSRF-Token", csrf);
    expect(launched.status).toBe(200);
    expect(launched.body.campaign.status).toBe("LAUNCHED");
    expect(new Date(launched.body.campaign.launchedAt).getTime()).toBeGreaterThan(Date.now() - 60_000);
    const stored = await prisma.campaign.findUnique({ where: { id } });
    expect(stored.launchedAt).toBeInstanceOf(Date);
    const log = await prisma.auditLog.findFirst({ where: { action: "CAMPAIGN_LAUNCHED", campaignId: id } });
    expect(log.userId).toBe(response.body.user.id);
    expect(log.createdAt).toBeInstanceOf(Date);
    const duplicate = await agent.post(`/api/campaigns/${id}/launch`).set("X-CSRF-Token", csrf);
    expect(duplicate.status).toBe(409);
  });
});
