import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dumbbell, Home, QrCode, UserCircle, CalendarDays } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { ROUTES } from '@/shared/config/routes';

const NAV = [
  { key: 'home', label: 'Trang chủ', icon: Home, route: ROUTES.MEMBER_HOME },
  { key: 'qr', label: 'QR Check-in', icon: QrCode, route: ROUTES.MEMBER_QR },
  { key: 'profile', label: 'Hồ sơ của tôi', icon: UserCircle, route: ROUTES.MEMBER_PROFILE },
  { key: 'schedule', label: 'Lịch tập', icon: CalendarDays, route: ROUTES.MEMBER_SCHEDULE },
];

export function MemberQrPage() {
  const navigate = useNavigate();
  const [countdown, setCountdown] = useState(60);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const mm = String(Math.floor(countdown / 60)).padStart(2, '0');
  const ss = String(countdown % 60).padStart(2, '0');

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center px-4 py-8">
      {/* Logo */}
      <div className="mb-6 flex items-center gap-2">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-400/15 text-cyan-300 ring-1 ring-cyan-300/30">
          <Dumbbell className="h-5 w-5" />
        </span>
        <span className="text-2xl font-black tracking-tight text-white">FitCore</span>
      </div>

      {/* Main card */}
      <div className="bg-white rounded-3xl p-6 w-full max-w-xs shadow-2xl">
        <p className="text-center text-lg font-bold text-slate-900">Mã QR Check-in</p>

        {/* QR placeholder */}
        <div className="mx-auto my-4 h-52 w-52 rounded-2xl border-2 border-dashed border-slate-300 flex flex-col items-center justify-center bg-slate-50">
          <svg width="120" height="120" viewBox="0 0 120 120" aria-hidden="true">
            {/* QR dot pattern */}
            {Array.from({ length: 7 }, (_, r) =>
              Array.from({ length: 7 }, (_, c) => {
                const isFinderCorner =
                  (r < 3 && c < 3) || (r < 3 && c > 3) || (r > 3 && c < 3);
                return (
                  <rect
                    key={`${r}-${c}`}
                    x={10 + c * 16}
                    y={10 + r * 16}
                    width={12}
                    height={12}
                    rx={2}
                    fill={isFinderCorner ? '#4f46e5' : Math.random() > 0.4 ? '#334155' : 'transparent'}
                  />
                );
              })
            )}
          </svg>
          <p className="mt-1 text-xs font-bold tracking-widest text-slate-400">QR CODE</p>
        </div>

        {/* Member info */}
        <p className="text-center font-bold text-slate-900">Nguyễn Văn An</p>
        <p className="text-center text-sm text-slate-500">FC-000123</p>

        {/* Countdown */}
        <div className="text-center text-sm text-slate-500 mt-3">
          Mã làm mới sau{' '}
          <span className={countdown <= 10 ? 'text-red-500 font-bold' : 'font-semibold'}>
            {mm}:{ss}
          </span>
        </div>

        {/* Refresh button */}
        <Button
          variant="outline"
          size="md"
          className="mt-4 w-full"
          onClick={() => setCountdown(60)}
        >
          Làm mới ngay
        </Button>

        {/* Info badges */}
        <div className="mt-4 flex gap-2 justify-center flex-wrap">
          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
            Còn 211 ngày
          </span>
          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
            Không nợ
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
            Check-in hôm qua
          </span>
        </div>
      </div>

      {/* Note */}
      <p className="mt-6 text-center text-xs text-white/50 max-w-xs">
        Đưa mã cho lễ tân tại quầy. Không chụp màn hình vì mã sẽ hết hạn.
      </p>

      {/* Mobile bottom nav */}
      <nav className="fixed bottom-0 left-0 right-0 bg-slate-800 border-t border-slate-700 flex justify-around px-2 py-2">
        {NAV.map(item => {
          const Icon = item.icon;
          const isActive = item.key === 'qr';
          return (
            <button
              key={item.key}
              onClick={() => navigate(item.route)}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-xs transition-colors ${
                isActive ? 'text-cyan-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="hidden xs:block">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
