import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { authService } from '../../services/authService';
import { getLoginRouteForDashboard } from '../../utils/roleUtils';

type RequireAuthProps = {
  children: ReactNode;
};

export function RequireAuth({ children }: RequireAuthProps) {
  const location = useLocation();
  const user = authService.getCurrentUser();

  if (!user) {
    return <Navigate to={getLoginRouteForDashboard(location.pathname)} replace state={{ from: location }} />;
  }

  return children;
}
