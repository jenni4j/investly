import { Navigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";

export default function ProtectedRoute({ children }: { children: React.ReactElement }) {
  const { user, loading } = useAuth();

  if (loading) return <p className="mt-20 text-center text-gray-500">Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;

  return children;
}
