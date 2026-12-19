import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../api/client.js";
import { Button } from "../components/ui/Button.jsx";
import { Badge, EmptyState, ErrorBanner, LoadingState } from "../components/ui/Feedback.jsx";
import { SelectField, TextField } from "../components/ui/Field.jsx";
import { formatDate, formatMoney } from "../lib/format.js";
import { STATUS_LABELS } from "../lib/options.js";

export function CampaignListPage() {
  const [filters, setFilters] = useState({ search: "", status: "", sort: "createdAt", direction: "desc", page: 1 });
  const [draftSearch, setDraftSearch] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function load(next = filters) {
    setLoading(true);
    setError("");
    api
      .get("/campaigns", { params: next })
      .then((response) => setResult(response.data))
      .catch((requestError) => setError(errorMessage(requestError, "Campaigns could not be loaded.")))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load(filters);
  }, [filters]);

  const totalPages = result ? Math.max(1, Math.ceil(result.total / result.limit)) : 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs tracking-[0.16em] text-muted uppercase">Campaigns</p>
          <h1 className="font-serif text-4xl">All plans</h1>
        </div>
        <Link to="/campaigns/new"><Button>Create campaign</Button></Link>
      </div>
      <form
        className="grid gap-3 rounded-xl border border-line bg-card p-4 md:grid-cols-4"
        onSubmit={(event) => {
          event.preventDefault();
          setFilters((current) => ({ ...current, search: draftSearch, page: 1 }));
        }}
      >
        <TextField id="search" label="Search" value={draftSearch} onChange={(event) => setDraftSearch(event.target.value)} />
        <SelectField id="status" label="Status" value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value, page: 1 }))}>
          <option value="">All statuses</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </SelectField>
        <SelectField id="sort" label="Sort" value={`${filters.sort}:${filters.direction}`} onChange={(event) => {
          const [sort, direction] = event.target.value.split(":");
          setFilters((current) => ({ ...current, sort, direction, page: 1 }));
        }}>
          <option value="createdAt:desc">Newest</option>
          <option value="createdAt:asc">Oldest</option>
          <option value="eventDate:asc">Event date</option>
          <option value="title:asc">Title</option>
        </SelectField>
        <div className="flex items-end">
          <Button type="submit" variant="secondary">Search</Button>
        </div>
      </form>
      {loading ? <LoadingState label="Loading campaigns" /> : null}
      {error ? <ErrorBanner message={error} onRetry={() => load(filters)} /> : null}
      {!loading && result?.campaigns.length === 0 ? (
        <EmptyState title="No campaigns yet" description="Briefs you save will stay here after a refresh." action={<Link to="/campaigns/new"><Button>Create campaign</Button></Link>} />
      ) : null}
      {!loading && result?.campaigns.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-line bg-card">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-line text-xs tracking-wide text-muted uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="px-4 py-3 font-medium">Program</th>
                <th className="px-4 py-3 font-medium">Event date</th>
                <th className="px-4 py-3 font-medium">Goal</th>
                <th className="px-4 py-3 font-medium">Budget</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Created</th>
              </tr>
            </thead>
            <tbody>
              {result.campaigns.map((campaign) => (
                <tr key={campaign.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3"><Link className="font-semibold text-ink" to={`/campaigns/${campaign.id}`}>{campaign.title}</Link></td>
                  <td className="px-4 py-3">{campaign.program}</td>
                  <td className="px-4 py-3">{formatDate(campaign.eventDate)}</td>
                  <td className="px-4 py-3 tabular-nums">{campaign.registrationGoal}</td>
                  <td className="px-4 py-3 tabular-nums">{formatMoney(campaign.paidBudget)}</td>
                  <td className="px-4 py-3"><Badge tone={campaign.status === "LAUNCHED" ? "success" : "neutral"}>{STATUS_LABELS[campaign.status]}</Badge></td>
                  <td className="px-4 py-3">{formatDate(campaign.createdAt)}</td>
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
            <Button variant="secondary" disabled={result.page <= 1} onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}>Previous</Button>
            <Button variant="secondary" disabled={result.page >= totalPages} onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}>Next</Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
