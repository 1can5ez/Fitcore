import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import { authService } from '../../services/authService';
import { getHomeRouteForRole } from '../../utils/roleUtils';
import { Button } from '../ui/Button';

export function Forbidden() {
  const user = authService.getCurrentUser();
  const fallbackRoute = user ? getHomeRouteForRole(user.role) : ROUTES.HOME;

  return (
    <div className="flex min-h-[calc(100vh-72px)] items-center justify-center bg-[#eef2f6] p-6">
      <div className="max-w-xl rounded-[2rem] border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-rose-50 text-rose-600">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-rose-500">403 Forbidden</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">Bạn không có quyền truy cập khu vực này.</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-500">
          Vui lòng quay lại khu vực phù hợp với vai trò của bạn hoặc đăng nhập bằng tài khoản khác.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to={fallbackRoute}>
            <Button>Về trang phù hợp với vai trò của tôi</Button>
          </Link>
          <Link to={ROUTES.HOME}>
            <Button variant="secondary">Trang chủ</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
