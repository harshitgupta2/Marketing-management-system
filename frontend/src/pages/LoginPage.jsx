import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { api, errorMessage } from "../api/client.js";
import { LoadingState } from "../components/ui/Feedback.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { LoginForm } from "../features/LoginForm.jsx";

export function LoginPage() {
  const { user, loading, setUser } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (loading) return <LoadingState label="Restoring your session" />;
  if (user?.role === "MARKETING_USER") return <Navigate to="/" replace />;
  if (user) return <Navigate to="/access-denied" replace />;

  async function onSubmit(values) {
    setSubmitting(true);
    setServerError("");
    try {
      const response = await api.post("/auth/login", values);
      setUser(response.data.user);
      navigate(response.data.user.role === "MARKETING_USER" ? "/" : "/access-denied");
    } catch (error) {
      setServerError(errorMessage(error, "Sign-in failed. Check the email and password."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,0.9fr)_minmax(22rem,1fr)]">
      <section className="hidden flex-col justify-between bg-[#111827] px-10 py-12 text-[#f1f5f9] lg:flex">
        <div>
          <p className="text-xs tracking-[0.18em] text-[#94a3b8] uppercase">Connected University</p>
          <h1 className="mt-6 max-w-md font-serif text-5xl leading-tight">EDMO 360 Campaign Planner</h1>
        </div>
        <p className="max-w-sm text-sm text-[#94a3b8]">
          Brief an event, choose channels, check the copy, and launch from one desk.
        </p>
      </section>
      <section className="flex items-center justify-center bg-canvas px-4 py-12">
        <div className="w-full max-w-md rounded-xl border border-line bg-card p-6 sm:p-8">
          <p className="text-xs tracking-[0.16em] text-muted uppercase lg:hidden">Connected University</p>
          <h2 className="font-serif text-3xl text-ink">Sign in</h2>
          <p className="mt-2 mb-6 text-sm text-muted">Use your university marketing account.</p>
          <LoginForm onSubmit={onSubmit} serverError={serverError} submitting={submitting} />
        </div>
      </section>
    </div>
  );
}
