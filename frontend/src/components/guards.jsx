import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { LoadingState } from "./ui/Feedback.jsx";
import { AccessDeniedPage } from "../pages/AccessDeniedPage.jsx";

export function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingState label="Restoring your session" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return null;
}

export function RequireMarketing({ children }) {
  const { user } = useAuth();
  if (user?.role !== "MARKETING_USER") return <AccessDeniedPage />;
  return children;
}
