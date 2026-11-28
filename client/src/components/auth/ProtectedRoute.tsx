import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth, type UserRole } from "../../context/AuthContext";
import { Loader2, Scale } from "lucide-react";

export function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles?: UserRole[];
  children?: React.ReactNode;
}) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex h-screen w-full items-center justify-center bg-background p-6"
      >
        <div className="flex flex-col items-center gap-3.5 rounded-2xl border border-border bg-card px-8 py-7 shadow-sm">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-accent shadow-xs">
            <Scale className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
            <span>Verifying session credentials…</span>
          </div>
          <p className="text-xs text-muted-foreground">
            Establishing zero-trust workspace access
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}

export function RoleGate({
  allowedRoles,
}: {
  allowedRoles: UserRole[];
}) {
  const { user } = useAuth();

  if (!user || !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <Outlet />;
}
