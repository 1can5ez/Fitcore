import type { ReactNode } from 'react';
import { Dumbbell, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import { authService } from '../../services/authService';
import type { StoredUser } from '../../types/auth';
import { getLoginRouteForRole } from '../../utils/roleUtils';

export type DashboardMetric = {
  label: string;
  value: string;
  helper: string;
};

type DashboardLayoutProps = {
  user: StoredUser;
  title: string;
  subtitle: string;
  metrics: DashboardMetric[];
  children: ReactNode;
};

export function DashboardLayout({ user, title, subtitle, metrics, children }: DashboardLayoutProps) {
  const navigate = useNavigate();

  const handleLogout = () => {
    const loginRoute = getLoginRouteForRole(user.role);
    authService.logout();
    navigate(loginRoute, { replace: true });
  };

  return (
    <div className="min-h-screen bg-[var(--fitcore-bg)] font-sans">
      <header className="sticky top-0 z-50 border-b border-slate-800 bg-slate-950/95 px-6 py-4 text-white shadow-sm backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between">
          <button onClick={() => navigate(ROUTES.HOME)} className="flex items-center gap-3 text-2xl font-bold tracking-tight transition-opacity hover:opacity-90">
            <Dumbbell className="h-7 w-7 text-indigo-400" />
            <span>FitCore</span>
          </button>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-bold">{user.fullName}</p>
              <p className="text-xs text-slate-300">{user.role}</p>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 rounded-lg border border-slate-600 bg-slate-700/60 px-4 py-2 text-sm font-semibold transition-colors hover:bg-slate-700"
            >
              <LogOut className="h-4 w-4" />
              Đăng xuất
            </button>
          </div>
        </div>
      </header>

      <main className="fitcore-page">
        <section className="fitcore-card overflow-hidden p-4 sm:p-6 lg:p-8">
          <div className="relative overflow-hidden rounded-[1.5rem] bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 p-6 text-white shadow-lg lg:p-8">
            <div className="absolute right-0 top-0 h-[360px] w-[360px] -translate-y-1/2 translate-x-1/4 rounded-full bg-white/5 blur-3xl" />
            <div className="relative z-10 max-w-3xl">
              <p className="mb-2 text-sm font-semibold uppercase tracking-[0.2em] text-indigo-100">Dashboard FitCore</p>
              <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{title}</h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/85 md:text-base">{subtitle}</p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            {metrics.map((metric) => (
              <div key={metric.label} className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5 shadow-sm">
                <p className="text-sm font-semibold text-slate-500">{metric.label}</p>
                <p className="mt-2 text-3xl font-bold text-slate-900">{metric.value}</p>
                <p className="mt-1 text-xs font-medium text-slate-500">{metric.helper}</p>
              </div>
            ))}
          </div>

          {children}
        </section>
      </main>
    </div>
  );
}
