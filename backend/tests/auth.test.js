import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { createCampaign, login, loginAdvisor, loginMarketing } from "./helpers.js";

describe("authentication and authorization", () => {
  it("lets the marketing user log in", async () => {
    const { response } = await loginMarketing();
    expect(response.status).toBe(200);
    expect(response.body.user.role).toBe("MARKETING_USER");
    expect(response.body.user.passwordHash).toBeUndefined();
    expect(response.headers["set-cookie"].join(";")).toMatch(/edmo_session=/);
    expect(response.headers["set-cookie"].join(";")).toMatch(/HttpOnly/i);
  });

  it("rejects invalid credentials", async () => {
    const wrongPassword = await login("maya@connected.example.edu", "not-the-password");
    const wrongEmail = await login("missing@connected.example.edu", "not-the-password");
    expect(wrongPassword.response.status).toBe(401);
    expect(wrongEmail.response.status).toBe(401);
  });

  it("returns 401 when authentication is missing", async () => {
    const response = await request(app).get("/api/campaigns");
    expect(response.status).toBe(401);
  });

  it("lets the marketing user open campaign APIs", async () => {
    const { agent } = await loginMarketing();
    const response = await agent.get("/api/campaigns");
    expect(response.status).toBe(200);
  });

  it("returns 403 for the admissions advisor", async () => {
    const { agent } = await loginAdvisor();
    const response = await agent.get("/api/campaigns");
    expect(response.status).toBe(403);
  });

  it("stops the advisor from creating campaigns, approving assets, launching, or reading logs", async () => {
    const { agent, csrf } = await loginAdvisor();
    const created = await createCampaign(agent, csrf);
    const approved = await agent.post("/api/campaigns/unknown/assets/unknown/approve").set("X-CSRF-Token", csrf);
    const launched = await agent.post("/api/campaigns/unknown/launch").set("X-CSRF-Token", csrf);
    const logs = await agent.get("/api/audit-logs");
    expect(created.status).toBe(403);
    expect(approved.status).toBe(403);
    expect(launched.status).toBe(403);
    expect(logs.status).toBe(403);
  });

  it("invalidates the session on logout", async () => {
    const { agent, csrf, response } = await loginMarketing();
    const loggedOut = await agent.post("/api/auth/logout").set("X-CSRF-Token", csrf);
    expect(loggedOut.status).toBe(200);
    const me = await agent.get("/api/auth/me");
    expect(me.status).toBe(401);
    const session = response.headers["set-cookie"].find((cookie) => cookie.startsWith("edmo_session="));
    const replay = await request(app).get("/api/auth/me").set("Cookie", session.split(";")[0]);
    expect(replay.status).toBe(401);
  });
});
