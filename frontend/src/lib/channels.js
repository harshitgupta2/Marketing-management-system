export function estimateRegistrations(channel, budget, costPerRegistration) {
  if (channel === "ORGANIC_SOCIAL") return 15;
  const cost = Number(costPerRegistration);
  const amount = Number(budget);
  if (!Number.isFinite(cost) || !Number.isFinite(amount) || cost <= 0) return 0;
  return Math.floor(amount / cost);
}
