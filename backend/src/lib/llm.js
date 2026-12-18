import { env } from "../config/env.js";
import { applySearchedChannelCosts, buildRecommendationDrafts } from "./channels.js";
import { buildTemplate } from "./templates.js";

const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "openai/gpt-oss-20b";

function clip(text, max) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, max).trimEnd();
}

function extractJson(text) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = fenced ? fenced[1] : text;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function requestLlmText(prompt) {
  if (!env.llmApiKey || !env.llmApiUrl) return null;
  const response = await fetch(env.llmApiUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.llmApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: env.llmModel || "gpt-4o-mini",
      temperature: 0.4,
      messages: [
        {
          role: "system",
          content: "You write university marketing copy. Reply with one JSON object only. Do not promise admission, jobs, placement, or salary.",
        },
        { role: "user", content: prompt },
      ],
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) return null;
  const payload = await response.json();
  return payload?.choices?.[0]?.message?.content || payload?.content || payload?.output || null;
}

function normalizeContent(assetType, channel, content, brief) {
  if (!content || typeof content !== "object" || Array.isArray(content)) return null;
  if (assetType === "ADVERTISEMENT" && channel === "GOOGLE_SEARCH") {
    if (typeof content.headline !== "string" || typeof content.description !== "string") return null;
    return {
      headline: clip(content.headline, 30),
      description: clip(content.description, 90),
    };
  }
  if (assetType === "REGISTRATION_FORM") {
    const template = buildTemplate({ brief, assetType, channel });
    return {
      ...template,
      title: typeof content.title === "string" ? content.title : template.title,
      intro: typeof content.intro === "string" ? content.intro : template.intro,
      fields: template.fields,
      consent: {
        name: "emailConsent",
        label: "I agree to receive emails about this event.",
        required: true,
        defaultChecked: false,
      },
    };
  }
  return content;
}

function catalogChannelCosts(paidBudget, warning) {
  return {
    drafts: buildRecommendationDrafts(paidBudget),
    costSource: "catalog",
    warning,
  };
}

function groqApiKey() {
  if (process.env.VITEST && process.env.GROQ_LOOKUP_IN_TEST !== "1") return "";
  return process.env.GROQ_API_KEY || "";
}

function channelCostPrompt(brief) {
  return [
    "Search the web for current higher-education digital advertising costs.",
    `Event: ${brief.title}`,
    `Type: ${brief.eventType}`,
    `Program: ${brief.program}`,
    `Audience: ${brief.targetAudience}`,
    `Registration goal: ${brief.registrationGoal}`,
    `Paid budget available: ${brief.paidBudget} USD`,
    "Reply with one JSON object only. Use a channels array.",
    "Each item needs channel, costPerRegistration, and suggestedBudget as USD numbers.",
    "Channel keys must be GOOGLE_SEARCH, LINKEDIN, META, RETARGETING, EMAIL, and ORGANIC_SOCIAL.",
    "The five paid suggested budgets should add up close to the paid budget.",
    "ORGANIC_SOCIAL costPerRegistration and suggestedBudget must be 0.",
  ].join("\n");
}

export async function lookupChannelCosts(brief) {
  const key = groqApiKey();
  if (!key) {
    return catalogChannelCosts(brief.paidBudget, "No Groq API key is configured. Standard channel costs were used.");
  }

  try {
    const response = await fetch(GROQ_CHAT_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        temperature: 0.2,
        reasoning_effort: "low",
        tool_choice: "required",
        tools: [{ type: "browser_search" }],
        messages: [
          {
            role: "system",
            content: "You look up current advertising costs for university events. Reply with one JSON object only.",
          },
          { role: "user", content: channelCostPrompt(brief) },
        ],
      }),
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) {
      return catalogChannelCosts(brief.paidBudget, "Groq was unavailable. Standard channel costs were used.");
    }
    const payload = await response.json();
    const text = payload?.choices?.[0]?.message?.content || "";
    const parsed = extractJson(text);
    const rows = Array.isArray(parsed) ? parsed : parsed?.channels;
    const drafts = applySearchedChannelCosts(rows, brief.paidBudget);
    if (!drafts) {
      return catalogChannelCosts(brief.paidBudget, "Groq did not return usable channel costs. Standard channel costs were used.");
    }
    return { drafts, costSource: "groq", warning: null };
  } catch {
    return catalogChannelCosts(brief.paidBudget, "Groq was unavailable. Standard channel costs were used.");
  }
}

export async function generateAssetContent({ generator, brief, assetType, channel }) {
  const template = buildTemplate({ brief, assetType, channel });
  if (generator !== "llm") {
    return { content: template, generatorUsed: "template" };
  }

  try {
    const prompt = [
      `Write JSON for a ${assetType} ${channel || ""}.`,
      `Event title: ${brief.title}`,
      `Program: ${brief.program}`,
      `Event type: ${brief.eventType}`,
      `Date: ${brief.eventDate}`,
      `Time: ${brief.eventTime}`,
      `Audience: ${brief.targetAudience}`,
      "Google Search ads need headline (max 30 characters) and description (max 90 characters).",
      "Registration forms need fields plus an unchecked required email consent label.",
    ].join("\n");
    const text = await requestLlmText(prompt);
    if (!text) {
      return {
        content: template,
        generatorUsed: "template",
        warning: "AI generation was unavailable. A template draft was used instead.",
      };
    }
    const normalized = normalizeContent(assetType, channel, extractJson(text), brief);
    if (!normalized) {
      return {
        content: template,
        generatorUsed: "template",
        warning: "AI generation was unavailable. A template draft was used instead.",
      };
    }
    return { content: normalized, generatorUsed: "llm" };
  } catch {
    return {
      content: template,
      generatorUsed: "template",
      warning: "AI generation was unavailable. A template draft was used instead.",
    };
  }
}
