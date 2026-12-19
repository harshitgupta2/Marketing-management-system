import { afterEach, describe, expect, it, vi } from "vitest";
import { createCampaign, loginMarketing } from "./helpers.js";

const searched = {
  channels: [
    { channel: "GOOGLE_SEARCH", costPerRegistration: 40, suggestedBudget: 200 },
    { channel: "LINKEDIN", costPerRegistration: 50, suggestedBudget: 150 },
    { channel: "META", costPerRegistration: 25, suggestedBudget: 100 },
    { channel: "RETARGETING", costPerRegistration: 20, suggestedBudget: 30 },
    { channel: "EMAIL", costPerRegistration: 1, suggestedBudget: 20 },
    { channel: "ORGANIC_SOCIAL", costPerRegistration: 0, suggestedBudget: 0 },
  ],
};

function groqResponse(content) {
  return {
    ok: true,
    json: async () => ({ choices: [{ message: { content } }] }),
  };
}

afterEach(() => {
  delete process.env.GROQ_API_KEY;
  delete process.env.GROQ_LOOKUP_IN_TEST;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Groq channel costs", () => {
  it("scales searched costs to the campaign budget and keeps organic free", async () => {
    process.env.GROQ_API_KEY = "test-key";
    process.env.GROQ_LOOKUP_IN_TEST = "1";
    const fetchMock = vi.fn(async () => groqResponse(JSON.stringify(searched)));
    vi.stubGlobal("fetch", fetchMock);

    const { agent, csrf } = await loginMarketing();
    const response = await createCampaign(agent, csrf);
    expect(response.status).toBe(201);
    expect(response.body.costSource).toBe("groq");
    expect(response.body.warning).toBeNull();

    const request = fetchMock.mock.calls[0][1];
    const body = JSON.parse(request.body);
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(request.headers.Authorization).toBe("Bearer test-key");
    expect(body.model).toBe("openai/gpt-oss-20b");
    expect(body.tools).toEqual([{ type: "browser_search" }]);

    const byChannel = Object.fromEntries(response.body.campaign.recommendations.map((item) => [item.channel, item]));
    expect(byChannel.GOOGLE_SEARCH).toMatchObject({ budget: "180.00", costPerRegistration: "40.00", estimatedRegistrations: 4 });
    expect(byChannel.LINKEDIN).toMatchObject({ budget: "135.00", costPerRegistration: "50.00", estimatedRegistrations: 2 });
    expect(byChannel.META).toMatchObject({ budget: "90.00", costPerRegistration: "25.00", estimatedRegistrations: 3 });
    expect(byChannel.RETARGETING).toMatchObject({ budget: "27.00", costPerRegistration: "20.00", estimatedRegistrations: 1 });
    expect(byChannel.EMAIL).toMatchObject({ budget: "18.00", costPerRegistration: "1.00", estimatedRegistrations: 18 });
    expect(byChannel.ORGANIC_SOCIAL).toMatchObject({ budget: "0.00", costPerRegistration: "0.00", estimatedRegistrations: 15 });
    expect(response.body.campaign.summary.selectedPaidBudget).toBe("450.00");
    expect(response.body.campaign.summary.selectedBudget).toBe("450.00");
  });

  it("uses the fixed catalog when the key is missing and does not call Groq", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { agent, csrf } = await loginMarketing();
    const response = await createCampaign(agent, csrf);
    expect(response.body.costSource).toBe("catalog");
    expect(response.body.warning).toMatch(/no groq api key/i);
    expect(fetchMock).not.toHaveBeenCalled();
    const google = response.body.campaign.recommendations.find((item) => item.channel === "GOOGLE_SEARCH");
    expect(google.costPerRegistration).toBe("45.00");
    expect(google.budget).toBe("90.00");
  });

  it("uses the fixed catalog when Groq returns an unusable reply", async () => {
    process.env.GROQ_API_KEY = "test-key";
    process.env.GROQ_LOOKUP_IN_TEST = "1";
    vi.stubGlobal("fetch", vi.fn(async () => groqResponse("not json")));
    const { agent, csrf } = await loginMarketing();
    const response = await createCampaign(agent, csrf);
    expect(response.body.costSource).toBe("catalog");
    expect(response.body.warning).toMatch(/usable channel costs/i);
    const google = response.body.campaign.recommendations.find((item) => item.channel === "GOOGLE_SEARCH");
    expect(google.costPerRegistration).toBe("45.00");
  });

  it("uses the fixed catalog when a paid channel cost is missing", async () => {
    process.env.GROQ_API_KEY = "test-key";
    process.env.GROQ_LOOKUP_IN_TEST = "1";
    const broken = {
      channels: searched.channels.map((item) =>
        item.channel === "EMAIL" ? { ...item, costPerRegistration: 0 } : item,
      ),
    };
    vi.stubGlobal("fetch", vi.fn(async () => groqResponse(JSON.stringify(broken))));
    const { agent, csrf } = await loginMarketing();
    const response = await createCampaign(agent, csrf);
    expect(response.body.costSource).toBe("catalog");
    const email = response.body.campaign.recommendations.find((item) => item.channel === "EMAIL");
    expect(email.costPerRegistration).toBe("2.00");
    expect(response.body.campaign.summary.selectedPaidBudget).toBe("450.00");
  });
});
