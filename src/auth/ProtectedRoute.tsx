import { Navigate } from "react-router-dom";
import { useAuth } from "./AuthContext";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { loading, isAdmin } = useAuth();

  if (loading) return <div className="p-8">Checking session...</div>;
  if (!isAdmin) return <Navigate to="/admin/login" replace />;

  return <>{children}</>;
}
