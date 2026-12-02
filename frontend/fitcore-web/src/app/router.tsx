import { lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { ProtectedRoute } from '../components/auth/ProtectedRoute';
import { PageLoadingState } from '../components/ui/PageState';
import { ROLES, type Role } from '../constants/roles';
import { ROUTES } from '../constants/routes';

function lazyNamed<TProps extends object = Record<string, never>>(
  loader: () => Promise<Record<string, unknown>>,
  exportName: string,
) {
  return lazy(async () => {
    const module = await loader();
    return { default: module[exportName] as ComponentType<TProps> };
  });
}

function PageLoader() {
  return (
    <main className="min-h-screen bg-slate-50 px-6 py-10 text-slate-700">
      <div className="mx-auto max-w-5xl">
        <PageLoadingState title="Đang tải trang FitCore..." description="Hệ thống đang tải module phù hợp với vai trò và dữ liệu mới nhất từ backend." />
      </div>
    </main>
  );
}

function withSuspense(node: ReactNode) {
  return <Suspense fallback={<PageLoader />}>{node}</Suspense>;
}

function guard(allowedRoles: Role[], node: ReactNode) {
  return <ProtectedRoute allowedRoles={allowedRoles}>{withSuspense(node)}</ProtectedRoute>;
}

const ForbiddenPage = lazyNamed(() => import('../pages/auth/ForbiddenPage'), 'ForbiddenPage');
const MemberLoginPage = lazyNamed(() => import('../pages/auth/MemberLoginPage'), 'MemberLoginPage');
const StaffLoginPage = lazyNamed(() => import('../pages/auth/StaffLoginPage'), 'StaffLoginPage');
const LandingPage = lazyNamed(() => import('../pages/landing/LandingPage'), 'LandingPage');

const ManagerDashboard = lazyNamed(() => import('../pages/manager/ManagerDashboard'), 'ManagerDashboard');
const MemberManagementPage = lazyNamed(() => import('../pages/manager/MemberManagementPage'), 'MemberManagementPage');
const PackageManagementPage = lazyNamed(() => import('../pages/manager/PackageManagementPage'), 'PackageManagementPage');
const StaffManagementPage = lazyNamed(() => import('../pages/manager/StaffManagementPage'), 'StaffManagementPage');
const PaymentsManagementPage = lazyNamed(() => import('../pages/manager/PaymentsManagementPage'), 'PaymentsManagementPage');
const AttendanceManagementPage = lazyNamed(() => import('../pages/manager/AttendanceManagementPage'), 'AttendanceManagementPage');
const ScheduleManagementPage = lazyNamed<{ mode?: 'manager' | 'receptionist' }>(() => import('../pages/manager/ScheduleManagementPage'), 'ScheduleManagementPage');
const EntitlementsManagementPage = lazyNamed(() => import('../pages/manager/EntitlementsManagementPage'), 'EntitlementsManagementPage');
const ShiftReconciliationPage = lazyNamed(() => import('../pages/manager/ShiftReconciliationPage'), 'ShiftReconciliationPage');
const CareManagementPage = lazyNamed(() => import('../pages/manager/CareManagementPage'), 'CareManagementPage');
const ReportsPage = lazyNamed(() => import('../pages/manager/ReportsPage'), 'ReportsPage');
const AuditLogsPage = lazyNamed(() => import('../pages/manager/AuditLogsPage'), 'AuditLogsPage');
const ManagerFeedbackPage = lazyNamed(() => import('../pages/manager/ManagerFeedbackPage'), 'ManagerFeedbackPage');

const ReceptionistDeskPage = lazyNamed(() => import('../pages/receptionist/ReceptionistDeskPage'), 'ReceptionistDeskPage');
const SellPackagePage = lazyNamed(() => import('../pages/receptionist/SellPackagePage'), 'SellPackagePage');
const ShiftClosePage = lazyNamed(() => import('../pages/receptionist/ShiftClosePage'), 'ShiftClosePage');
const ReceptionistMembersPage = lazyNamed(() => import('../pages/receptionist/ReceptionistMembersPage'), 'ReceptionistMembersPage');
const ReceptionistInvoicesPage = lazyNamed(() => import('../pages/receptionist/ReceptionistInvoicesPage'), 'ReceptionistInvoicesPage');
const ReceptionistCarePage = lazyNamed(() => import('../pages/receptionist/ReceptionistCarePage'), 'ReceptionistCarePage');

const PTOverviewPage = lazyNamed(() => import('../pages/pt/PTOverviewPage'), 'PTOverviewPage');
const PTSchedulePlaceholderPage = lazyNamed(() => import('../pages/pt/PTSchedulePlaceholderPage'), 'PTSchedulePlaceholderPage');
const PTStudentsPage = lazyNamed(() => import('../pages/pt/PTStudentsPage'), 'PTStudentsPage');
const PTTrainingPlansPage = lazyNamed(() => import('../pages/pt/PTTrainingPlansPage'), 'PTTrainingPlansPage');
const PTBodyMetricsPage = lazyNamed(() => import('../pages/pt/PTBodyMetricsPage'), 'PTBodyMetricsPage');

const MemberHomePlaceholderPage = lazyNamed(() => import('../pages/member/MemberHomePlaceholderPage'), 'MemberHomePlaceholderPage');
const MemberProfilePage = lazyNamed(() => import('../pages/member/MemberProfilePage'), 'MemberProfilePage');
const MemberSchedulePage = lazyNamed(() => import('../pages/member/MemberSchedulePage'), 'MemberSchedulePage');
const MemberCheckinHistoryPage = lazyNamed(() => import('../pages/member/MemberCheckinHistoryPage'), 'MemberCheckinHistoryPage');
const MemberPackagePage = lazyNamed(() => import('../pages/member/MemberPackagePage'), 'MemberPackagePage');
const MemberPaymentsPage = lazyNamed(() => import('../pages/member/MemberPaymentsPage'), 'MemberPaymentsPage');
const MemberWorkoutPlansPage = lazyNamed(() => import('../pages/member/MemberWorkoutPlansPage'), 'MemberWorkoutPlansPage');
const MemberFeedbackPage = lazyNamed(() => import('../pages/member/MemberFeedbackPage'), 'MemberFeedbackPage');
const MemberSupportPage = lazyNamed(() => import('../pages/member/MemberSupportPage'), 'MemberSupportPage');

export const router = createBrowserRouter([
  { path: ROUTES.HOME, element: withSuspense(<LandingPage />) },
  { path: ROUTES.STAFF_LOGIN, element: withSuspense(<StaffLoginPage />) },
  { path: ROUTES.MEMBER_LOGIN, element: withSuspense(<MemberLoginPage />) },
  {
    path: ROUTES.MANAGER_DASHBOARD,
    element: guard([ROLES.MANAGER], <Navigate to={ROUTES.MANAGER_SHIFTS} replace />),
  },
  { path: ROUTES.MANAGER_OVERVIEW, element: guard([ROLES.MANAGER], <ManagerDashboard />) },
  { path: ROUTES.MANAGER_MEMBERS, element: guard([ROLES.MANAGER], <MemberManagementPage />) },
  { path: ROUTES.MANAGER_PACKAGES, element: guard([ROLES.MANAGER], <PackageManagementPage />) },
  { path: ROUTES.MANAGER_STAFF, element: guard([ROLES.MANAGER], <StaffManagementPage />) },
  { path: ROUTES.MANAGER_PAYMENTS, element: guard([ROLES.MANAGER], <PaymentsManagementPage />) },
  { path: ROUTES.MANAGER_ATTENDANCE, element: guard([ROLES.MANAGER], <AttendanceManagementPage />) },
  { path: ROUTES.MANAGER_SCHEDULE, element: guard([ROLES.MANAGER], <ScheduleManagementPage />) },
  { path: ROUTES.MANAGER_ENTITLEMENTS, element: guard([ROLES.MANAGER], <EntitlementsManagementPage />) },
  { path: ROUTES.MANAGER_SHIFTS, element: guard([ROLES.MANAGER], <ShiftReconciliationPage />) },
  { path: ROUTES.MANAGER_CARE, element: guard([ROLES.MANAGER], <CareManagementPage />) },
  { path: ROUTES.MANAGER_REPORTS, element: guard([ROLES.MANAGER], <ReportsPage />) },
  { path: ROUTES.MANAGER_FEEDBACK, element: guard([ROLES.MANAGER], <ManagerFeedbackPage />) },
  { path: ROUTES.MANAGER_AUDIT_LOGS, element: guard([ROLES.MANAGER], <AuditLogsPage />) },

  {
    path: ROUTES.RECEPTIONIST_DASHBOARD,
    element: guard([ROLES.RECEPTIONIST], <Navigate to={ROUTES.RECEPTIONIST_DESK} replace />),
  },
  { path: ROUTES.RECEPTIONIST_DESK, element: guard([ROLES.RECEPTIONIST], <ReceptionistDeskPage />) },
  { path: ROUTES.RECEPTIONIST_SELL_PACKAGE, element: guard([ROLES.RECEPTIONIST], <SellPackagePage />) },
  {
    path: ROUTES.RECEPTIONIST_BOOKINGS,
    element: guard([ROLES.RECEPTIONIST], <ScheduleManagementPage mode="receptionist" />),
  },
  { path: ROUTES.RECEPTIONIST_MEMBERS, element: guard([ROLES.RECEPTIONIST], <ReceptionistMembersPage />) },
  { path: ROUTES.RECEPTIONIST_INVOICES, element: guard([ROLES.RECEPTIONIST], <ReceptionistInvoicesPage />) },
  { path: ROUTES.RECEPTIONIST_CARE, element: guard([ROLES.RECEPTIONIST], <ReceptionistCarePage />) },
  { path: ROUTES.RECEPTIONIST_SHIFT_CLOSE, element: guard([ROLES.RECEPTIONIST], <ShiftClosePage />) },

  {
    path: ROUTES.PT_DASHBOARD,
    element: guard([ROLES.PT], <Navigate to={ROUTES.PT_SCHEDULE} replace />),
  },
  { path: ROUTES.PT_OVERVIEW, element: guard([ROLES.PT], <PTOverviewPage />) },
  { path: ROUTES.PT_SCHEDULE, element: guard([ROLES.PT], <PTSchedulePlaceholderPage />) },
  { path: ROUTES.PT_STUDENTS, element: guard([ROLES.PT], <PTStudentsPage />) },
  { path: ROUTES.PT_TRAINING_PLANS, element: guard([ROLES.PT], <PTTrainingPlansPage />) },
  { path: ROUTES.PT_BODY_METRICS, element: guard([ROLES.PT], <PTBodyMetricsPage />) },

  {
    path: ROUTES.MEMBER_DASHBOARD,
    element: guard([ROLES.MEMBER], <Navigate to={ROUTES.MEMBER_HOME} replace />),
  },
  { path: ROUTES.MEMBER_HOME, element: guard([ROLES.MEMBER], <MemberHomePlaceholderPage />) },
  { path: ROUTES.MEMBER_PROFILE, element: guard([ROLES.MEMBER], <MemberProfilePage />) },
  { path: ROUTES.MEMBER_SCHEDULE, element: guard([ROLES.MEMBER], <MemberSchedulePage />) },
  { path: ROUTES.MEMBER_CHECKINS, element: guard([ROLES.MEMBER], <MemberCheckinHistoryPage />) },
  { path: ROUTES.MEMBER_PACKAGE, element: guard([ROLES.MEMBER], <MemberPackagePage />) },
  { path: ROUTES.MEMBER_PAYMENTS, element: guard([ROLES.MEMBER], <MemberPaymentsPage />) },
  { path: ROUTES.MEMBER_WORKOUTS, element: guard([ROLES.MEMBER], <MemberWorkoutPlansPage />) },
  { path: ROUTES.MEMBER_FEEDBACK, element: guard([ROLES.MEMBER], <MemberFeedbackPage />) },
  { path: ROUTES.MEMBER_SUPPORT, element: guard([ROLES.MEMBER], <Navigate to={ROUTES.MEMBER_FEEDBACK} replace />) },

  { path: ROUTES.FORBIDDEN, element: withSuspense(<ForbiddenPage />) },
  { path: '*', element: withSuspense(<LandingPage />) },
]);
