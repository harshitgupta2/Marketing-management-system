import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/Button.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { ThemeToggle } from "../context/ThemeContext.jsx";

export function SettingsPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function signOut() {
    await logout();
    navigate("/login");
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <p className="text-xs tracking-[0.16em] text-muted uppercase">Account</p>
        <h1 className="font-serif text-4xl">Settings</h1>
      </div>
      <section className="rounded-xl border border-line bg-card p-5">
        <h2 className="font-semibold">Profile</h2>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-muted">Name</dt><dd>{user?.name}</dd></div>
          <div><dt className="text-muted">Email</dt><dd>{user?.email}</dd></div>
          <div><dt className="text-muted">Role</dt><dd>{user?.role === "MARKETING_USER" ? "Marketing user" : "Admissions advisor"}</dd></div>
        </dl>
      </section>
      <section className="rounded-xl border border-line bg-card p-5">
        <h2 className="font-semibold">Appearance</h2>
        <p className="mt-2 text-sm text-muted">The choice is saved in this browser and used on the next visit.</p>
        <div className="mt-4">
          <ThemeToggle />
        </div>
      </section>
      <section className="rounded-xl border border-line bg-card p-5">
        <h2 className="font-semibold">Session</h2>
        <p className="mt-2 text-sm text-muted">Sign out of EDMO 360 on this browser.</p>
        <div className="mt-4">
          <Button variant="secondary" onClick={signOut}>Sign out</Button>
        </div>
      </section>
    </div>
  );
}
