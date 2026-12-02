import {
  BarChart3,
  BookOpenCheck,
  CalendarClock,
  ChartNoAxesCombined,
  CreditCard,
  Dumbbell,
  HeartHandshake,
  History,
  LogOut,
  PackageCheck,
  QrCode,
  UserRoundCog,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import { authService } from '../../services/authService';
import type { StoredUser } from '../../types/auth';
import { getLoginRouteForRole } from '../../utils/roleUtils';

export type ManagerNavKey = 'overview' | 'members';

type ManagerTopNavProps = {
  active: ManagerNavKey;
  user: StoredUser;
};

type NavItem = {
  key: ManagerNavKey | 'packages' | 'staff' | 'payments' | 'checkin' | 'care' | 'ledger' | 'shifts' | 'reports' | 'audit';
  label: string;
  icon: LucideIcon;
  route?: string;
};

const navItems: NavItem[] = [
  { key: 'overview', label: 'Tổng quan', icon: BarChart3, route: ROUTES.MANAGER_OVERVIEW },
  { key: 'members', label: 'Hội viên', icon: Users, route: ROUTES.MANAGER_MEMBERS },
  { key: 'packages', label: 'Gói tập', icon: PackageCheck },
  { key: 'staff', label: 'Nhân sự', icon: UserRoundCog },
  { key: 'payments', label: 'Thanh toán', icon: CreditCard },
  { key: 'checkin', label: 'Check-in', icon: QrCode },
  { key: 'care', label: 'Chăm sóc hội viên', icon: HeartHandshake },
  { key: 'ledger', label: 'Sổ quyền lợi', icon: BookOpenCheck },
  { key: 'shifts', label: 'Ca trực & Đối soát', icon: CalendarClock },
  { key: 'reports', label: 'Báo cáo', icon: ChartNoAxesCombined },
  { key: 'audit', label: 'Nhật ký hệ thống', icon: History },
];

export function ManagerTopNav({ active, user }: ManagerTopNavProps) {
  const navigate = useNavigate();

  const handleLogout = () => {
    const loginRoute = getLoginRouteForRole(user.role);
    authService.logout();
    navigate(loginRoute, { replace: true });
  };

  return (
    <header className="sticky top-0 z-50 w-full max-w-full overflow-hidden border-b border-white/10 bg-[#06152a] text-white shadow-xl shadow-slate-900/10">
      <div className="mx-auto flex max-w-[1500px] items-center gap-3 px-4 py-3 lg:px-6">
        <button onClick={() => navigate(ROUTES.HOME)} className="flex shrink-0 items-center gap-2 pr-2 text-xl font-black tracking-tight sm:text-2xl">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-400/15 text-cyan-300 ring-1 ring-cyan-300/20 sm:h-10 sm:w-10">
            <Dumbbell className="h-5 w-5 sm:h-6 sm:w-6" />
          </span>
          <span>FitCore</span>
        </button>

        <nav className="min-w-0 flex-1 overflow-x-auto overscroll-x-contain [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          <div className="flex w-max min-w-full items-stretch gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.key === active;
              return (
                <button
                  key={item.key}
                  onClick={() => item.route && navigate(item.route)}
                  className={`group relative flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors lg:flex-col lg:gap-1 lg:text-[11px] ${
                    isActive ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/20' : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <button onClick={handleLogout} className="ml-1 inline-flex shrink-0 items-center gap-2 rounded-xl bg-white/10 px-3 py-2.5 text-xs font-bold text-white ring-1 ring-white/10 transition-colors hover:bg-white/20 sm:px-4 sm:text-sm">
          <span className="hidden sm:inline">Đăng xuất</span>
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
