import { Dumbbell, Home, User, UserCircle } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors border shadow-sm ${
    isActive
      ? 'bg-slate-700 border-indigo-400 text-white'
      : 'bg-slate-700/50 border-slate-600 text-white hover:bg-slate-700 hover:border-slate-400'
  }`;

export function Navbar() {
  return (
    <nav className="sticky top-0 z-50 flex items-center justify-between bg-[#0b132b] px-6 py-4 text-white shadow-md">
      <Link to={ROUTES.HOME} className="flex items-center gap-3 text-2xl font-bold tracking-tight transition-opacity hover:opacity-90">
        <Dumbbell className="h-7 w-7 text-indigo-400" />
        <span>FitCore</span>
      </Link>
      <div className="flex items-center gap-3 md:gap-4">
        <NavLink to={ROUTES.HOME} className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:text-white">
          <Home className="h-5 w-5" />
          <span className="hidden lg:inline">Trang chủ</span>
        </NavLink>
        <NavLink to={ROUTES.STAFF_LOGIN} className={navLinkClass}>
          <UserCircle className="h-5 w-5" />
          <span className="hidden sm:inline">Đăng nhập nhân sự</span>
        </NavLink>
        <NavLink
          to={ROUTES.MEMBER_LOGIN}
          className={({ isActive }) =>
            `flex items-center gap-2 rounded-lg border px-5 py-2.5 text-sm font-semibold shadow-sm transition-all ${
              isActive
                ? 'border-slate-700 bg-[#0b132b] text-slate-300 hover:bg-slate-800 hover:text-white'
                : 'border-indigo-500/50 bg-indigo-600 text-white shadow-indigo-600/30 hover:bg-indigo-500'
            }`
          }
        >
          <User className="h-5 w-5" />
          <span className="hidden sm:inline">Đăng nhập hội viên</span>
        </NavLink>
      </div>
    </nav>
  );
}
