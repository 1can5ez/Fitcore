import { Dumbbell, LogOut, type LucideIcon } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ROUTES } from '../../../constants/routes';

type RoleTopNavItem = {
  key: string;
  label: string;
  icon: LucideIcon;
  route?: string;
};

type RoleTopNavProps = {
  active: string;
  items: readonly RoleTopNavItem[];
  onLogout: () => void;
};

export function RoleTopNav({ active, items, onLogout }: RoleTopNavProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const isRouteActive = (route?: string) => {
    if (!route) return false;
    return location.pathname === route || location.pathname.startsWith(`${route}/`);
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
            {items.map((item) => {
              const Icon = item.icon;
              const isActive = item.key === active || isRouteActive(item.route);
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

        <button onClick={onLogout} className="ml-1 inline-flex shrink-0 items-center gap-2 rounded-xl bg-white/10 px-3 py-2.5 text-xs font-bold text-white ring-1 ring-white/10 transition-colors hover:bg-white/20 sm:px-4 sm:text-sm">
          <span className="hidden sm:inline">Đăng xuất</span>
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
