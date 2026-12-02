import { useNavigate } from 'react-router-dom';
import { authService } from '../../services/authService';
import type { StoredUser } from '../../types/auth';
import { getLoginRouteForRole } from '../../utils/roleUtils';
import { NAV_CONFIG } from '../../shared/constants/nav';
import { RoleTopNav } from '../../shared/components/layout';

export type MemberNavKey = string;

type MemberTopNavProps = {
  active: MemberNavKey;
  user: StoredUser;
};


export function MemberTopNav({ active, user }: MemberTopNavProps) {
  const navigate = useNavigate();

  const handleLogout = () => {
    const loginRoute = getLoginRouteForRole(user.role);
    authService.logout();
    navigate(loginRoute, { replace: true });
  };

  return <RoleTopNav active={active} items={NAV_CONFIG.member} onLogout={handleLogout} />;
}
