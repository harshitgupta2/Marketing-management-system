import { describe, expect, it } from "vitest";
import { validateAsset } from "../src/lib/safety.js";
import { createCampaign, loginMarketing } from "./helpers.js";

function google(headline, description) {
  return validateAsset({
    type: "ADVERTISEMENT",
    channel: "GOOGLE_SEARCH",
    content: { headline, description },
  });
}

describe("safety checks", () => {
  it("enforces Google character limits", () => {
    expect(google("a".repeat(30), "b".repeat(90)).valid).toBe(true);
    const longHeadline = google("a".repeat(31), "b".repeat(90));
    expect(longHeadline.valid).toBe(false);
    expect(longHeadline.errors).toContainEqual({
      rule: "GOOGLE_HEADLINE_LENGTH",
      message: "Google headline cannot exceed 30 characters.",
    });
    expect(google("a".repeat(30), "b".repeat(90)).valid).toBe(true);
    const longDescription = google("Open house", "c".repeat(91));
    expect(longDescription.valid).toBe(false);
    expect(longDescription.errors[0]).toMatchObject({ rule: "GOOGLE_DESCRIPTION_LENGTH" });
  });

  it("blocks misleading promises without flagging harmless wording", () => {
    const samples = [
      "Guaranteed admission",
      "Guaranteed acceptance",
      "We offer 100% placement",
      "Guaranteed job after graduation",
      "Guaranteed salary",
    ];
    samples.forEach((text) => {
      const result = validateAsset({ type: "LANDING_PAGE", channel: null, content: { intro: text } });
      expect(result.valid).toBe(false);
      expect(result.errors[0].rule).toBe("BANNED_PROMISE");
    });

    const harmless = validateAsset({
      type: "LANDING_PAGE",
      channel: null,
      content: { intro: "We guarantee a reply from the admissions office within two business days." },
    });
    expect(harmless.valid).toBe(true);
    expect(harmless.errors).toEqual([]);
  });

  it("requires an unchecked email consent field on the registration form", () => {
    const missing = validateAsset({
      type: "REGISTRATION_FORM",
      channel: null,
      content: { title: "Register", fields: [] },
    });
    expect(missing.valid).toBe(false);
    expect(missing.errors).toContainEqual(
      expect.objectContaining({ rule: "EMAIL_CONSENT" }),
    );

    const present = validateAsset({
      type: "REGISTRATION_FORM",
      channel: null,
      content: {
        title: "Register",
        consent: {
          name: "emailConsent",
          label: "I agree to receive emails about this event.",
          required: true,
          defaultChecked: false,
        },
      },
    });
    expect(present.valid).toBe(true);
  });

  it("returns structured errors from the validation API", async () => {
    const { agent, csrf } = await loginMarketing();
    const created = await createCampaign(agent, csrf);
    const id = created.body.campaign.id;
    const approved = await agent.post(`/api/campaigns/${id}/recommendations/approve`).set("X-CSRF-Token", csrf);
    const asset = approved.body.campaign.assets.find((item) => item.channel === "GOOGLE_SEARCH");
    await agent.patch(`/api/campaigns/${id}/assets/${asset.id}`).set("X-CSRF-Token", csrf).send({
      content: { headline: "a".repeat(31), description: "Short description" },
    });
    const response = await agent.post(`/api/campaigns/${id}/assets/${asset.id}/validate`).set("X-CSRF-Token", csrf);
    expect(response.status).toBe(200);
    expect(response.body.valid).toBe(false);
    expect(response.body.errors[0]).toEqual({
      rule: "GOOGLE_HEADLINE_LENGTH",
      message: "Google headline cannot exceed 30 characters.",
    });
  });
});
