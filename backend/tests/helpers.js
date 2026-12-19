import request from "supertest";
import app from "../src/app.js";

export const brief = {
  eventType: "Open House",
  program: "Computer Science",
  title: "Spring Computer Science Open House",
  eventDate: "2027-06-01",
  eventTime: "18:00",
  targetAudience: "High school students",
  registrationGoal: 120,
  paidBudget: 450,
};

export function readCookie(response, name) {
  const header = response.headers["set-cookie"];
  const cookies = Array.isArray(header) ? header : header ? [header] : [];
  const raw = cookies.find((item) => item.startsWith(`${name}=`));
  if (!raw) return "";
  return decodeURIComponent(raw.split(";")[0].slice(name.length + 1));
}

export async function login(email, password) {
  const agent = request.agent(app);
  const response = await agent.post("/api/auth/login").send({ email, password });
  return { agent, csrf: readCookie(response, "edmo_csrf"), response };
}

export function loginMarketing() {
  return login("maya@connected.example.edu", process.env.DEMO_MARKETING_PASSWORD);
}

export function loginAdvisor() {
  return login("sam@connected.example.edu", process.env.DEMO_ADVISOR_PASSWORD);
}

export async function createCampaign(agent, csrf, overrides = {}) {
  return agent.post("/api/campaigns").set("X-CSRF-Token", csrf).send({ ...brief, ...overrides });
}

export async function approveAllAssets(agent, csrf, campaign) {
  const approved = [];
  for (const asset of campaign.assets) {
    const response = await agent
      .post(`/api/campaigns/${campaign.id}/assets/${asset.id}/approve`)
      .set("X-CSRF-Token", csrf);
    approved.push(response);
  }
  return approved;
}

export async function moveToLaunch(agent, csrf, campaignId) {
  const safety = await agent
    .post(`/api/campaigns/${campaignId}/continue`)
    .set("X-CSRF-Token", csrf)
    .send({ stage: "SAFETY" });
  const ready = await agent
    .post(`/api/campaigns/${campaignId}/continue`)
    .set("X-CSRF-Token", csrf)
    .send({ stage: "LAUNCH" });
  return { safety, ready };
}
