import type { Role } from '../config/roles';

export type AuthUser = {
  id: string;
  username: string;
  email: string;
  password: string;
  role: Role;
  fullName: string;
};

export type StoredUser = Omit<AuthUser, 'password'>;
export type LoginAudience = 'staff' | 'member';
