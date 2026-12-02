import { MEMBER_ROLES, STAFF_ROLES, type Role } from '@/shared/config/roles';
import { ROUTES } from '@/shared/config/routes';
import { mockUsers } from '@/mocks/users.mock';
import type { LoginAudience, StoredUser } from '@/shared/types/auth';

const STORAGE_KEY = 'fitcore_auth_user';

export type LoginResult = { ok: true; user: StoredUser } | { ok: false; message: string };

export const authService = {
  login(identifier: string, password: string, audience: LoginAudience): LoginResult {
    const id = identifier.trim().toLowerCase();
    const user = mockUsers.find(u =>
      (u.username.toLowerCase() === id || u.email.toLowerCase() === id) && u.password === password
    );
    if (!user) return { ok: false, message: 'Tên đăng nhập hoặc mật khẩu chưa đúng.' };
    const allowed = audience === 'staff' ? STAFF_ROLES : MEMBER_ROLES;
    if (!allowed.includes(user.role as Role)) return {
      ok: false,
      message: audience === 'staff' ? 'Cổng nhân sự chỉ dành cho Quản lý, Lễ tân hoặc PT.' : 'Cổng hội viên chỉ dành cho tài khoản MEMBER.',
    };
    const { password: _pw, ...stored } = user; // eslint-disable-line @typescript-eslint/no-unused-vars
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    return { ok: true, user: stored };
  },
  getCurrentUser(): StoredUser | null {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    try { return JSON.parse(raw) as StoredUser; } catch { localStorage.removeItem(STORAGE_KEY); return null; }
  },
  logout() { localStorage.removeItem(STORAGE_KEY); },
  getDashboardRoute(role: string): string {
    const map: Record<string, string> = {
      MANAGER: ROUTES.MANAGER_OVERVIEW,
      RECEPTIONIST: ROUTES.RECEPTION_DESK,
      PT: ROUTES.TRAINER_SCHEDULE,
      MEMBER: ROUTES.MEMBER_HOME,
    };
    return map[role] ?? ROUTES.FORBIDDEN;
  },
  getLoginRoute(pathname: string): string {
    return pathname.startsWith('/member') ? ROUTES.MEMBER_LOGIN : ROUTES.STAFF_LOGIN;
  },
};
