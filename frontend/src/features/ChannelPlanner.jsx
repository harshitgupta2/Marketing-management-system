import { useEffect, useState } from "react";
import { Button } from "../components/ui/Button.jsx";
import { estimateRegistrations } from "../lib/channels.js";
import { formatMoney } from "../lib/format.js";

export function RegistrationEstimate({ channel, channelName, budget, costPerRegistration }) {
  const amount = Number(budget);
  const estimate = Number.isFinite(amount) && amount >= 0 ? estimateRegistrations(channel, amount, costPerRegistration) : "—";
  return (
    <p className="text-sm text-muted">
      Estimated registrations{" "}
      <span className="font-semibold text-ink" aria-label={`${channelName} estimated registrations`}>
        {estimate}
      </span>
    </p>
  );
}

export function ChannelPlanner({ channels, paidBudget, onSave, saving, readOnly }) {
  const [rows, setRows] = useState(channels);

  useEffect(() => {
    setRows(channels);
  }, [channels]);

  const selectedPaid = rows.reduce((sum, row) => {
    if (!row.selected || !row.paid) return sum;
    const amount = Number(row.budget);
    return sum + (Number.isFinite(amount) && amount >= 0 ? amount : 0);
  }, 0);
  const selectedBudget = rows.reduce((sum, row) => {
    if (!row.selected) return sum;
    const amount = Number(row.budget);
    return sum + (Number.isFinite(amount) && amount >= 0 ? amount : 0);
  }, 0);
  const estimated = rows.reduce((sum, row) => {
    if (!row.selected) return sum;
    const amount = Number(row.budget);
    if (!Number.isFinite(amount) || amount < 0) return sum;
    return sum + estimateRegistrations(row.channel, amount, row.costPerRegistration);
  }, 0);
  const overBudget = selectedPaid - Number(paidBudget) > 0.001;

  function updateRow(channel, patch) {
    setRows((current) => current.map((row) => (row.channel === channel ? { ...row, ...patch } : row)));
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 lg:grid-cols-2">
        {rows.map((row) => (
          <article key={row.channel} className="rounded-xl border border-line bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold text-ink">{row.channelName}</h3>
                <p className="mt-1 text-sm text-muted">{row.audience}</p>
              </div>
              <span className="rounded-full bg-accent-soft px-2 py-1 text-xs font-semibold">
                {row.paid ? "Paid" : "Organic"}
              </span>
            </div>
            <p className="mt-3 text-sm text-ink">{row.reason}</p>
            <p className="mt-2 text-xs text-muted">Cost per registration {formatMoney(row.costPerRegistration)}</p>
            <label className="mt-4 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={row.selected}
                disabled={readOnly}
                onChange={(event) => updateRow(row.channel, { selected: event.target.checked })}
              />
              Include this channel
            </label>
            <div className="mt-3">
              <label htmlFor={`budget-${row.channel}`} className="mb-1.5 block text-sm font-medium">
                {row.channelName} budget
              </label>
              <input
                id={`budget-${row.channel}`}
                type="number"
                min="0"
                step="0.01"
                disabled={readOnly}
                value={row.budget}
                onChange={(event) => updateRow(row.channel, { budget: event.target.value })}
                className="w-full rounded-lg border border-line bg-card px-3 py-2 text-sm"
              />
            </div>
            <div className="mt-3">
              <RegistrationEstimate channel={row.channel} channelName={row.channelName} budget={row.budget} costPerRegistration={row.costPerRegistration} />
            </div>
          </article>
        ))}
      </div>
      <div className="rounded-xl border border-line bg-card p-4">
        <div className="flex flex-wrap gap-6 text-sm">
          <p>Selected budget <strong className="text-ink">{formatMoney(selectedBudget)}</strong></p>
          <p>Estimated registrations <strong className="text-ink">{estimated}</strong></p>
          <p>Campaign paid budget <strong className="text-ink">{formatMoney(paidBudget)}</strong></p>
        </div>
        {overBudget ? (
          <p role="alert" className="mt-3 text-sm text-danger">
            Selected paid budgets exceed the campaign budget.
          </p>
        ) : null}
        {readOnly ? <p className="mt-3 text-sm text-muted">This plan is locked because it has already been approved.</p> : null}
        {!readOnly ? (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="button" variant="secondary" disabled={saving || overBudget} onClick={() => onSave(rows, false)}>
              {saving ? "Saving" : "Save budgets"}
            </Button>
            <Button type="button" disabled={saving || overBudget} onClick={() => onSave(rows, true)}>
              Approve plan
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
