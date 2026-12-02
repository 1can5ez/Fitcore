import { ShieldOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/shared/config/routes';
import { Button } from '@/shared/ui';

export function ForbiddenPage() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="text-center max-w-sm">
        <div className="flex justify-center mb-6">
          <div className="rounded-2xl bg-red-100 p-5">
            <ShieldOff className="h-12 w-12 text-red-500" />
          </div>
        </div>
        <h1 className="text-3xl font-black text-slate-900 mb-2">403</h1>
        <p className="text-lg font-bold text-slate-700 mb-2">Không có quyền truy cập</p>
        <p className="text-sm text-slate-500 mb-8">
          Tài khoản của bạn không có quyền xem trang này.
        </p>
        <div className="flex flex-col gap-3">
          <Link to={ROUTES.HOME}>
            <Button variant="primary" className="w-full">Về trang chủ</Button>
          </Link>
          <Link to={ROUTES.STAFF_LOGIN}>
            <Button variant="secondary" className="w-full">Đăng nhập nhân sự</Button>
          </Link>
          <Link to={ROUTES.MEMBER_LOGIN}>
            <Button variant="ghost" className="w-full">Đăng nhập hội viên</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
