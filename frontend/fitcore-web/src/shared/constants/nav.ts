import {
  BarChart3,
  BookOpenCheck,
  Calendar,
  CalendarCheck,
  CalendarDays,
  CalendarClock,
  ChartNoAxesCombined,
  ClipboardList,
  CreditCard,
  DoorOpen,
  MessageSquareText,
  HeartHandshake,
  History,
  Home,
  LineChart,
  MonitorUp,
  PackageCheck,
  QrCode,
  ShoppingBag,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { ROUTES } from '../../constants/routes';

export type NavItemConfig = {
  key: string;
  label: string;
  icon: LucideIcon;
  route: string;
};

export const NAV_CONFIG = {
  manager: [
    { key: 'overview', label: 'Tổng quan', icon: BarChart3, route: ROUTES.MANAGER_OVERVIEW },
    { key: 'members', label: 'Hội viên', icon: Users, route: ROUTES.MANAGER_MEMBERS },
    { key: 'staff', label: 'Nhân sự', icon: Users, route: ROUTES.MANAGER_STAFF },
    { key: 'schedule', label: 'Lịch tập', icon: CalendarDays, route: ROUTES.MANAGER_SCHEDULE },
    { key: 'packages', label: 'Gói tập', icon: PackageCheck, route: ROUTES.MANAGER_PACKAGES },
    { key: 'payments', label: 'Tài chính', icon: CreditCard, route: ROUTES.MANAGER_PAYMENTS },
    { key: 'checkin', label: 'Check-in', icon: QrCode, route: ROUTES.MANAGER_ATTENDANCE },
    { key: 'care', label: 'Chăm sóc', icon: HeartHandshake, route: ROUTES.MANAGER_CARE },
    { key: 'ledger', label: 'Quyền lợi', icon: BookOpenCheck, route: ROUTES.MANAGER_ENTITLEMENTS },
    { key: 'shifts', label: 'Đối soát ca', icon: CalendarClock, route: ROUTES.MANAGER_SHIFTS },
    { key: 'reports', label: 'Báo cáo', icon: ChartNoAxesCombined, route: ROUTES.MANAGER_REPORTS },
    { key: 'feedback', label: 'Góp ý', icon: MessageSquareText, route: ROUTES.MANAGER_FEEDBACK },
    { key: 'audit', label: 'Nhật ký', icon: History, route: ROUTES.MANAGER_AUDIT_LOGS },
  ],
  receptionist: [
    { key: 'desk', label: 'Quầy lễ tân', icon: MonitorUp, route: ROUTES.RECEPTIONIST_DESK },
    { key: 'members', label: 'Hội viên', icon: Users, route: ROUTES.RECEPTIONIST_MEMBERS },
    { key: 'sell-package', label: 'Bán gói', icon: ShoppingBag, route: ROUTES.RECEPTIONIST_SELL_PACKAGE },
    { key: 'invoices', label: 'Hóa đơn', icon: CreditCard, route: ROUTES.RECEPTIONIST_INVOICES },
    { key: 'booking', label: 'Đặt lịch', icon: CalendarCheck, route: ROUTES.RECEPTIONIST_BOOKINGS },
    { key: 'care', label: 'Chăm sóc', icon: HeartHandshake, route: ROUTES.RECEPTIONIST_CARE },
    { key: 'shift-close', label: 'Đóng ca', icon: DoorOpen, route: ROUTES.RECEPTIONIST_SHIFT_CLOSE },
  ],
  pt: [
    { key: 'overview', label: 'Tổng quan', icon: BarChart3, route: ROUTES.PT_OVERVIEW },
    { key: 'schedule', label: 'Lịch dạy', icon: Calendar, route: ROUTES.PT_SCHEDULE },
    { key: 'members', label: 'Học viên', icon: Users, route: ROUTES.PT_STUDENTS },
    { key: 'workout-plans', label: 'Lộ trình tập', icon: ClipboardList, route: ROUTES.PT_TRAINING_PLANS },
    { key: 'body-metrics', label: 'Chỉ số cơ thể', icon: LineChart, route: ROUTES.PT_BODY_METRICS },
  ],
  member: [
    { key: 'home', label: 'Tổng quan', icon: Home, route: ROUTES.MEMBER_HOME },
    { key: 'profile', label: 'Hồ sơ', icon: Users, route: ROUTES.MEMBER_PROFILE },
    { key: 'package', label: 'Gói của tôi', icon: PackageCheck, route: ROUTES.MEMBER_PACKAGE },
    { key: 'schedule', label: 'Lịch tập', icon: Calendar, route: ROUTES.MEMBER_SCHEDULE },
    { key: 'checkins', label: 'Lịch sử check-in', icon: QrCode, route: ROUTES.MEMBER_CHECKINS },
    { key: 'payments', label: 'Thanh toán', icon: Wallet, route: ROUTES.MEMBER_PAYMENTS },
    { key: 'workouts', label: 'Lộ trình tập', icon: ClipboardList, route: ROUTES.MEMBER_WORKOUTS },
    { key: 'feedback', label: 'Góp ý', icon: MessageSquareText, route: ROUTES.MEMBER_FEEDBACK },
  ],
} as const;
