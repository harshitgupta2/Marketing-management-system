function clip(text, max) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, max).trimEnd();
}

function formatEventDate(value) {
  const [year, month, day] = String(value).slice(0, 10).split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function consentField() {
  return {
    name: "emailConsent",
    label: "I agree to receive emails about this event.",
    required: true,
    defaultChecked: false,
  };
}

export function buildTemplate({ brief, assetType, channel }) {
  const dateLabel = formatEventDate(brief.eventDate);
  const shared = `${brief.title} is a ${brief.eventType.toLowerCase()} for ${brief.targetAudience}. Program: ${brief.program}. ${dateLabel} at ${brief.eventTime}.`;

  if (assetType === "LANDING_PAGE") {
    return {
      headline: brief.title,
      subheading: `${brief.program} · ${brief.eventType}`,
      eventDate: dateLabel,
      eventTime: brief.eventTime,
      targetAudience: brief.targetAudience,
      intro: `Meet faculty, learn how the ${brief.program} program is taught, and ask questions about applying. This ${brief.eventType.toLowerCase()} is planned for ${brief.targetAudience}.`,
      cta: "Register for this event",
    };
  }

  if (assetType === "REGISTRATION_FORM") {
    return {
      title: `Register for ${brief.title}`,
      intro: `Save your place for the ${brief.program} ${brief.eventType.toLowerCase()} on ${dateLabel}.`,
      fields: [
        { name: "fullName", label: "Full name", type: "text", required: true },
        { name: "email", label: "Email", type: "email", required: true },
        { name: "phone", label: "Phone", type: "tel", required: false },
      ],
      consent: consentField(),
    };
  }

  if (channel === "GOOGLE_SEARCH") {
    return {
      headline: clip(`${brief.program} ${brief.eventType}`, 30),
      description: clip(`Join ${brief.title} on ${dateLabel}. For ${brief.targetAudience}.`, 90),
    };
  }

  if (channel === "LINKEDIN") {
    return {
      headline: `${brief.program} ${brief.eventType} for working professionals`,
      body: `${shared} Join us to see how the program fits around work and what the next application step looks like.`,
    };
  }

  if (channel === "META") {
    return {
      headline: brief.title,
      body: `${shared} Reserve a seat and bring your questions about the ${brief.program} program.`,
    };
  }

  if (channel === "RETARGETING") {
    return {
      headline: `Still exploring ${brief.program}?`,
      body: `You looked at Connected University recently. ${brief.title} is on ${dateLabel} at ${brief.eventTime}. It is designed for ${brief.targetAudience}.`,
    };
  }

  if (channel === "EMAIL") {
    return {
      subject: `${brief.title} — ${dateLabel}`,
      body: `Hello,\n\nYou are invited to ${brief.title}, a ${brief.eventType.toLowerCase()} for the ${brief.program} program.\n\nDate: ${dateLabel}\nTime: ${brief.eventTime}\nAudience: ${brief.targetAudience}\n\nRegister to save your place.`,
    };
  }

  return {
    headline: brief.title,
    body: `${shared} Follow along and register if you would like to attend.`,
    channelNote: "Organic social post for university-owned channels.",
  };
}
