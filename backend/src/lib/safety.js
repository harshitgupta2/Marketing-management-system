const BANNED_RULES = [
  {
    message: "Claims of guaranteed admission are not allowed.",
    pattern: /\bguaranteed\s+admission\b/i,
  },
  {
    message: "Claims of guaranteed acceptance are not allowed.",
    pattern: /\bguaranteed\s+acceptance\b/i,
  },
  {
    message: "Claims of guaranteed jobs are not allowed.",
    pattern: /\bguaranteed\s+jobs?\b/i,
  },
  {
    message: "Claims of guaranteed placement are not allowed.",
    pattern: /\bguaranteed\s+placement\b/i,
  },
  {
    message: "Claims of guaranteed salary are not allowed.",
    pattern: /\bguaranteed\s+salary\b/i,
  },
  {
    message: "Claims of 100% placement are not allowed.",
    pattern: /\b100\s*(%|percent)\s+placement\b/i,
  },
];

function collectText(value, bucket = []) {
  if (typeof value === "string") {
    bucket.push(value);
  } else if (Array.isArray(value)) {
    value.forEach((item) => collectText(item, bucket));
  } else if (value && typeof value === "object") {
    Object.values(value).forEach((item) => collectText(item, bucket));
  }
  return bucket;
}

function hasEmailConsent(content) {
  const consent = content?.consent;
  if (!consent || typeof consent !== "object") return false;
  const label = typeof consent.label === "string" ? consent.label : "";
  const mentionsConsent = /agree/i.test(label) && /email/i.test(label);
  return mentionsConsent && consent.required === true && consent.defaultChecked === false;
}

export function validateAsset({ type, channel, content }) {
  const errors = [];
  const text = collectText(content).join("\n");

  BANNED_RULES.forEach((rule) => {
    if (rule.pattern.test(text)) {
      errors.push({ rule: "BANNED_PROMISE", message: rule.message });
    }
  });

  if (type === "ADVERTISEMENT" && channel === "GOOGLE_SEARCH") {
    const headline = content?.headline;
    const description = content?.description;
    if (typeof headline !== "string" || headline.length > 30) {
      errors.push({
        rule: "GOOGLE_HEADLINE_LENGTH",
        message: "Google headline cannot exceed 30 characters.",
      });
    }
    if (typeof description !== "string" || description.length > 90) {
      errors.push({
        rule: "GOOGLE_DESCRIPTION_LENGTH",
        message: "Google description cannot exceed 90 characters.",
      });
    }
  }

  if (type === "REGISTRATION_FORM" && !hasEmailConsent(content)) {
    errors.push({
      rule: "EMAIL_CONSENT",
      message: "The registration form must include a required email consent checkbox that defaults to unchecked.",
    });
  }

  return { valid: errors.length === 0, errors };
}

export function missingRequiredAssets(selectedRecommendations, assets) {
  const missing = [];
  selectedRecommendations.forEach((recommendation) => {
    const found = assets.some(
      (asset) => asset.type === "ADVERTISEMENT" && asset.channel === recommendation.channel,
    );
    if (!found) missing.push({ type: "ADVERTISEMENT", channel: recommendation.channel });
  });
  if (!assets.some((asset) => asset.type === "LANDING_PAGE")) {
    missing.push({ type: "LANDING_PAGE" });
  }
  if (!assets.some((asset) => asset.type === "REGISTRATION_FORM")) {
    missing.push({ type: "REGISTRATION_FORM" });
  }
  return missing;
}
