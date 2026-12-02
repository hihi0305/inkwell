// client/src/components/RequireAuth.jsx
//
// Route guard: renders its children only for a signed-in session,
// otherwise redirects to /login.

import { Navigate } from "react-router-dom";
import { useAuth } from "../lib/auth-context";

export function RequireAuth({ children }) {
  const { session } = useAuth();
  if (!session) return <Navigate to="/login" replace />;
  return children;
}
