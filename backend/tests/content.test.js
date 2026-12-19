import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { buildTemplate } from "../src/lib/templates.js";
import { validateAsset } from "../src/lib/safety.js";
import { generateAssetContent } from "../src/lib/llm.js";
import { brief, createCampaign, loginMarketing } from "./helpers.js";

describe("content generation", () => {
  it("builds template assets offline and only for selected channels", async () => {
    const generated = await generateAssetContent({
      generator: "llm",
      brief,
      assetType: "ADVERTISEMENT",
      channel: "GOOGLE_SEARCH",
    });
    expect(generated.generatorUsed).toBe("template");
    expect(generated.content.headline.length).toBeLessThanOrEqual(30);

    const { agent, csrf } = await loginMarketing();
    const created = await createCampaign(agent, csrf);
    const id = created.body.campaign.id;
    const channels = created.body.campaign.recommendations.map((item) => ({
      channel: item.channel,
      budget: Number(item.budget),
      selected: item.channel !== "LINKEDIN" && item.channel !== "EMAIL",
    }));
    await agent.patch(`/api/campaigns/${id}/recommendations`).set("X-CSRF-Token", csrf).send({ channels });
    const approved = await agent.post(`/api/campaigns/${id}/recommendations/approve`).set("X-CSRF-Token", csrf);
    expect(approved.status).toBe(200);
    const assets = approved.body.campaign.assets;
    const ads = assets.filter((asset) => asset.type === "ADVERTISEMENT");
    expect(ads.map((asset) => asset.channel).sort()).toEqual(["GOOGLE_SEARCH", "META", "ORGANIC_SOCIAL", "RETARGETING"]);
    expect(assets.filter((asset) => asset.type === "LANDING_PAGE")).toHaveLength(1);
    expect(assets.filter((asset) => asset.type === "REGISTRATION_FORM")).toHaveLength(1);
    expect(ads.find((asset) => asset.channel === "GOOGLE_SEARCH").content.headline).toBeTruthy();
    expect(ads.find((asset) => asset.channel === "META").content.body).toMatch(/Computer Science/);
    expect(ads.find((asset) => asset.channel === "RETARGETING").content.body).toMatch(/Spring Computer Science Open House/);
    expect(ads.find((asset) => asset.channel === "ORGANIC_SOCIAL").content.body).toMatch(/High school students/);
    expect(assets.find((asset) => asset.type === "LANDING_PAGE").content.headline).toBe(brief.title);
    expect(assets.find((asset) => asset.type === "REGISTRATION_FORM").content.consent.required).toBe(true);
    expect(await prisma.asset.count({ where: { campaignId: id } })).toBe(assets.length);

    const google = buildTemplate({ brief, assetType: "ADVERTISEMENT", channel: "GOOGLE_SEARCH" });
    expect(validateAsset({ type: "ADVERTISEMENT", channel: "GOOGLE_SEARCH", content: google }).valid).toBe(true);
    for (const channel of ["LINKEDIN", "META", "RETARGETING", "EMAIL", "ORGANIC_SOCIAL"]) {
      const content = buildTemplate({ brief, assetType: "ADVERTISEMENT", channel });
      expect(content.headline || content.subject || content.body).toBeTruthy();
    }
  });

  it("saves edits and clears approval when an asset is regenerated", async () => {
    const { agent, csrf } = await loginMarketing();
    const created = await createCampaign(agent, csrf);
    const id = created.body.campaign.id;
    const approvedPlan = await agent.post(`/api/campaigns/${id}/recommendations/approve`).set("X-CSRF-Token", csrf);
    const asset = approvedPlan.body.campaign.assets.find((item) => item.channel === "LINKEDIN");
    const approved = await agent.post(`/api/campaigns/${id}/assets/${asset.id}/approve`).set("X-CSRF-Token", csrf);
    expect(approved.status).toBe(200);

    const edited = await agent
      .patch(`/api/campaigns/${id}/assets/${asset.id}`)
      .set("X-CSRF-Token", csrf)
      .send({ content: { ...asset.content, body: "Updated LinkedIn copy for the open house." } });
    expect(edited.status).toBe(200);
    expect(edited.body.asset.content.body).toMatch(/Updated LinkedIn copy/);
    expect(edited.body.asset.approvalStatus).toBe("PENDING");

    const reapproved = await agent.post(`/api/campaigns/${id}/assets/${asset.id}/approve`).set("X-CSRF-Token", csrf);
    expect(reapproved.status).toBe(200);
    const regenerated = await agent
      .post(`/api/campaigns/${id}/assets/${asset.id}/regenerate`)
      .set("X-CSRF-Token", csrf)
      .send({ generator: "template" });
    expect(regenerated.status).toBe(200);
    expect(regenerated.body.asset.approvalStatus).toBe("PENDING");
    expect(regenerated.body.asset.approvedBy).toBeNull();
    const stored = await prisma.asset.findUnique({ where: { id: asset.id } });
    expect(stored.approvalStatus).toBe("PENDING");
  });
});
