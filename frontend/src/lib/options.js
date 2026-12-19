export const EVENT_TYPES = ["Open House", "Webinar", "Campus Tour", "Info Session", "Workshop"];

export const PROGRAMS = [
  "Computer Science",
  "Business Administration",
  "Data Science",
  "Nursing",
  "Education",
  "Engineering",
  "MBA",
];

export const AUDIENCES = [
  "High school students",
  "Undergraduate prospects",
  "Working professionals",
  "Parents and families",
  "International students",
];

export const STATUS_LABELS = {
  BRIEF: "Brief",
  RECOMMENDATIONS: "Recommendations",
  DRAFTS: "Drafts",
  SAFETY: "Safety checks",
  LAUNCH: "Ready to launch",
  LAUNCHED: "Launched",
};

export const ACTION_LABELS = {
  CAMPAIGN_CREATED: "Campaign created",
  BRIEF_UPDATED: "Brief updated",
  BUDGET_CHANGED: "Budget changed",
  CHANNEL_SELECTION_CHANGED: "Channel selection changed",
  RECOMMENDATIONS_APPROVED: "Recommendations approved",
  ASSET_CREATED: "Asset created",
  ASSET_EDITED: "Asset edited",
  ASSET_REGENERATED: "Asset regenerated",
  SAFETY_VALIDATION_FAILED: "Safety check failed",
  ASSET_APPROVED: "Asset approved",
  CAMPAIGN_LAUNCHED: "Campaign launched",
};

export const emptyBrief = {
  eventType: "",
  program: "",
  title: "",
  eventDate: "",
  eventTime: "",
  targetAudience: "",
  registrationGoal: "",
  paidBudget: "",
};
