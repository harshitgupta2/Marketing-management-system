import { centsToDecimalString, money, toCents } from "./money.js";

export const CHANNELS = [
  {
    key: "GOOGLE_SEARCH",
    name: "Google Search",
    costPerRegistration: 45,
    reason: "Targets users actively searching for university degrees.",
    audience: "Prospective students searching for university degrees",
    paid: true,
  },
  {
    key: "LINKEDIN",
    name: "LinkedIn",
    costPerRegistration: 55,
    reason: "Suitable for working professionals and postgraduate programs.",
    audience: "Working professionals and postgraduate prospects",
    paid: true,
  },
  {
    key: "META",
    name: "Meta (Facebook/Instagram)",
    costPerRegistration: 28,
    reason: "Provides broad awareness at a lower cost.",
    audience: "Broad prospective student audiences",
    paid: true,
  },
  {
    key: "RETARGETING",
    name: "Retargeting",
    costPerRegistration: 18,
    reason: "Re-engages previous website visitors.",
    audience: "People who already visited the university website",
    paid: true,
  },
  {
    key: "EMAIL",
    name: "Email",
    costPerRegistration: 2,
    reason: "Targets existing university inquiry lists.",
    audience: "Existing inquiry and mailing lists",
    paid: true,
  },
  {
    key: "ORGANIC_SOCIAL",
    name: "Organic Social",
    costPerRegistration: 0,
    reason: "Uses free university social media posts.",
    audience: "Current followers of university social channels",
    paid: false,
    fixedEstimate: 15,
  },
];

export function getChannel(key) {
  return CHANNELS.find((channel) => channel.key === key) || null;
}

export function channelIndex(key) {
  const index = CHANNELS.findIndex((channel) => channel.key === key);
  return index === -1 ? CHANNELS.length : index;
}

export function estimateFromCost(budget, costPerRegistration, fixedEstimate) {
  if (fixedEstimate != null) return fixedEstimate;
  const cost = Number(costPerRegistration);
  const amount = Number(budget);
  if (!Number.isFinite(cost) || !Number.isFinite(amount) || cost <= 0) return 0;
  return Math.floor(amount / cost);
}

export function estimateRegistrations(channelKey, budget, costPerRegistration) {
  const channel = getChannel(channelKey);
  if (!channel) return 0;
  const cost = costPerRegistration == null ? channel.costPerRegistration : costPerRegistration;
  return estimateFromCost(budget, cost, channel.fixedEstimate);
}

const CHANNEL_ALIASES = new Map([
  ["GOOGLE_SEARCH", "GOOGLE_SEARCH"],
  ["GOOGLE SEARCH", "GOOGLE_SEARCH"],
  ["LINKEDIN", "LINKEDIN"],
  ["META", "META"],
  ["META (FACEBOOK/INSTAGRAM)", "META"],
  ["FACEBOOK", "META"],
  ["INSTAGRAM", "META"],
  ["RETARGETING", "RETARGETING"],
  ["EMAIL", "EMAIL"],
  ["ORGANIC_SOCIAL", "ORGANIC_SOCIAL"],
  ["ORGANIC SOCIAL", "ORGANIC_SOCIAL"],
]);

function channelKeyFrom(value) {
  return CHANNEL_ALIASES.get(String(value || "").trim().toUpperCase()) || null;
}

function parseAmount(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const number = Number(value.replace(/[$,\s]/g, ""));
    return Number.isFinite(number) ? number : null;
  }
  return null;
}

export function applySearchedChannelCosts(searched, paidBudget) {
  if (!Array.isArray(searched)) return null;
  const byChannel = new Map();
  for (const item of searched) {
    const key = channelKeyFrom(item?.channel);
    if (!key || byChannel.has(key)) return null;
    const costPerRegistration = parseAmount(item.costPerRegistration);
    const suggestedBudget = parseAmount(item.suggestedBudget);
    if (costPerRegistration === null || suggestedBudget === null) return null;
    byChannel.set(key, { costPerRegistration, suggestedBudget });
  }
  if (byChannel.size !== CHANNELS.length) return null;

  for (const channel of CHANNELS) {
    const item = byChannel.get(channel.key);
    if (item.suggestedBudget < 0 || item.costPerRegistration < 0) return null;
    if (channel.paid && item.costPerRegistration <= 0) return null;
  }

  const target = toCents(paidBudget);
  if (target === null || target < 0) return null;
  const paid = CHANNELS.filter((channel) => channel.paid);
  const suggestedTotal = paid.reduce((sum, channel) => sum + toCents(byChannel.get(channel.key).suggestedBudget), 0);
  const budgets = new Map();

  if (suggestedTotal === 0) {
    for (const draft of buildRecommendationDrafts(paidBudget)) budgets.set(draft.channel, draft.budget);
  } else {
    let assigned = 0;
    paid.forEach((channel, index) => {
      const suggested = toCents(byChannel.get(channel.key).suggestedBudget);
      const cents = index === paid.length - 1 ? target - assigned : Math.floor((suggested * target) / suggestedTotal);
      assigned += cents;
      budgets.set(channel.key, centsToDecimalString(Math.max(cents, 0)));
    });
    if (assigned !== target) return null;
  }

  return CHANNELS.map((channel) => {
    if (!channel.paid) {
      return {
        channel: channel.key,
        budget: "0.00",
        costPerRegistration: "0.00",
        estimatedRegistrations: 15,
        selected: true,
      };
    }
    const budget = budgets.get(channel.key);
    const costPerRegistration = money(byChannel.get(channel.key).costPerRegistration);
    return {
      channel: channel.key,
      budget,
      costPerRegistration,
      estimatedRegistrations: estimateFromCost(budget, costPerRegistration),
      selected: true,
    };
  });
}

export function buildRecommendationDrafts(paidBudget) {
  const totalCents = toCents(paidBudget);
  const paidChannels = CHANNELS.filter((channel) => channel.paid);
  const base = Math.floor(totalCents / paidChannels.length);
  let remainder = totalCents - base * paidChannels.length;
  const budgets = new Map();

  paidChannels.forEach((channel) => {
    const extra = remainder > 0 ? 1 : 0;
    remainder -= extra;
    budgets.set(channel.key, base + extra);
  });

  return CHANNELS.map((channel) => {
    const budget = centsToDecimalString(budgets.get(channel.key) ?? 0);
    return {
      channel: channel.key,
      budget,
      costPerRegistration: money(channel.costPerRegistration),
      estimatedRegistrations: estimateRegistrations(channel.key, budget),
      selected: true,
    };
  });
}

export function selectedPaidCents(items) {
  return items.reduce((sum, item) => {
    const channel = getChannel(item.channel);
    if (!item.selected || !channel?.paid) return sum;
    return sum + toCents(item.budget);
  }, 0);
}

export function summarizeRecommendations(items, paidBudget) {
  const selected = items.filter((item) => item.selected);
  const selectedCents = selected.reduce((sum, item) => sum + toCents(item.budget), 0);
  const paidCents = selectedPaidCents(items);
  const campaignCents = toCents(paidBudget);
  return {
    selectedBudget: centsToDecimalString(selectedCents),
    selectedPaidBudget: centsToDecimalString(paidCents),
    paidBudget: centsToDecimalString(campaignCents),
    remainingPaidBudget: centsToDecimalString(campaignCents - paidCents),
    estimatedRegistrations: selected.reduce((sum, item) => sum + item.estimatedRegistrations, 0),
  };
}
