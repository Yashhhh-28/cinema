import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAuth } from '../context/AuthContext';
import type { Role } from '../api/types';

export function RequireRole({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role))
    return <p className="text-lg">You don't have access to this page.</p>;
  return children;
}

export const Loading = () => (
  <p role="status" className="py-10 text-center text-booked">
    Loading…
  </p>
);

export const ErrorNote = ({ error }: { error: unknown }) =>
  error ? (
    <p role="alert" className="rounded-lg border border-velvet/30 bg-velvet/5 px-3 py-2 text-velvet">
      {error instanceof Error ? error.message : String(error)}
    </p>
  ) : null;
