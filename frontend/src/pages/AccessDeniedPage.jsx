import { Link } from "react-router-dom";

export function AccessDeniedPage() {
  return (
    <section className="mx-auto max-w-lg rounded-xl border border-line bg-card px-6 py-12 text-center">
      <p className="text-xs tracking-[0.16em] text-muted uppercase">Admissions advisor</p>
      <h1 className="mt-3 font-serif text-4xl text-ink">Access denied</h1>
      <p className="mt-3 text-sm text-muted">
        Campaign planning, approvals, launch, and audit logs are limited to the marketing team.
      </p>
      <Link to="/settings" className="mt-6 inline-flex text-sm font-semibold text-accent">
        View your account
      </Link>
    </section>
  );
}
