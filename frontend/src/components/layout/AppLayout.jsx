import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, LogOut, Megaphone, Menu, Plus, ScrollText, Settings, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { ThemeToggle } from "../../context/ThemeContext.jsx";

const links = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/campaigns", label: "Campaigns", icon: Megaphone, end: true },
  { to: "/campaigns/new", label: "Create campaign", icon: Plus },
  { to: "/audit-logs", label: "Audit logs", icon: ScrollText },
  { to: "/settings", label: "Settings", icon: Settings },
];

function crumbsFor(pathname) {
  if (pathname === "/") return ["Overview"];
  if (pathname === "/campaigns") return ["Campaigns"];
  if (pathname === "/campaigns/new") return ["Campaigns", "New brief"];
  if (pathname.startsWith("/campaigns/")) return ["Campaigns", "Planner"];
  if (pathname === "/audit-logs") return ["Audit logs"];
  if (pathname === "/settings") return ["Settings"];
  if (pathname === "/access-denied") return ["Access"];
  return ["EDMO 360"];
}

function Sidebar({ onNavigate, advisor }) {
  const visible = advisor ? links.filter((link) => link.to === "/settings") : links;
  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-line px-5 py-5">
        <p className="font-serif text-2xl leading-none text-ink">EDMO 360</p>
        <p className="mt-1 text-xs tracking-wide text-muted uppercase">Connected University</p>
      </div>
      <nav aria-label="Primary" className="flex flex-1 flex-col gap-1 p-3">
        {visible.map((link) => {
          const Icon = link.icon;
          return (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive ? "bg-accent-soft text-accent" : "text-ink hover:bg-accent-soft"
                }`
              }
            >
              <Icon size={18} aria-hidden="true" />
              {link.label}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const advisor = user?.role !== "MARKETING_USER";
  const crumbs = crumbsFor(location.pathname);

  async function signOut() {
    await logout();
    navigate("/login");
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2">
        Skip to content
      </a>
      <div className="md:grid md:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="hidden border-r border-line bg-sidebar md:block md:min-h-screen">
          <Sidebar advisor={advisor} />
        </aside>
        {open ? (
          <div className="fixed inset-0 z-40 md:hidden">
            <button type="button" className="absolute inset-0 bg-[#0b1020]/50" aria-label="Close navigation" onClick={() => setOpen(false)} />
            <div className="relative h-full w-72 max-w-[80vw] bg-sidebar">
              <button type="button" className="absolute top-4 right-4" aria-label="Close menu" onClick={() => setOpen(false)}>
                <X size={18} />
              </button>
              <Sidebar advisor={advisor} onNavigate={() => setOpen(false)} />
            </div>
          </div>
        ) : null}
        <div className="min-w-0">
          <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line bg-canvas/95 px-4 py-3 backdrop-blur md:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button type="button" className="rounded-lg border border-line p-2 md:hidden" aria-label="Open navigation" onClick={() => setOpen(true)}>
                <Menu size={18} />
              </button>
              <nav aria-label="Breadcrumb" className="truncate text-sm text-muted">
                {crumbs.map((crumb, index) => (
                  <span key={crumb}>
                    {index > 0 ? <span className="px-1.5">/</span> : null}
                    <span className={index === crumbs.length - 1 ? "text-ink" : ""}>{crumb}</span>
                  </span>
                ))}
              </nav>
            </div>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <details className="relative">
                <summary className="cursor-pointer list-none rounded-lg border border-line bg-card px-3 py-1.5 text-sm font-medium">
                  {user?.name}
                  <span className="ml-2 text-xs font-normal text-muted">{advisor ? "Advisor" : "Marketing"}</span>
                </summary>
                <div className="absolute right-0 z-30 mt-2 w-44 rounded-lg border border-line bg-card p-1 shadow-sm">
                  <button type="button" className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-accent-soft" onClick={signOut}>
                    <LogOut size={16} aria-hidden="true" />
                    Sign out
                  </button>
                </div>
              </details>
            </div>
          </header>
          <main id="main" className="px-4 py-6 md:px-8 md:py-8">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
