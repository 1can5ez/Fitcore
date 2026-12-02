import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import type { Role } from '../../constants/roles';
import { ROUTES } from '../../constants/routes';
import { authService } from '../../services/authService';

type RequireRoleProps = {
  allowedRoles: Role[];
  children: ReactNode;
};

export function RequireRole({ allowedRoles, children }: RequireRoleProps) {
  const user = authService.getCurrentUser();

  if (!user) {
    return <Navigate to={ROUTES.STAFF_LOGIN} replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={ROUTES.FORBIDDEN} replace />;
  }

  return children;
}
