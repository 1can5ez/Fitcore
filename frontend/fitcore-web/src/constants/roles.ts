export const ROLES = {
  MANAGER: 'MANAGER',
  RECEPTIONIST: 'RECEPTIONIST',
  PT: 'PT',
  MEMBER: 'MEMBER',
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const STAFF_ROLES: Role[] = [ROLES.MANAGER, ROLES.RECEPTIONIST, ROLES.PT];
export const MEMBER_ROLES: Role[] = [ROLES.MEMBER];
