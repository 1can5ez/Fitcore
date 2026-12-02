import type { Role } from '../../constants/roles';
import type { StoredUser } from '../../types/auth';

export type ApiLoginRequest = {
  identifier: string;
  password: string;
};

export type ApiAuthUser = {
  id: number | string;
  username: string;
  full_name?: string;
  fullName?: string;
  role: Role;
  display_role?: string;
  email: string;
  phone?: string;
  member_code?: string;
  memberCode?: string;
};

export type ApiLoginResponse = {
  user: ApiAuthUser;
  token: string;
};

export type NormalizedAuthUser = StoredUser;
