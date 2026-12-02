import type { Role } from '../constants/roles';

export type AuthUser = {
  id: string | number;
  username: string;
  email: string;
  password: string;
  role: Role;
  fullName: string;
  phone?: string;
  memberCode?: string;
};

export type StoredUser = Omit<AuthUser, 'password'>;

export type LoginAudience = 'staff' | 'member';
