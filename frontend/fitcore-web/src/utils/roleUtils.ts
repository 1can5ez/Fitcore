import { ROLES, STAFF_ROLES, type Role } from '../constants/roles';
import { ROUTES } from '../constants/routes';

export const isStaffRole = (role: Role) => STAFF_ROLES.includes(role);

export const getHomeRouteForRole = (role: Role) => {
  switch (role) {
    case ROLES.RECEPTIONIST:
      return ROUTES.RECEPTIONIST_DESK;
    case ROLES.MANAGER:
      return ROUTES.MANAGER_DASHBOARD;
    case ROLES.PT:
      return ROUTES.PT_SCHEDULE;
    case ROLES.MEMBER:
      return ROUTES.MEMBER_HOME;
    default:
      return ROUTES.FORBIDDEN;
  }
};

export const getLoginRouteForRole = (role: Role) =>
  role === ROLES.MEMBER ? ROUTES.MEMBER_LOGIN : ROUTES.STAFF_LOGIN;

export const getLoginRouteForDashboard = (pathname: string) =>
  pathname.startsWith('/member') ? ROUTES.MEMBER_LOGIN : ROUTES.STAFF_LOGIN;
