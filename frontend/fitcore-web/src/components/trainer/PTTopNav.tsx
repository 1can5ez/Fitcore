import { useNavigate } from 'react-router-dom';
import { authService } from '../../services/authService';
import type { StoredUser } from '../../types/auth';
import { getLoginRouteForRole } from '../../utils/roleUtils';
import { NAV_CONFIG } from '../../shared/constants/nav';
import { RoleTopNav } from '../../shared/components/layout';

export type PTNavKey = string;

type PTTopNavProps = {
  active: PTNavKey;
  user: StoredUser;
};


export function PTTopNav({ active, user }: PTTopNavProps) {
  const navigate = useNavigate();

  const handleLogout = () => {
    const loginRoute = getLoginRouteForRole(user.role);
    authService.logout();
    navigate(loginRoute, { replace: true });
  };

  return <RoleTopNav active={active} items={NAV_CONFIG.pt} onLogout={handleLogout} />;
}
