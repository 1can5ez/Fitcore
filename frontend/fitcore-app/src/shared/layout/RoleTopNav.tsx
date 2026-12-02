import { Dumbbell, LogOut, type LucideIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/shared/config/routes';
import { authService } from '@/features/auth/services/authService';

type NavItem = { key: string; label: string; icon: LucideIcon; route?: string };
type Props = { active: string; items: NavItem[] };

export function RoleTopNav({ active, items }: Props) {
  const navigate = useNavigate();
  function handleLogout() {
    authService.logout();
    navigate(ROUTES.HOME);
  }
  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/10 bg-[#06152a] text-white shadow-xl">
      <div className="mx-auto flex max-w-[1400px] items-center gap-3 px-4 py-3 lg:px-8">
        <button onClick={() => navigate(ROUTES.HOME)} className="flex shrink-0 items-center gap-2 pr-2 text-xl font-black tracking-tight">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-400/15 text-cyan-300 ring-1 ring-cyan-300/20">
            <Dumbbell className="h-5 w-5" />
          </span>
          <span>FitCore</span>
        </button>
        <nav className="min-w-0 flex-1 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          <div className="flex w-max min-w-full items-stretch gap-1">
            {items.map(item => {
              const Icon = item.icon;
              const isActive = item.key === active;
              return (
                <button key={item.key} onClick={() => item.route && navigate(item.route)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors ${isActive ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-300 hover:bg-white/10 hover:text-white'}`}>
                  <Icon className="h-4 w-4" />
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
        <button onClick={handleLogout} className="ml-1 inline-flex shrink-0 items-center gap-2 rounded-xl bg-white/10 px-3 py-2.5 text-xs font-bold text-white ring-1 ring-white/10 hover:bg-white/20">
          <span className="hidden sm:inline">Đăng xuất</span>
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
