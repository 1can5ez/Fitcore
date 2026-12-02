import { createBrowserRouter, Navigate } from 'react-router-dom';
import { ProtectedRoute } from '@/features/auth/guards/ProtectedRoute';
import { ROLES } from '@/shared/config/roles';
import { ROUTES } from '@/shared/config/routes';

import { LandingPage } from '@/features/landing/pages/LandingPage';
import { StaffLoginPage } from '@/features/auth/pages/StaffLoginPage';
import { MemberLoginPage } from '@/features/auth/pages/MemberLoginPage';
import { ForbiddenPage } from '@/features/auth/pages/ForbiddenPage';

import { ManagerOverviewPage } from '@/features/manager/overview/ManagerOverviewPage';
import { ManagerMembersPage } from '@/features/manager/members/ManagerMembersPage';
import { ManagerMemberDetailPage } from '@/features/manager/members/ManagerMemberDetailPage';
import { ManagerPackagesPage } from '@/features/manager/packages/ManagerPackagesPage';
import { ManagerOperationsPage } from '@/features/manager/operations/ManagerOperationsPage';
import { ManagerCarePage } from '@/features/manager/care/ManagerCarePage';

import { ReceptionDeskPage } from '@/features/reception/desk/ReceptionDeskPage';
import { ReceptionMembersPage } from '@/features/reception/members/ReceptionMembersPage';
import { ReceptionSellPage } from '@/features/reception/sell/ReceptionSellPage';
import { ReceptionSchedulePage } from '@/features/reception/schedule/ReceptionSchedulePage';

import { TrainerSchedulePage } from '@/features/trainer/schedule/TrainerSchedulePage';
import { TrainerStudentsPage } from '@/features/trainer/students/TrainerStudentsPage';
import { TrainerClassesPage } from '@/features/trainer/classes/TrainerClassesPage';
import { TrainerCarePage } from '@/features/trainer/care/TrainerCarePage';

import { MemberHomePage } from '@/features/member/home/MemberHomePage';
import { MemberQrPage } from '@/features/member/qr/MemberQrPage';
import { MemberProfilePage } from '@/features/member/profile/MemberProfilePage';
import { MemberSchedulePage } from '@/features/member/schedule/MemberSchedulePage';

export const router = createBrowserRouter([
  { path: ROUTES.HOME, element: <LandingPage /> },
  { path: ROUTES.STAFF_LOGIN, element: <StaffLoginPage /> },
  { path: ROUTES.MEMBER_LOGIN, element: <MemberLoginPage /> },
  { path: ROUTES.FORBIDDEN, element: <ForbiddenPage /> },

  // Compatibility redirects
  { path: '/manager/dashboard', element: <Navigate to={ROUTES.MANAGER_OVERVIEW} replace /> },
  { path: '/receptionist/dashboard', element: <Navigate to={ROUTES.RECEPTION_DESK} replace /> },
  { path: '/pt/dashboard', element: <Navigate to={ROUTES.TRAINER_SCHEDULE} replace /> },
  { path: '/member/dashboard', element: <Navigate to={ROUTES.MEMBER_HOME} replace /> },

  // Manager
  { path: ROUTES.MANAGER_OVERVIEW, element: <ProtectedRoute allowedRoles={[ROLES.MANAGER]}><ManagerOverviewPage /></ProtectedRoute> },
  { path: ROUTES.MANAGER_MEMBERS, element: <ProtectedRoute allowedRoles={[ROLES.MANAGER]}><ManagerMembersPage /></ProtectedRoute> },
  { path: '/manager/members/:id', element: <ProtectedRoute allowedRoles={[ROLES.MANAGER]}><ManagerMemberDetailPage /></ProtectedRoute> },
  { path: ROUTES.MANAGER_PACKAGES, element: <ProtectedRoute allowedRoles={[ROLES.MANAGER]}><ManagerPackagesPage /></ProtectedRoute> },
  { path: ROUTES.MANAGER_OPERATIONS, element: <ProtectedRoute allowedRoles={[ROLES.MANAGER]}><ManagerOperationsPage /></ProtectedRoute> },
  { path: ROUTES.MANAGER_CARE, element: <ProtectedRoute allowedRoles={[ROLES.MANAGER]}><ManagerCarePage /></ProtectedRoute> },

  // Reception
  { path: ROUTES.RECEPTION_DESK, element: <ProtectedRoute allowedRoles={[ROLES.RECEPTIONIST]}><ReceptionDeskPage /></ProtectedRoute> },
  { path: ROUTES.RECEPTION_MEMBERS, element: <ProtectedRoute allowedRoles={[ROLES.RECEPTIONIST]}><ReceptionMembersPage /></ProtectedRoute> },
  { path: ROUTES.RECEPTION_SELL, element: <ProtectedRoute allowedRoles={[ROLES.RECEPTIONIST]}><ReceptionSellPage /></ProtectedRoute> },
  { path: ROUTES.RECEPTION_SCHEDULE, element: <ProtectedRoute allowedRoles={[ROLES.RECEPTIONIST]}><ReceptionSchedulePage /></ProtectedRoute> },

  // Trainer
  { path: ROUTES.TRAINER_SCHEDULE, element: <ProtectedRoute allowedRoles={[ROLES.PT]}><TrainerSchedulePage /></ProtectedRoute> },
  { path: ROUTES.TRAINER_STUDENTS, element: <ProtectedRoute allowedRoles={[ROLES.PT]}><TrainerStudentsPage /></ProtectedRoute> },
  { path: ROUTES.TRAINER_CLASSES, element: <ProtectedRoute allowedRoles={[ROLES.PT]}><TrainerClassesPage /></ProtectedRoute> },
  { path: ROUTES.TRAINER_CARE, element: <ProtectedRoute allowedRoles={[ROLES.PT]}><TrainerCarePage /></ProtectedRoute> },

  // Member
  { path: ROUTES.MEMBER_HOME, element: <ProtectedRoute allowedRoles={[ROLES.MEMBER]}><MemberHomePage /></ProtectedRoute> },
  { path: ROUTES.MEMBER_QR, element: <ProtectedRoute allowedRoles={[ROLES.MEMBER]}><MemberQrPage /></ProtectedRoute> },
  { path: ROUTES.MEMBER_PROFILE, element: <ProtectedRoute allowedRoles={[ROLES.MEMBER]}><MemberProfilePage /></ProtectedRoute> },
  { path: ROUTES.MEMBER_SCHEDULE, element: <ProtectedRoute allowedRoles={[ROLES.MEMBER]}><MemberSchedulePage /></ProtectedRoute> },

  { path: '*', element: <Navigate to={ROUTES.HOME} replace /> },
]);
