import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthLayout } from '@/shared/layout';
import { Input, Button } from '@/shared/ui';
import { authService } from '../services/authService';

export function StaffLoginPage() {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    await new Promise(r => setTimeout(r, 400));
    const result = authService.login(identifier, password, 'staff');
    setLoading(false);
    if (!result.ok) { setError(result.message); return; }
    navigate(authService.getDashboardRoute(result.user.role));
  }

  return (
    <AuthLayout
      heroTitle="Không gian vận hành FitCore"
      heroDesc="Quản lý hội viên, điểm danh, gói tập và lịch học — mọi thứ trong một nơi."
    >
      <div className="w-full max-w-sm mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-black text-slate-900">Đăng nhập nhân sự</h1>
          <p className="mt-1 text-sm text-slate-500">Dành cho Quản lý, Lễ tân và PT</p>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input
            label="Email hoặc tên đăng nhập"
            value={identifier}
            onChange={e => setIdentifier(e.target.value)}
            placeholder="manager01"
            autoFocus
          />
          <Input
            label="Mật khẩu"
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="••••••"
          />
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}
          <Button type="submit" size="lg" loading={loading} className="mt-2 w-full">
            Đăng nhập nhân sự
          </Button>
        </form>
        <p className="mt-6 text-center text-xs text-slate-400">
          Demo: <strong>manager01</strong> / <strong>letan01</strong> / <strong>pt01</strong> — mật khẩu <strong>123456</strong>
        </p>
      </div>
    </AuthLayout>
  );
}
