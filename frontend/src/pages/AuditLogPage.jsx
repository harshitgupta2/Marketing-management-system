import { useEffect, useState } from "react";
import { api, errorMessage } from "../api/client.js";
import { Button } from "../components/ui/Button.jsx";
import { EmptyState, ErrorBanner, LoadingState } from "../components/ui/Feedback.jsx";
import { SelectField, TextField } from "../components/ui/Field.jsx";
import { formatUtc } from "../lib/format.js";
import { ACTION_LABELS } from "../lib/options.js";

const initialFilters = { search: "", userId: "", action: "", campaignId: "", from: "", to: "", page: 1 };

export function AuditLogPage() {
  const [filters, setFilters] = useState(initialFilters);
  const [draftSearch, setDraftSearch] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function load(next = filters) {
    setLoading(true);
    setError("");
    api.get("/audit-logs", { params: next })
      .then((response) => setResult(response.data))
      .catch((requestError) => setError(errorMessage(requestError, "Audit logs could not be loaded.")))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load(filters);
  }, [filters]);

  const totalPages = result ? Math.max(1, Math.ceil(result.total / result.limit)) : 1;

  function update(patch) {
    setFilters((current) => ({ ...current, ...patch, page: patch.page || 1 }));
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs tracking-[0.16em] text-muted uppercase">Records</p>
        <h1 className="font-serif text-4xl">Audit logs</h1>
      </div>
      <form
        className="grid gap-3 rounded-xl border border-line bg-card p-4 md:grid-cols-3"
        onSubmit={(event) => {
          event.preventDefault();
          update({ search: draftSearch });
        }}
      >
        <TextField id="audit-search" label="Search" value={draftSearch} onChange={(event) => setDraftSearch(event.target.value)} />
        <SelectField id="audit-user" label="User" value={filters.userId} onChange={(event) => update({ userId: event.target.value })}>
          <option value="">All users</option>
          {result?.users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
        </SelectField>
        <SelectField id="audit-action" label="Action" value={filters.action} onChange={(event) => update({ action: event.target.value })}>
          <option value="">All actions</option>
          {(result?.actions || Object.keys(ACTION_LABELS)).map((action) => (
            <option key={action} value={action}>{ACTION_LABELS[action] || action}</option>
          ))}
        </SelectField>
        <SelectField id="audit-campaign" label="Campaign" value={filters.campaignId} onChange={(event) => update({ campaignId: event.target.value })}>
          <option value="">All campaigns</option>
          {result?.campaigns.map((campaign) => <option key={campaign.id} value={campaign.id}>{campaign.title}</option>)}
        </SelectField>
        <TextField id="audit-from" label="From" type="date" value={filters.from} onChange={(event) => update({ from: event.target.value })} />
        <TextField id="audit-to" label="To" type="date" value={filters.to} onChange={(event) => update({ to: event.target.value })} />
        <div className="flex items-end">
          <Button type="submit" variant="secondary">Apply search</Button>
        </div>
      </form>
      {loading ? <LoadingState label="Loading audit logs" /> : null}
      {error ? <ErrorBanner message={error} onRetry={() => load(filters)} /> : null}
      {!loading && result?.logs.length === 0 ? <EmptyState title="No activity yet" description="Creates, edits, approvals, and launches will be listed here." /> : null}
      {!loading && result?.logs.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-line bg-card">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-line text-xs tracking-wide text-muted uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">When</th>
                <th className="px-4 py-3 font-medium">User</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Item</th>
                <th className="px-4 py-3 font-medium">Campaign</th>
                <th className="px-4 py-3 font-medium">Changes</th>
              </tr>
            </thead>
            <tbody>
              {result.logs.map((log) => (
                <tr key={log.id} className="border-b border-line align-top last:border-0">
                  <td className="px-4 py-3 whitespace-nowrap">{formatUtc(log.createdAt)}</td>
                  <td className="px-4 py-3">{log.user?.name}<span className="block text-xs text-muted">{log.user?.email}</span></td>
                  <td className="px-4 py-3">{ACTION_LABELS[log.action] || log.action}</td>
                  <td className="px-4 py-3">{log.itemType}</td>
                  <td className="px-4 py-3">{log.campaign?.title || "—"}</td>
                  <td className="px-4 py-3">
                    {log.previousValue || log.newValue ? (
                      <details>
                        <summary className="cursor-pointer text-accent">View values</summary>
                        <pre className="mt-2 max-w-sm overflow-x-auto text-xs whitespace-pre-wrap text-muted">{JSON.stringify({ previous: log.previousValue, next: log.newValue }, null, 2)}</pre>
                      </details>
                    ) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {result && result.total > result.limit ? (
        <div className="flex items-center justify-between text-sm">
          <p className="text-muted">Page {result.page} of {totalPages}</p>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={result.page <= 1} onClick={() => update({ ...filters, page: result.page - 1 })}>Previous</Button>
            <Button variant="secondary" disabled={result.page >= totalPages} onClick={() => update({ ...filters, page: result.page + 1 })}>Next</Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
