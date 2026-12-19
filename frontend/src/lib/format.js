export function formatMoney(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "$0.00";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(number);
}

export function formatDate(value) {
  if (!value) return "Not set";
  const [year, month, day] = String(value).slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return "Not set";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function formatUtc(value) {
  if (!value) return "Not launched";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not launched";
  return `${new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(date)} UTC`;
}

export function validateBrief(values) {
  const errors = {};
  if (!values.eventType) errors.eventType = "Event type is required.";
  if (!values.program) errors.program = "Program is required.";
  if (!String(values.title || "").trim()) errors.title = "Event title is required.";
  else if (String(values.title).trim().length < 3) errors.title = "Event title must be at least 3 characters.";
  if (!values.eventDate) errors.eventDate = "Event date is required.";
  if (!values.eventTime) errors.eventTime = "Event time is required.";
  if (!values.targetAudience) errors.targetAudience = "Target audience is required.";
  if (values.registrationGoal === "" || values.registrationGoal === null || values.registrationGoal === undefined) {
    errors.registrationGoal = "Registration goal is required.";
  } else if (!Number.isInteger(Number(values.registrationGoal)) || Number(values.registrationGoal) < 1) {
    errors.registrationGoal = "Registration goal must be a whole number of at least 1.";
  }
  if (values.paidBudget === "" || values.paidBudget === null || values.paidBudget === undefined) {
    errors.paidBudget = "Paid marketing budget is required.";
  } else if (Number(values.paidBudget) < 0) {
    errors.paidBudget = "Budget cannot be negative.";
  }
  return errors;
}
