import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { Role } from '@/shared/config/roles';
import { authService } from '../services/authService';

export function ProtectedRoute({ allowedRoles, children }: { allowedRoles: Role[]; children: ReactNode }) {
  const location = useLocation();
  const user = authService.getCurrentUser();
  if (!user) return <Navigate to={authService.getLoginRoute(location.pathname)} replace state={{ from: location }} />;
  if (!allowedRoles.includes(user.role as Role)) return <Navigate to="/403" replace />;
  return <>{children}</>;
}
