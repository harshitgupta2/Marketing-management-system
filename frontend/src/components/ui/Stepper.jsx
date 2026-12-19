const STEPS = [
  { key: "BRIEF", label: "Brief" },
  { key: "RECOMMENDATIONS", label: "Recommendations" },
  { key: "DRAFTS", label: "Drafts" },
  { key: "SAFETY", label: "Safety checks" },
  { key: "LAUNCH", label: "Launch" },
];

export function stepState(status, stepKey) {
  const currentKey = status === "LAUNCHED" ? "LAUNCH" : status;
  const currentIndex = STEPS.findIndex((step) => step.key === currentKey);
  const stepIndex = STEPS.findIndex((step) => step.key === stepKey);
  if (status === "LAUNCHED" || stepIndex < currentIndex) return "complete";
  if (stepIndex === currentIndex) return "current";
  return "locked";
}

export function WorkflowStepper({ status, activeStep, onSelect }) {
  return (
    <ol className="grid gap-2 sm:grid-cols-5">
      {STEPS.map((step, index) => {
        const state = stepState(status, step.key);
        const locked = state === "locked";
        return (
          <li key={step.key}>
            <button
              type="button"
              disabled={locked}
              aria-current={activeStep === step.key ? "step" : undefined}
              onClick={() => onSelect(step.key)}
              className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm ${
                activeStep === step.key ? "border-accent bg-accent-soft" : "border-line bg-card"
              } disabled:cursor-not-allowed disabled:opacity-60`}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line text-xs font-semibold">
                {state === "complete" ? "✓" : index + 1}
              </span>
              <span>
                <span className="block font-semibold text-ink">{step.label}</span>
                <span className="block text-xs text-muted">
                  {state === "complete" ? "Complete" : state === "current" ? "Current" : "Locked"}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export { STEPS };
