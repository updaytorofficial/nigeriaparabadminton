import { Navigate, useParams } from "react-router-dom";
import { useAuth } from "./AuthContext";

export function CoachProtectedRoute({ children }: { children: React.ReactNode }) {
  const { loading, isCoach, isAdmin } = useAuth();
  const { registrationId } = useParams();

  if (loading) return <div className="p-8">Checking session...</div>;
  if (isCoach) return <>{children}</>;
  if (isAdmin && registrationId) return <>{children}</>;
  return <Navigate to="/coach/login" replace />;
}
