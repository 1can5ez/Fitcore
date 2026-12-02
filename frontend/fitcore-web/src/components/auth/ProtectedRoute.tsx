import type { ReactNode } from 'react';
import type { Role } from '../../constants/roles';
import { RequireAuth } from './RequireAuth';
import { RequireRole } from './RequireRole';

type ProtectedRouteProps = {
  allowedRoles: Role[];
  children: ReactNode;
};

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  return (
    <RequireAuth>
      <RequireRole allowedRoles={allowedRoles}>{children}</RequireRole>
    </RequireAuth>
  );
}
