import { ROLES } from '../constants/roles';
import type { AuthUser } from '../types/auth';

export const mockUsers: AuthUser[] = [
  {
    id: 'u-manager-01',
    username: 'manager01',
    email: 'manager01@fitcore.vn',
    password: '123456',
    role: ROLES.MANAGER,
    fullName: 'Nguyễn Minh Quản',
  },
  {
    id: 'u-receptionist-01',
    username: 'letan01',
    email: 'letan01@fitcore.vn',
    password: '123456',
    role: ROLES.RECEPTIONIST,
    fullName: 'Trần Thu Lễ Tân',
  },
  {
    id: 'u-pt-01',
    username: 'pt01',
    email: 'pt01@fitcore.vn',
    password: '123456',
    role: ROLES.PT,
    fullName: 'Lê Quốc PT',
  },
  {
    id: 'u-member-01',
    username: 'member01',
    email: 'member01@fitcore.vn',
    password: '123456',
    role: ROLES.MEMBER,
    fullName: 'Phạm An Hội Viên',
  },
];
