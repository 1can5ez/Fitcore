import { MEMBER_ROLES, STAFF_ROLES, type Role } from '../constants/roles';
import type { LoginAudience, StoredUser } from '../types/auth';
import { authApi } from '../api/adapters/authApi';
import { HttpError } from '../api/httpClient';
import type { ApiAuthUser } from '../api/types/auth';

const STORAGE_KEY = 'fitcore_auth_user';
const TOKEN_STORAGE_KEY = 'fitcore_auth_token';

const allowedRolesByAudience: Record<LoginAudience, Role[]> = {
  staff: STAFF_ROLES,
  member: MEMBER_ROLES,
};

export type LoginResult =
  | { ok: true; user: StoredUser }
  | { ok: false; message: string };

export const authService = {
  async login(identifier: string, password: string, audience: LoginAudience): Promise<LoginResult> {
    const trimmedIdentifier = identifier.trim();
    try {
      const response = audience === 'staff'
        ? await authApi.staffLogin({ identifier: trimmedIdentifier, password })
        : await authApi.memberLogin({ identifier: trimmedIdentifier, password });

      const storedUser = normalizeApiUser(response.user);
      if (!allowedRolesByAudience[audience].includes(storedUser.role)) {
        return {
          ok: false,
          message:
            audience === 'staff'
              ? 'Tài khoản này không thuộc nhóm nhân sự FitCore.'
              : 'Cổng hội viên chỉ dành cho tài khoản hội viên.',
        };
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(storedUser));
      localStorage.setItem(TOKEN_STORAGE_KEY, response.token);
      return { ok: true, user: storedUser };
    } catch (error) {
      if (error instanceof HttpError) {
        return { ok: false, message: error.detail || error.message || 'Tài khoản hoặc mật khẩu không đúng.' };
      }

      return {
        ok: false,
        message: 'Không kết nối được máy chủ xác thực. Vui lòng kiểm tra backend đang chạy và thử lại.',
      };
    }
  },

  getCurrentUser(): StoredUser | null {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }

    try {
      return JSON.parse(raw) as StoredUser;
    } catch {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
  },

  async logout() {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      try {
        await authApi.logout(token);
      } catch {
        // no-op: always clear local storage on logout
      }
    }
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY);
  },
};

function normalizeApiUser(user: ApiAuthUser): StoredUser {
  return {
    id: String(user.id),
    username: user.username,
    email: user.email,
    role: user.role,
    fullName: user.full_name ?? user.fullName ?? user.username,
    phone: user.phone,
    memberCode: user.member_code ?? user.memberCode,
  };
}
