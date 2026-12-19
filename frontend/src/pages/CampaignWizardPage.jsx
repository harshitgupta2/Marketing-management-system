import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, errorMessage } from "../api/client.js";
import { Button } from "../components/ui/Button.jsx";
import { Badge, ErrorBanner, LoadingState } from "../components/ui/Feedback.jsx";
import { SelectField, TextArea, TextField } from "../components/ui/Field.jsx";
import { Modal } from "../components/ui/Modal.jsx";
import { WorkflowStepper } from "../components/ui/Stepper.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { BriefForm } from "../features/BriefForm.jsx";
import { ChannelPlanner } from "../features/ChannelPlanner.jsx";
import { LaunchActions } from "../features/LaunchActions.jsx";
import { ValidationList } from "../features/ValidationList.jsx";
import { formatDate, formatMoney, formatUtc } from "../lib/format.js";
import { STATUS_LABELS } from "../lib/options.js";

function assetLabel(asset) {
  if (asset.type === "LANDING_PAGE") return "Landing page";
  if (asset.type === "REGISTRATION_FORM") return "Registration form";
  return asset.channelName || "Advertisement";
}

function ContentEditor({ asset, content, onChange }) {
  if (!content) return null;
  if (asset.type === "REGISTRATION_FORM") {
    return (
      <div className="space-y-4">
        <TextField id="form-title" label="Form title" value={content.title || ""} onChange={(event) => onChange({ ...content, title: event.target.value })} />
        <TextArea id="form-intro" label="Introduction" value={content.intro || ""} onChange={(event) => onChange({ ...content, intro: event.target.value })} />
        <TextField
          id="consent-label"
          label="Email consent label"
          value={content.consent?.label || ""}
          onChange={(event) => onChange({ ...content, consent: { ...content.consent, label: event.target.value } })}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={Boolean(content.consent?.required)}
            onChange={(event) => onChange({ ...content, consent: { ...content.consent, required: event.target.checked } })}
          />
          Consent is required
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={Boolean(content.consent?.defaultChecked)}
            onChange={(event) => onChange({ ...content, consent: { ...content.consent, defaultChecked: event.target.checked } })}
          />
          Checked by default
        </label>
      </div>
    );
  }

  const pairs = asset.channel === "GOOGLE_SEARCH"
    ? [["headline", "Headline", 30], ["description", "Description", 90]]
    : asset.channel === "EMAIL"
      ? [["subject", "Subject"], ["body", "Body"]]
      : asset.type === "LANDING_PAGE"
        ? [["headline", "Headline"], ["subheading", "Subheading"], ["intro", "Introduction"], ["cta", "Button label"]]
        : [["headline", "Headline"], ["body", "Body"]];

  return (
    <div className="space-y-4">
      {pairs.map(([key, label, limit]) => {
        const value = content[key] || "";
        const Field = key === "body" || key === "intro" || key === "description" ? TextArea : TextField;
        return (
          <Field
            key={key}
            id={`asset-${key}`}
            label={label}
            value={value}
            hint={limit ? `${value.length}/${limit} characters` : undefined}
            onChange={(event) => onChange({ ...content, [key]: event.target.value })}
          />
        );
      })}
    </div>
  );
}

export function CampaignWizardPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const [campaign, setCampaign] = useState(null);
  const [step, setStep] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedAssetId, setSelectedAssetId] = useState("");
  const [draftContent, setDraftContent] = useState(null);
  const [generator, setGenerator] = useState("template");
  const [confirmLaunch, setConfirmLaunch] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get(`/campaigns/${id}`)
      .then((response) => {
        if (!active) return;
        const next = response.data.campaign;
        setCampaign(next);
        setStep(next.status === "LAUNCHED" ? "LAUNCH" : next.status);
        setSelectedAssetId(next.assets[0]?.id || "");
      })
      .catch((requestError) => {
        if (active) setError(errorMessage(requestError, "This campaign could not be loaded."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    const current = campaign?.assets.find((item) => item.id === selectedAssetId);
    setDraftContent(current ? structuredClone(current.content) : null);
  }, [campaign, selectedAssetId]);

  async function refresh(message) {
    const response = await api.get(`/campaigns/${id}`);
    setCampaign(response.data.campaign);
    if (message) pushToast({ message });
    return response.data.campaign;
  }

  async function run(action, message, next) {
    setBusy(true);
    try {
      await action();
      if (next) {
        if (message) pushToast({ message });
        next();
        return;
      }
      await refresh(message);
    } catch (requestError) {
      const details = requestError.response?.data?.errors;
      const detailText = Array.isArray(details) ? details.map((item) => item.message).filter(Boolean).join(" ") : "";
      pushToast({ tone: "error", message: detailText || errorMessage(requestError, "The request failed.") });
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState label="Loading campaign" />;
  if (error) return <ErrorBanner message={error} onRetry={() => window.location.reload()} />;
  if (!campaign) return null;

  const asset = campaign.assets.find((item) => item.id === selectedAssetId) || campaign.assets[0];
  const canEditBrief = campaign.status === "BRIEF" || campaign.status === "RECOMMENDATIONS";
  const canEditPlan = campaign.status === "RECOMMENDATIONS";
  const canEditAssets = ["DRAFTS", "SAFETY", "LAUNCH"].includes(campaign.status);
  const checks = [
    ["Brief complete", campaign.readiness.briefComplete],
    ["Recommendations approved", campaign.readiness.recommendationsApproved],
    ["At least one channel selected", campaign.readiness.channelSelected],
    ["Required assets generated", campaign.readiness.assetsGenerated],
    ["Every asset approved", campaign.readiness.allAssetsApproved],
    ["Latest safety checks passed", campaign.readiness.allAssetsValid],
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs tracking-[0.16em] text-muted uppercase">{campaign.program}</p>
          <h1 className="font-serif text-4xl">{campaign.title}</h1>
          <p className="mt-2 text-sm text-muted">{formatDate(campaign.eventDate)} at {campaign.eventTime} · {campaign.targetAudience}</p>
        </div>
        <Badge tone={campaign.status === "LAUNCHED" ? "success" : "neutral"}>{STATUS_LABELS[campaign.status]}</Badge>
      </div>
      <WorkflowStepper
        status={campaign.status}
        activeStep={step}
        onSelect={(next) => {
          if (next === "BRIEF" || campaign.status === "LAUNCHED" || ["RECOMMENDATIONS", "DRAFTS", "SAFETY", "LAUNCH"].indexOf(next) <= ["RECOMMENDATIONS", "DRAFTS", "SAFETY", "LAUNCH"].indexOf(campaign.status === "LAUNCHED" ? "LAUNCH" : campaign.status)) {
            setStep(next);
          }
        }}
      />

      {step === "BRIEF" ? (
        <section className="rounded-xl border border-line bg-card p-4 sm:p-6">
          {canEditBrief ? (
            <BriefForm
              initialValues={campaign}
              submitLabel="Update brief"
              submitting={busy}
              onSubmit={(values) => run(() => api.patch(`/campaigns/${id}/brief`, values), "Brief updated.")}
            />
          ) : (
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-muted">Event type</dt><dd>{campaign.eventType}</dd></div>
              <div><dt className="text-muted">Program</dt><dd>{campaign.program}</dd></div>
              <div><dt className="text-muted">Registration goal</dt><dd>{campaign.registrationGoal}</dd></div>
              <div><dt className="text-muted">Paid budget</dt><dd>{formatMoney(campaign.paidBudget)}</dd></div>
            </dl>
          )}
        </section>
      ) : null}

      {step === "RECOMMENDATIONS" ? (
        <ChannelPlanner
          channels={campaign.recommendations}
          paidBudget={campaign.paidBudget}
          saving={busy}
          readOnly={!canEditPlan}
          onSave={(rows, approve) => run(async () => {
            const channels = rows.map((row) => ({ channel: row.channel, budget: Number(row.budget), selected: row.selected }));
            await api.patch(`/campaigns/${id}/recommendations`, { channels });
            if (approve) {
              await api.post(`/campaigns/${id}/recommendations/approve`);
              setStep("DRAFTS");
            }
          }, approve ? "Recommendation plan approved." : "Budgets saved.")}
        />
      ) : null}

      {step === "DRAFTS" || step === "SAFETY" ? (
        <section className="grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
          <div className="space-y-2">
            {campaign.assets.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedAssetId(item.id)}
                className={`w-full rounded-lg border px-3 py-2 text-left text-sm ${item.id === asset?.id ? "border-accent bg-accent-soft" : "border-line bg-card"}`}
              >
                <span className="block font-semibold">{assetLabel(item)}</span>
                <span className="text-xs text-muted">{item.approvalStatus === "APPROVED" ? "Approved" : "Pending approval"}</span>
              </button>
            ))}
            {step === "DRAFTS" ? (
              <Button className="w-full" disabled={busy} onClick={() => run(async () => {
                await api.post(`/campaigns/${id}/continue`, { stage: "SAFETY" });
                setStep("SAFETY");
              }, "Safety checks unlocked.")}
              >
                Continue to safety checks
              </Button>
            ) : (
              <Button className="w-full" disabled={busy || !campaign.readiness.allAssetsApproved} onClick={() => run(async () => {
                await api.post(`/campaigns/${id}/continue`, { stage: "LAUNCH" });
                setStep("LAUNCH");
              }, "Launch stage unlocked.")}
              >
                Continue to launch
              </Button>
            )}
          </div>
          {asset ? (
            <div className="rounded-xl border border-line bg-card p-4 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-2xl">{assetLabel(asset)}</h2>
                <Badge tone={asset.approvalStatus === "APPROVED" ? "success" : "warning"}>
                  {asset.approvalStatus === "APPROVED" ? "Approved" : "Needs approval"}
                </Badge>
              </div>
              {canEditAssets ? <ContentEditor asset={asset} content={draftContent} onChange={setDraftContent} /> : null}
              <div className="mt-4">
                <ValidationList errors={asset.validationErrors} />
              </div>
              {canEditAssets ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button variant="secondary" disabled={busy} onClick={() => run(() => api.patch(`/campaigns/${id}/assets/${asset.id}`, { content: draftContent }), "Asset saved.")}>Save</Button>
                  <SelectField id="generator" label="Generator" value={generator} onChange={(event) => setGenerator(event.target.value)}>
                    <option value="template">Template</option>
                    <option value="llm">AI draft</option>
                  </SelectField>
                  <Button variant="secondary" disabled={busy} onClick={() => run(() => api.post(`/campaigns/${id}/assets/${asset.id}/regenerate`, { generator }), "Asset regenerated.")}>Regenerate</Button>
                  <Button variant="secondary" disabled={busy} onClick={() => run(() => api.post(`/campaigns/${id}/assets/${asset.id}/validate`), "Safety check finished.")}>Validate</Button>
                  <Button disabled={busy} onClick={() => run(() => api.post(`/campaigns/${id}/assets/${asset.id}/approve`), "Asset approved.")}>Approve</Button>
                </div>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-muted">Assets appear after the recommendation plan is approved.</p>
          )}
        </section>
      ) : null}

      {step === "LAUNCH" ? (
        <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="space-y-4 rounded-xl border border-line bg-card p-4 sm:p-6">
            <h2 className="font-serif text-2xl">Launch summary</h2>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-muted">Campaign title</dt><dd>{campaign.title}</dd></div>
              <div><dt className="text-muted">Program</dt><dd>{campaign.program}</dd></div>
              <div><dt className="text-muted">Event date</dt><dd>{formatDate(campaign.eventDate)}</dd></div>
              <div><dt className="text-muted">Selected channels</dt><dd>{campaign.recommendations.filter((item) => item.selected).map((item) => item.channelName).join(", ")}</dd></div>
              <div><dt className="text-muted">Total selected budget</dt><dd>{formatMoney(campaign.summary.selectedBudget)}</dd></div>
              <div><dt className="text-muted">Estimated registrations</dt><dd>{campaign.summary.estimatedRegistrations}</dd></div>
              <div><dt className="text-muted">Approved advertisements</dt><dd>{campaign.assets.filter((item) => item.type === "ADVERTISEMENT" && item.approvalStatus === "APPROVED").map(assetLabel).join(", ") || "None yet"}</dd></div>
              <div><dt className="text-muted">Landing page</dt><dd>{campaign.assets.some((item) => item.type === "LANDING_PAGE" && item.approvalStatus === "APPROVED") ? "Approved" : "Not approved"}</dd></div>
              <div><dt className="text-muted">Registration form</dt><dd>{campaign.assets.some((item) => item.type === "REGISTRATION_FORM" && item.approvalStatus === "APPROVED") ? "Approved" : "Not approved"}</dd></div>
              <div><dt className="text-muted">Launch timestamp</dt><dd>{formatUtc(campaign.launchedAt)}</dd></div>
              <div><dt className="text-muted">Launch status</dt><dd>{campaign.status === "LAUNCHED" ? "Launched" : "Not launched"}</dd></div>
            </dl>
          </div>
          <div className="rounded-xl border border-line bg-card p-4">
            <h2 className="font-semibold">Requirements</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {checks.map(([label, passed]) => (
                <li key={label} className="flex items-center justify-between gap-3">
                  <span>{label}</span>
                  <span className={passed ? "text-success" : "text-warning"}>{passed ? "Passed" : "Needed"}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4">
              <LaunchActions canLaunch={campaign.readiness.canLaunch} launched={campaign.status === "LAUNCHED"} onLaunch={() => setConfirmLaunch(true)} />
            </div>
          </div>
        </section>
      ) : null}

      {confirmLaunch ? (
        <Modal title="Launch this campaign?" onClose={() => setConfirmLaunch(false)}>
          <p>This is a simulated launch. The plan, approved assets, and timestamp will be saved. It cannot be launched twice.</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmLaunch(false)}>Cancel</Button>
            <Button disabled={busy} onClick={() => run(async () => {
              await api.post(`/campaigns/${id}/launch`);
              setConfirmLaunch(false);
            }, "Campaign launched.", () => navigate("/"))}
            >
              Confirm launch
            </Button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
