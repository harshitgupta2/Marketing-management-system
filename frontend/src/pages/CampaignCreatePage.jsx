import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, errorMessage } from "../api/client.js";
import { useToast } from "../context/ToastContext.jsx";
import { BriefForm } from "../features/BriefForm.jsx";

export function CampaignCreatePage() {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");

  async function onSubmit(values) {
    setSubmitting(true);
    setServerError("");
    try {
      const response = await api.post("/campaigns", values);
      const lookedUp = response.data.costSource === "groq";
      pushToast({
        message: lookedUp
          ? "Channel costs were looked up with Groq."
          : response.data.warning || "Standard channel costs were used.",
      });
      navigate(`/campaigns/${response.data.campaign.id}`);
    } catch (error) {
      setServerError(errorMessage(error, "The brief could not be saved."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <p className="text-xs tracking-[0.16em] text-muted uppercase">Step 1</p>
        <h1 className="font-serif text-4xl">Campaign brief</h1>
        <p className="mt-2 text-sm text-muted">Saving the brief looks up a current cost for each channel, then opens the recommendation plan.</p>
      </div>
      <div className="rounded-xl border border-line bg-card p-4 sm:p-6">
        <BriefForm submitLabel="Save brief" onSubmit={onSubmit} submitting={submitting} serverError={serverError} />
      </div>
    </div>
  );
}
