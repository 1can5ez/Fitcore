import { 
  AlertTriangle, ArrowRight, CalendarCheck, Copy, CreditCard, Dumbbell, 
  KeyRound, MessageSquareText, QrCode, RefreshCw, ShieldCheck, UserCheck, UserRound 
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { memberPortalApi, type MemberPortalHome } from '../../api/adapters/memberPortalApi';
import { MemberTopNav } from '../../components/member/MemberTopNav';
import { ROUTES } from '../../constants/routes';
import { authService } from '../../services/authService';
import { DashboardShell } from '../../shared/components/layout';
import { Badge, Button, Card } from '../../shared/components/ui';

const formatTime = (value?: string | null) => (value ? new Date(value).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '--');

function LoadingCard() {
  return <Card className="p-6 text-sm text-slate-600">Đang tải dữ liệu tổng quan...</Card>;
}

function ErrorCard({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Card className="border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
      <div className="mb-3 flex items-center gap-2 font-bold"><AlertTriangle className="h-4 w-4" /> Không tải được dữ liệu</div>
      <p>{message}</p>
      <Button className="mt-4" onClick={onRetry}>Thử lại</Button>
    </Card>
  );
}

function TokenPattern({ token }: { token: string }) {
  const bits = useMemo(() => Array.from({ length: 121 }, (_, index) => {
    const code = token.charCodeAt(index % Math.max(token.length, 1)) || 0;
    return (code + index * 17) % 5 < 2;
  }), [token]);
  return (
    <div className="mx-auto grid h-44 w-44 grid-cols-11 gap-1 rounded-3xl border border-slate-200 bg-white p-3 shadow-inner">
      {bits.map((on, index) => <span key={index} className={`rounded-sm ${on ? 'bg-slate-900' : 'bg-slate-100'}`} />)}
    </div>
  );
}

export function MemberHomePlaceholderPage() {
  const user = authService.getCurrentUser();
  const navigate = useNavigate();
  
  const [data, setData] = useState<MemberPortalHome | null>(null);
  const [totalCheckins, setTotalCheckins] = useState(0);
  const [totalPayments, setTotalPayments] = useState(0);
  const [totalWorkouts, setTotalWorkouts] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  const [qrToken, setQrToken] = useState('');
  const [qrExpiresAt, setQrExpiresAt] = useState('');
  const [qrIssuedAt, setQrIssuedAt] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [copied, setCopied] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [homeRes, checkinsRes, paymentsRes, workoutsRes] = await Promise.all([
        memberPortalApi.home(),
        memberPortalApi.checkins(),
        memberPortalApi.payments(),
        memberPortalApi.workoutPlans(),
      ]);
      setData(homeRes);
      setTotalCheckins(checkinsRes.summary?.total || 0);
      setTotalPayments(paymentsRes.items?.length || 0);
      setTotalWorkouts(workoutsRes.summary?.total || 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu.');
    } finally {
      setLoading(false);
    }
  };

  const refreshQr = async () => {
    try {
      const res = await memberPortalApi.qrToken();
      const payload = res.checkinPayload || res.token;
      setQrToken(payload);
      setQrExpiresAt(res.expiresAt);
      setQrIssuedAt(res.issuedAt || new Date().toISOString());
      setSecondsLeft(res.expiresInSeconds || 60);
      setCopied(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo mã QR.');
    }
  };

  const copyQr = async () => {
    if (!qrToken) return;
    await navigator.clipboard.writeText(qrToken);
    setCopied(true);
  };

  useEffect(() => { void load(); }, []);
  useEffect(() => { if (data) void refreshQr(); }, [data]);
  useEffect(() => {
    if (!qrExpiresAt) return;
    const timer = window.setInterval(() => {
      const remaining = Math.max(Math.ceil((new Date(qrExpiresAt).getTime() - Date.now()) / 1000), 0);
      setSecondsLeft(remaining);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [qrExpiresAt]);

  if (!user) return null;

  return (
    <DashboardShell topNav={<MemberTopNav active="home" user={user} />}>
      {loading && <LoadingCard />}
      {!loading && error && <ErrorCard message={error} onRetry={load} />}

      {!loading && data && (
        <div className="space-y-6 pb-12">
          {/* Welcome Banner */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-violet-600 to-rose-500 p-8 text-white shadow-lg">
            <div className="relative z-10 flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
              <div>
                <p className="font-semibold text-white/80">Tổng quan Hội viên</p>
                <h1 className="mt-1 text-3xl font-black md:text-4xl">Xin chào, {data.profile.fullName}</h1>
                <p className="mt-2 text-sm text-white/90">
                  Theo dõi lịch sử check-in, hóa đơn, quyền lợi gói tập và giáo án của bạn tại đây.
                </p>
              </div>
              <button 
                onClick={() => navigate(ROUTES.MEMBER_PROFILE)}
                className="flex items-center gap-2 rounded-xl bg-white/20 px-4 py-2 font-bold text-white backdrop-blur-md transition hover:bg-white/30"
              >
                <UserRound className="h-5 w-5" /> Hồ sơ của tôi
              </button>
            </div>
            <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
            <div className="absolute -bottom-20 left-10 h-48 w-48 rounded-full bg-black/10 blur-3xl" />
          </div>

          {/* Big Stat Cards */}
          <section className="grid gap-4 md:grid-cols-3">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-400 to-blue-600 p-6 text-white shadow-md">
              <div className="relative z-10">
                <p className="text-sm font-semibold text-blue-100">Tổng Check-in</p>
                <p className="mt-1 text-5xl font-black">{totalCheckins}</p>
                <p className="mt-2 flex items-center gap-1 text-xs text-blue-50">
                  <CalendarCheck className="h-3 w-3" /> Lịch sử vào phòng
                </p>
                <button onClick={() => navigate(ROUTES.MEMBER_CHECKINS)} className="mt-4 flex w-fit items-center gap-1 rounded-lg bg-white/20 px-3 py-1.5 text-xs font-bold transition hover:bg-white/30">
                  Xem chi tiết <ArrowRight className="h-3 w-3" />
                </button>
              </div>
              <div className="absolute -right-4 -top-4 text-white/20">
                <CalendarCheck className="h-32 w-32" />
              </div>
            </div>

            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-400 to-emerald-600 p-6 text-white shadow-md">
              <div className="relative z-10">
                <p className="text-sm font-semibold text-emerald-100">Tổng Hóa đơn</p>
                <p className="mt-1 text-5xl font-black">{totalPayments}</p>
                <p className="mt-2 flex items-center gap-1 text-xs text-emerald-50">
                  <CreditCard className="h-3 w-3" /> Bản ghi thanh toán
                </p>
                <button onClick={() => navigate(ROUTES.MEMBER_PAYMENTS)} className="mt-4 flex w-fit items-center gap-1 rounded-lg bg-white/20 px-3 py-1.5 text-xs font-bold transition hover:bg-white/30">
                  Xem chi tiết <ArrowRight className="h-3 w-3" />
                </button>
              </div>
              <div className="absolute -right-4 -top-4 text-white/20">
                <CreditCard className="h-32 w-32" />
              </div>
            </div>

            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-orange-400 to-orange-600 p-6 text-white shadow-md">
              <div className="relative z-10">
                <p className="text-sm font-semibold text-orange-100">Lộ trình tập</p>
                <p className="mt-1 text-5xl font-black">{totalWorkouts}</p>
                <p className="mt-2 flex items-center gap-1 text-xs text-orange-50">
                  <Dumbbell className="h-3 w-3" /> Giáo án được giao
                </p>
                <button onClick={() => navigate(ROUTES.MEMBER_WORKOUTS)} className="mt-4 flex w-fit items-center gap-1 rounded-lg bg-white/20 px-3 py-1.5 text-xs font-bold transition hover:bg-white/30">
                  Xem chi tiết <ArrowRight className="h-3 w-3" />
                </button>
              </div>
              <div className="absolute -right-4 -top-4 text-white/20">
                <Dumbbell className="h-32 w-32" />
              </div>
            </div>
          </section>

          {/* Main Layout: Quick Actions + QR Code */}
          <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
            {/* Quick Actions */}
            <div>
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">Thao tác nhanh</h2>
                  <p className="text-sm text-slate-500">Mở các chức năng thường dùng.</p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  { label: 'Gói & quyền lợi', desc: 'Kiểm tra gói tập, ngày còn lại', icon: ShieldCheck, color: 'bg-violet-50 text-violet-700', route: ROUTES.MEMBER_PACKAGE },
                  { label: 'Hồ sơ cá nhân', desc: 'Thông tin cá nhân & sức khỏe', icon: UserRound, color: 'bg-emerald-50 text-emerald-700', route: ROUTES.MEMBER_PROFILE },
                  { label: 'Đổi mật khẩu', desc: 'Cập nhật bảo mật', icon: KeyRound, color: 'bg-slate-100 text-slate-700', route: ROUTES.MEMBER_PROFILE },
                  { label: 'Lộ trình tập', desc: 'Xem bài tập được giao', icon: Dumbbell, color: 'bg-orange-50 text-orange-700', route: ROUTES.MEMBER_WORKOUTS },
                  { label: 'Lịch sử Thanh toán', desc: 'Trạng thái hóa đơn, công nợ', icon: CreditCard, color: 'bg-rose-50 text-rose-700', route: ROUTES.MEMBER_PAYMENTS },
                  { label: 'Góp ý & hỗ trợ', desc: 'Gửi yêu cầu, đóng góp ý kiến', icon: MessageSquareText, color: 'bg-blue-50 text-blue-700', route: ROUTES.MEMBER_FEEDBACK },
                ].map((action) => {
                  const Icon = action.icon;
                  return (
                    <button 
                      key={action.label} 
                      onClick={() => navigate(action.route)} 
                      className="group flex items-center gap-4 rounded-2xl border border-slate-100 bg-white p-4 text-left shadow-sm transition hover:border-slate-300 hover:shadow-md"
                    >
                      <span className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl ${action.color}`}>
                        <Icon className="h-6 w-6" />
                      </span>
                      <div className="flex-1">
                        <p className="font-bold text-slate-900 group-hover:text-blue-600">{action.label}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{action.desc}</p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:text-blue-600 group-hover:translate-x-1" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* QR Check-in Box */}
            <div>
              <Card className="h-full border-2 border-slate-100 p-6">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 font-extrabold text-slate-900"><QrCode className="h-5 w-5 text-blue-600" /> Thẻ QR Check-in</h2>
                  <Button variant="secondary" className="px-2 py-1 text-xs" onClick={refreshQr}><RefreshCw className="mr-1 h-3 w-3" /> Làm mới</Button>
                </div>
                
                <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center">
                  <TokenPattern token={qrToken || data.profile.memberCode} />
                  
                  <div className="mt-4 flex items-center justify-center gap-2">
                    <Badge className={secondsLeft > 10 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}>
                      {secondsLeft > 0 ? `Còn ${secondsLeft}s` : 'Đã hết hạn'}
                    </Badge>
                    <Badge className="bg-blue-100 text-blue-700">Mã dùng 1 lần</Badge>
                  </div>
                  
                  <p className="mt-3 text-xs font-semibold text-slate-500">
                    Tạo lúc {formatTime(qrIssuedAt)} · Hết hạn {formatTime(qrExpiresAt)}
                  </p>
                  
                  <p className="mt-3 break-all rounded-xl bg-slate-900 p-3 font-mono text-[10px] text-white">
                    {qrToken || 'Đang tạo mã quét...'}
                  </p>
                  
                  <div className="mt-3 flex justify-center gap-2">
                    <Button variant="secondary" className="w-full text-sm" onClick={copyQr} disabled={!qrToken}>
                      <Copy className="mr-2 h-4 w-4" /> {copied ? 'Đã sao chép mã' : 'Sao chép mã'}
                    </Button>
                  </div>
                  <p className="mt-3 text-[11px] text-slate-500">
                    Đưa mã này cho lễ tân quét tại quầy để check-in.
                  </p>
                </div>
              </Card>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
