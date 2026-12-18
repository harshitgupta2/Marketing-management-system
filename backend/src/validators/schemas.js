import { z } from "zod";
import { AUDIENCES, EVENT_TYPES, PROGRAMS } from "../lib/options.js";
import { CHANNELS } from "../lib/channels.js";

const channelKeys = CHANNELS.map((channel) => channel.key);

function isRealDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function todayUtc() {
  return new Date().toISOString().slice(0, 10);
}

const briefFields = {
  eventType: z.enum(EVENT_TYPES, { errorMap: () => ({ message: "Select a valid event type." }) }),
  program: z.enum(PROGRAMS, { errorMap: () => ({ message: "Select a valid program." }) }),
  title: z.string().trim().min(3, "Event title must be at least 3 characters.").max(140, "Event title is too long."),
  eventDate: z
    .string()
    .refine(isRealDate, "Enter a valid event date.")
    .refine((value) => value >= todayUtc(), "Event date cannot be in the past."),
  eventTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid event time."),
  targetAudience: z.enum(AUDIENCES, { errorMap: () => ({ message: "Select a valid target audience." }) }),
  registrationGoal: z
    .number({ invalid_type_error: "Registration goal must be a whole number greater than zero." })
    .int("Registration goal must be a whole number greater than zero.")
    .positive("Registration goal must be a whole number greater than zero."),
  paidBudget: z
    .number({ invalid_type_error: "Enter a paid marketing budget." })
    .min(0, "Paid marketing budget cannot be negative.")
    .max(99999999.99, "Paid marketing budget is too large."),
};

export const briefSchema = z.object({
  body: z.object(briefFields),
});

export const listCampaignsSchema = z.object({
  query: z.object({
    search: z.string().trim().max(120).optional().default(""),
    status: z.enum(["", "BRIEF", "RECOMMENDATIONS", "DRAFTS", "SAFETY", "LAUNCH", "LAUNCHED"]).optional().default(""),
    sort: z.enum(["createdAt", "eventDate", "title", "status"]).optional().default("createdAt"),
    direction: z.enum(["asc", "desc"]).optional().default("desc"),
    page: z.preprocess(
      (value) => (value === undefined || value === "" ? 1 : value),
      z.coerce.number().int().positive().max(10000),
    ),
    limit: z.preprocess(
      (value) => (value === undefined || value === "" ? 10 : value),
      z.coerce.number().int().min(1).max(50),
    ),
  }),
});

export const updateRecommendationsSchema = z.object({
  body: z.object({
    channels: z
      .array(
        z.object({
          channel: z.enum(channelKeys),
          budget: z.number().min(0, "Channel budget cannot be negative.").max(99999999.99),
          selected: z.boolean(),
        }),
      )
      .length(channelKeys.length, "All six channels must be included."),
  }).superRefine((value, context) => {
    const keys = value.channels.map((item) => item.channel);
    if (new Set(keys).size !== keys.length) {
      context.addIssue({ code: "custom", message: "Each channel can only be included once.", path: ["channels"] });
    }
  }),
});

export const continueSchema = z.object({
  body: z.object({
    stage: z.enum(["SAFETY", "LAUNCH"]),
  }),
});

export const updateAssetSchema = z.object({
  body: z.object({
    content: z.record(z.any()),
  }),
});

export const regenerateSchema = z.object({
  body: z.object({
    generator: z.enum(["template", "llm"]).optional().default("template"),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email("Enter a valid email address."),
    password: z.string().min(1, "Password is required."),
  }),
});

export const auditQuerySchema = z.object({
  query: z.object({
    search: z.string().trim().max(120).optional().default(""),
    userId: z.string().trim().optional().default(""),
    action: z.string().trim().optional().default(""),
    campaignId: z.string().trim().optional().default(""),
    from: z.string().optional().default(""),
    to: z.string().optional().default(""),
    page: z.preprocess(
      (value) => (value === undefined || value === "" ? 1 : value),
      z.coerce.number().int().positive().max(10000),
    ),
    limit: z.preprocess(
      (value) => (value === undefined || value === "" ? 10 : value),
      z.coerce.number().int().min(1).max(50),
    ),
  }),
});
