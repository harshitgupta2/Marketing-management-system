import { Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "./components/layout/AppLayout.jsx";
import { RequireMarketing } from "./components/guards.jsx";
import { LoadingState } from "./components/ui/Feedback.jsx";
import { useAuth } from "./context/AuthContext.jsx";
import { AccessDeniedPage } from "./pages/AccessDeniedPage.jsx";
import { AuditLogPage } from "./pages/AuditLogPage.jsx";
import { CampaignCreatePage } from "./pages/CampaignCreatePage.jsx";
import { CampaignListPage } from "./pages/CampaignListPage.jsx";
import { CampaignWizardPage } from "./pages/CampaignWizardPage.jsx";
import { DashboardPage } from "./pages/DashboardPage.jsx";
import { LoginPage } from "./pages/LoginPage.jsx";
import { SettingsPage } from "./pages/SettingsPage.jsx";

function ProtectedShell() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingState label="Restoring your session" />;
  if (!user) return <Navigate to="/login" replace />;
  return <AppLayout />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedShell />}>
        <Route path="/access-denied" element={<AccessDeniedPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/" element={<RequireMarketing><DashboardPage /></RequireMarketing>} />
        <Route path="/campaigns" element={<RequireMarketing><CampaignListPage /></RequireMarketing>} />
        <Route path="/campaigns/new" element={<RequireMarketing><CampaignCreatePage /></RequireMarketing>} />
        <Route path="/campaigns/:id" element={<RequireMarketing><CampaignWizardPage /></RequireMarketing>} />
        <Route path="/audit-logs" element={<RequireMarketing><AuditLogPage /></RequireMarketing>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
