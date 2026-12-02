import { useNavigate } from 'react-router-dom';
import { authService } from '../../../services/authService';
import type { StoredUser } from '../../../types/auth';
import { getLoginRouteForRole } from '../../../utils/roleUtils';
import { NAV_CONFIG } from '../../constants/nav';
import { RoleTopNav } from './RoleTopNav';

export type ManagerNavKey = string;

type ManagerTopNavProps = {
  active: ManagerNavKey;
  user: StoredUser;
};


export function ManagerTopNav({ active, user }: ManagerTopNavProps) {
  const navigate = useNavigate();

  const handleLogout = () => {
    const loginRoute = getLoginRouteForRole(user.role);
    authService.logout();
    navigate(loginRoute, { replace: true });
  };

  return <RoleTopNav active={active} items={NAV_CONFIG.manager} onLogout={handleLogout} />;
}
