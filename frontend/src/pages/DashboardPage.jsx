import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../api/client.js";
import { Button } from "../components/ui/Button.jsx";
import { Badge, EmptyState, ErrorBanner, LoadingState } from "../components/ui/Feedback.jsx";
import { formatDate, formatMoney, formatUtc } from "../lib/format.js";
import { ACTION_LABELS, STATUS_LABELS } from "../lib/options.js";

export function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  function load() {
    setLoading(true);
    setError("");
    api
      .get("/dashboard")
      .then((response) => setData(response.data))
      .catch((requestError) => setError(errorMessage(requestError, "The dashboard could not be loaded.")))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingState label="Loading dashboard" />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;
  if (!data) return null;

  const cards = [
    ["Total campaigns", data.stats.totalCampaigns],
    ["Active campaigns", data.stats.activeCampaigns],
    ["Draft campaigns", data.stats.draftCampaigns],
    ["Launched campaigns", data.stats.launchedCampaigns],
    ["Total marketing budget", formatMoney(data.stats.totalBudget)],
    ["Estimated registrations", data.stats.totalEstimatedRegistrations],
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs tracking-[0.16em] text-muted uppercase">Overview</p>
          <h1 className="font-serif text-4xl text-ink">Marketing desk</h1>
        </div>
        <Link to="/campaigns/new"><Button>Create campaign</Button></Link>
      </div>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(([label, value]) => (
          <article key={label} className="rounded-xl border border-line bg-card px-4 py-4">
            <p className="text-xs tracking-wide text-muted uppercase">{label}</p>
            <p className="mt-2 font-serif text-3xl tabular-nums text-ink">{value}</p>
          </article>
        ))}
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-card p-4">
          <h2 className="font-serif text-2xl">Recent campaigns</h2>
          {data.recentCampaigns.length === 0 ? (
            <div className="mt-4">
              <EmptyState title="No campaigns yet" description="Create the first event brief to start a plan." />
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {data.recentCampaigns.map((campaign) => (
                <li key={campaign.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <Link to={`/campaigns/${campaign.id}`} className="font-semibold text-ink">{campaign.title}</Link>
                    <p className="text-sm text-muted">{campaign.program} · {formatDate(campaign.eventDate)}</p>
                  </div>
                  <Badge>{STATUS_LABELS[campaign.status]}</Badge>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="rounded-xl border border-line bg-card p-4">
          <h2 className="font-serif text-2xl">Recent activity</h2>
          {data.recentActivities.length === 0 ? (
            <p className="mt-4 text-sm text-muted">Activity will appear here after the first brief is saved.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {data.recentActivities.map((activity) => (
                <li key={activity.id} className="text-sm">
                  <p className="font-medium text-ink">{ACTION_LABELS[activity.action] || activity.action}</p>
                  <p className="text-muted">{activity.user?.name} · {formatUtc(activity.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
