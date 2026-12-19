import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AuthContext } from "../context/AuthContext.jsx";
import { ThemeProvider, ThemeToggle } from "../context/ThemeContext.jsx";
import { RequireMarketing } from "../components/guards.jsx";
import { EmptyState, LoadingState } from "../components/ui/Feedback.jsx";
import { BriefForm } from "../features/BriefForm.jsx";
import { ChannelPlanner } from "../features/ChannelPlanner.jsx";
import { LaunchActions } from "../features/LaunchActions.jsx";
import { LoginForm } from "../features/LoginForm.jsx";
import { ValidationList } from "../features/ValidationList.jsx";
import { SettingsPage } from "../pages/SettingsPage.jsx";

const googleChannel = {
  channel: "GOOGLE_SEARCH",
  channelName: "Google Search",
  audience: "Prospective students searching for university degrees",
  reason: "Targets users actively searching for university degrees.",
  paid: true,
  costPerRegistration: "30.00",
  budget: "90.00",
  estimatedRegistrations: 2,
  selected: true,
};

describe("frontend behavior", () => {
  it("shows login validation errors", async () => {
    const user = userEvent.setup();
    render(<LoginForm onSubmit={() => {}} submitting={false} serverError="" />);
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText("Email is required.")).toBeInTheDocument();
    expect(screen.getByText("Password is required.")).toBeInTheDocument();
  });

  it("shows campaign form validation errors", async () => {
    const user = userEvent.setup();
    render(<BriefForm submitLabel="Save brief" onSubmit={() => {}} submitting={false} />);
    await user.click(screen.getByRole("button", { name: "Save brief" }));
    expect(screen.getByText("Event title is required.")).toBeInTheDocument();
    expect(screen.getByText("Paid marketing budget is required.")).toBeInTheDocument();
  });

  it("switches themes and keeps the choice after a new render", async () => {
    const user = userEvent.setup();
    const view = render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Switch color theme" }));
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(localStorage.getItem("edmo-theme")).toBe("dark");
    view.unmount();
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("shows the access denied page to an admissions advisor", () => {
    render(
      <MemoryRouter>
        <AuthContext.Provider value={{ user: { role: "ADMISSIONS_ADVISOR", name: "Sam", email: "sam@connected.example.edu" }, loading: false }}>
          <RequireMarketing>
            <p>Secret planner</p>
          </RequireMarketing>
        </AuthContext.Provider>
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: "Access denied" })).toBeInTheDocument();
    expect(screen.queryByText("Secret planner")).not.toBeInTheDocument();
  });

  it("updates the displayed registration estimate when a budget changes", async () => {
    const user = userEvent.setup();
    render(
      <ChannelPlanner
        channels={[googleChannel]}
        paidBudget="450.00"
        onSave={() => {}}
        saving={false}
        readOnly={false}
      />,
    );
    const budget = screen.getByLabelText("Google Search budget");
    await user.clear(budget);
    await user.type(budget, "90");
    expect(screen.getByLabelText("Google Search estimated registrations")).toHaveTextContent("3");
  });

  it("signs out from settings", async () => {
    const user = userEvent.setup();
    const logout = vi.fn(async () => {});
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/settings"]}>
          <AuthContext.Provider value={{ user: { role: "MARKETING_USER", name: "Maya", email: "maya@connected.example.edu" }, logout }}>
            <Routes>
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/login" element={<p>Login screen</p>} />
            </Routes>
          </AuthContext.Provider>
        </MemoryRouter>
      </ThemeProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(logout).toHaveBeenCalled();
    expect(screen.getByText("Login screen")).toBeInTheDocument();
  });

  it("shows validation errors for an invalid asset", () => {
    render(
      <ValidationList
        errors={[{ rule: "GOOGLE_HEADLINE_LENGTH", message: "Google headline cannot exceed 30 characters." }]}
      />,
    );
    expect(screen.getByText("Google headline cannot exceed 30 characters.")).toBeInTheDocument();
  });

  it("keeps launch disabled until the campaign is ready", () => {
    const { rerender } = render(<LaunchActions canLaunch={false} launched={false} onLaunch={() => {}} />);
    expect(screen.getByRole("button", { name: "Launch campaign" })).toBeDisabled();
    rerender(<LaunchActions canLaunch={true} launched={false} onLaunch={() => {}} />);
    expect(screen.getByRole("button", { name: "Launch campaign" })).toBeEnabled();
  });

  it("shows loading and empty states", () => {
    render(
      <div>
        <LoadingState label="Loading campaigns" />
        <EmptyState title="No campaigns yet" description="Create a brief to begin." />
      </div>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Loading campaigns");
    expect(screen.getByRole("heading", { name: "No campaigns yet" })).toBeInTheDocument();
  });
});
