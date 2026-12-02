import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  HeartHandshake,
  History,
  QrCode,
  RefreshCw,
  Users,
  WalletCards,
  Zap,
  ChevronRight,
  MessageSquare,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { managerAnalyticsApi, type ManagerDashboardData } from '../../api/adapters/managerAnalyticsApi';
import { EmptyState, PageErrorState, PageLoadingState } from '../../components/ui/PageState';
import { SectionCard, StatCard, StatusBadge } from '../../shared/components/business';
import { DashboardShell, ManagerTopNav, PageHeader } from '../../shared/components/layout';
import { authService } from '../../services/authService';

const money = (value?: number) => `${Number(value || 0).toLocaleString('vi-VN')} đ`;
const numberText = (value?: number) => Number(value || 0).toLocaleString('vi-VN');
const dateTime = (value?: string | null) => value ? new Date(value).toLocaleString('vi-VN') : '—';

const moduleLabel = (key: string) => ({
  members: 'Hội viên',
  payments: 'Thanh toán',
  attendance: 'Check-in',
  care: 'Chăm sóc',
  entitlements: 'Quyền lợi',
  schedule: 'Lịch tập',
  staff: 'Nhân sự',
  shift_reconciliation: 'Đối soát ca',
  reports: 'Báo cáo',
  audit_log: 'Nhật ký hệ thống',
}[key] || key.replaceAll('_', ' '));

const moduleStatus = (value: unknown) => {
  const text = String(value || '').toLowerCase();
  if (text.includes('api') || text.includes('backed') || text.includes('real')) return 'Dữ liệu thật';
  if (text === 'ok' || text === 'active') return 'Đang hoạt động';
  return String(value || 'Đang hoạt động');
};

const severityTone = (severity?: string): 'blue' | 'green' | 'red' | 'amber' | 'purple' | 'orange' | 'slate' => {
  if (severity === 'CRITICAL' || severity === 'HIGH') return 'red';
  if (severity === 'WARNING') return 'amber';
  return 'blue';
};

const statusTone = (status?: string): 'blue' | 'green' | 'red' | 'amber' | 'purple' | 'orange' | 'slate' => {
  const normalized = (status || '').toLowerCase();
  if (normalized.includes('quá') || normalized.includes('nợ') || normalized.includes('thất') || normalized.includes('cao')) return 'red';
  if (normalized.includes('chờ') || normalized.includes('mới') || normalized.includes('đang')) return 'amber';
  if (normalized.includes('duyệt') || normalized.includes('thành') || normalized.includes('ổn')) return 'green';
  return 'blue';
};

type KpiCard = { label: string; value: string; helper: string; icon: LucideIcon; tone: 'blue' | 'green' | 'red' | 'purple' | 'amber' | 'cyan'; href: string };

function buildKpis(data: ManagerDashboardData): KpiCard[] {
  const k = data.kpis;
  return [
    { label: 'Doanh thu tháng', value: money(k.revenue_month), helper: `Hôm nay: ${money(k.revenue_today)}`, icon: CreditCard, tone: 'blue', href: '/manager/payments' },
    { label: 'Hội viên đang tập', value: numberText(k.active_members), helper: `Mới trong tháng: ${numberText(k.new_members_month)}`, icon: Users, tone: 'green', href: '/manager/members' },
    { label: 'Check-in hôm nay', value: numberText(k.checkins_today), helper: `Từ chối: ${numberText(k.rejected_checkins_today)}`, icon: QrCode, tone: 'cyan', href: '/manager/attendance' },
    { label: 'Phiếu chăm sóc', value: numberText(k.open_care_tickets), helper: `Quá hạn: ${numberText(k.overdue_care_tickets)}`, icon: HeartHandshake, tone: 'red', href: '/manager/care' },
    { label: 'Chờ duyệt ca', value: numberText(k.pending_shift_approvals), helper: 'Đối soát tiền mặt', icon: CalendarClock, tone: 'amber', href: '/manager/shifts' },
    { label: 'Công nợ mở', value: money(k.open_debt_amount), helper: `Quyền lợi cần chú ý: ${numberText(k.entitlement_alerts)}`, icon: WalletCards, tone: 'purple', href: '/manager/payments' },
  ];
}

function QuickLink({ to, children }: { to: string; children: string }) {
  return <Link to={to} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-black text-slate-700 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700">{children}<ArrowRight className="h-3.5 w-3.5" /></Link>;
}

function DashboardQuickAction({ to, icon, title, subtitle, tone = 'blue' }: { to: string; icon: ReactNode; title: string; subtitle: string; tone?: 'blue'|'emerald'|'amber'|'indigo'|'rose'|'violet'|'cyan'|'slate' }) {
  const tones = {
    blue: { wrapper: 'bg-blue-50/50 border-blue-100 hover:border-blue-300 hover:bg-blue-50 hover:shadow-blue-100/50', iconBg: 'bg-blue-100 text-blue-700 group-hover:bg-white' },
    emerald: { wrapper: 'bg-emerald-50/50 border-emerald-100 hover:border-emerald-300 hover:bg-emerald-50 hover:shadow-emerald-100/50', iconBg: 'bg-emerald-100 text-emerald-700 group-hover:bg-white' },
    amber: { wrapper: 'bg-amber-50/50 border-amber-100 hover:border-amber-300 hover:bg-amber-50 hover:shadow-amber-100/50', iconBg: 'bg-amber-100 text-amber-700 group-hover:bg-white' },
    indigo: { wrapper: 'bg-indigo-50/50 border-indigo-100 hover:border-indigo-300 hover:bg-indigo-50 hover:shadow-indigo-100/50', iconBg: 'bg-indigo-100 text-indigo-700 group-hover:bg-white' },
    rose: { wrapper: 'bg-rose-50/50 border-rose-100 hover:border-rose-300 hover:bg-rose-50 hover:shadow-rose-100/50', iconBg: 'bg-rose-100 text-rose-700 group-hover:bg-white' },
    violet: { wrapper: 'bg-violet-50/50 border-violet-100 hover:border-violet-300 hover:bg-violet-50 hover:shadow-violet-100/50', iconBg: 'bg-violet-100 text-violet-700 group-hover:bg-white' },
    cyan: { wrapper: 'bg-cyan-50/50 border-cyan-100 hover:border-cyan-300 hover:bg-cyan-50 hover:shadow-cyan-100/50', iconBg: 'bg-cyan-100 text-cyan-700 group-hover:bg-white' },
    slate: { wrapper: 'bg-slate-50/50 border-slate-100 hover:border-slate-300 hover:bg-slate-50 hover:shadow-slate-100/50', iconBg: 'bg-slate-100 text-slate-700 group-hover:bg-white' },
  };
  const t = tones[tone];

  return (
    <Link to={to} className={`group flex items-center gap-4 rounded-2xl border p-4 transition hover:-translate-y-0.5 hover:shadow-md ${t.wrapper}`}>
      <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition group-hover:shadow-sm ${t.iconBg}`}>
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <h4 className="truncate font-black text-slate-900">{title}</h4>
        <p className="truncate text-xs font-semibold text-slate-500">{subtitle}</p>
      </div>
      <ChevronRight className="h-5 w-5 text-slate-300 transition group-hover:text-slate-400" />
    </Link>
  );
}

export function ManagerDashboard() {
  const user = authService.getCurrentUser();
  const [data, setData] = useState<ManagerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      setLoading(true);
      const res = await managerAnalyticsApi.dashboard();
      setData(res);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);
  if (!user) return null;

  return (
    <DashboardShell topNav={<ManagerTopNav active="overview" user={user} />}>
      <div className="mx-auto max-w-[1440px] space-y-6">
        <PageHeader
          variant="gradient"
          title="Tổng quan vận hành"
          description="Tổng hợp nhanh tình hình hội viên, doanh thu, check-in, lịch tập, chăm sóc và ca làm việc."
          icon={<BarChart3 className="h-7 w-7" />}
          actions={<button onClick={() => void load()} className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-6 py-2.5 text-sm font-black text-white shadow-sm transition hover:bg-slate-800"><RefreshCw className="h-4 w-4" />Tải lại</button>}
        />

        {loading ? <PageLoadingState title="Đang tải tổng quan vận hành" description="FitCore đang tổng hợp dữ liệu mới nhất từ database." /> : null}
        {error ? <PageErrorState description={error} onRetry={() => void load()} /> : null}

        {data ? (
          <>
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
              {buildKpis(data).map((kpi) => <Link key={kpi.label} to={kpi.href} className="block transition hover:-translate-y-0.5"><StatCard {...kpi} /></Link>)}
            </section>

            <section className="pt-2">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Zap className="h-5 w-5 text-amber-500" />
                  <h3 className="font-black text-slate-900">Thao tác nhanh</h3>
                </div>
                <span className="text-xs font-semibold text-slate-500">Truy cập nhanh các chức năng quản lý cốt lõi.</span>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                <DashboardQuickAction tone="blue" to="/manager/members" icon={<Users className="h-6 w-6" />} title="Hội viên" subtitle="Hồ sơ 360 & dữ liệu" />
                <DashboardQuickAction tone="cyan" to="/manager/staff" icon={<CheckCircle2 className="h-6 w-6" />} title="Nhân sự" subtitle="Phân quyền & theo dõi" />
                <DashboardQuickAction tone="amber" to="/manager/schedule" icon={<CalendarClock className="h-6 w-6" />} title="Lịch tập" subtitle="Theo dõi PT & Lớp" />
                <DashboardQuickAction tone="emerald" to="/manager/packages" icon={<WalletCards className="h-6 w-6" />} title="Gói tập" subtitle="Cấu hình & giá bán" />
                
                <DashboardQuickAction tone="indigo" to="/manager/payments" icon={<CreditCard className="h-6 w-6" />} title="Tài chính" subtitle="Hóa đơn & công nợ" />
                <DashboardQuickAction tone="violet" to="/manager/attendance" icon={<QrCode className="h-6 w-6" />} title="Check-in" subtitle="Lịch sử ra vào cửa" />
                <DashboardQuickAction tone="rose" to="/manager/care" icon={<HeartHandshake className="h-6 w-6" />} title="Chăm sóc" subtitle="Xử lý phiếu khiếu nại" />
                <DashboardQuickAction tone="slate" to="/manager/entitlements" icon={<ClipboardList className="h-6 w-6" />} title="Quyền lợi" subtitle="Truy vết sổ cái" />
                
                <DashboardQuickAction tone="amber" to="/manager/shifts" icon={<RefreshCw className="h-6 w-6" />} title="Đối soát ca" subtitle="Kiểm duyệt tiền mặt" />
                <DashboardQuickAction tone="blue" to="/manager/reports" icon={<BarChart3 className="h-6 w-6" />} title="Báo cáo" subtitle="Doanh thu & hiệu suất" />
                <DashboardQuickAction tone="emerald" to="/manager/feedback" icon={<MessageSquare className="h-6 w-6" />} title="Góp ý" subtitle="Phản hồi khách hàng" />
                <DashboardQuickAction tone="slate" to="/manager/audit-logs" icon={<History className="h-6 w-6" />} title="Nhật ký" subtitle="Lịch sử hệ thống" />
              </div>
            </section>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center gap-2 font-black text-slate-900"><ClipboardList className="h-4 w-4" /><h3>Việc cần xử lý</h3></div>
                {data.approval_items.length === 0 ? <EmptyState title="Không có việc gấp" description="Khi có ca lệch tiền, ticket quá hạn hoặc công nợ cần xử lý, hệ thống sẽ hiển thị tại đây." /> : (
                  <div className="max-h-[360px] space-y-3 overflow-y-auto pr-1">
                    {data.approval_items.slice(0, 12).map((item, idx) => (
                      <div key={`${item.type}-${idx}`} className="grid gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-3 transition hover:border-blue-100 hover:bg-blue-50/50 sm:grid-cols-[112px_1fr_auto] sm:items-center">
                        <StatusBadge tone={statusTone(item.status)}>{item.type}</StatusBadge>
                        <div className="min-w-0">
                          <p className="truncate font-extrabold text-slate-950">{item.title}</p>
                          <p className="mt-1 text-xs font-semibold text-slate-500">{item.owner} • {dateTime(item.created_at)}</p>
                        </div>
                        <p className="text-sm font-black text-slate-700">{typeof item.amount === 'number' && Math.abs(item.amount) > 1000 ? money(item.amount) : item.amount}</p>
                      </div>
                    ))}
                  </div>
                )}
                <div className="mt-4 flex flex-wrap gap-2"><QuickLink to="/manager/shifts">Duyệt ca</QuickLink><QuickLink to="/manager/care">Chăm sóc</QuickLink><QuickLink to="/manager/payments">Công nợ</QuickLink></div>
              </section>

              <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center gap-2 font-black text-slate-900"><AlertTriangle className="h-4 w-4" /><h3>Hội viên cần chú ý</h3></div>
                <div className="max-h-[360px] overflow-y-auto pr-1">
                  {data.attention_members.length === 0 ? <EmptyState title="Không có hội viên rủi ro" description="Các tín hiệu công nợ, sắp hết hạn hoặc lâu chưa check-in sẽ xuất hiện ở đây." /> : (
                    <div className="space-y-2">
                      {data.attention_members.slice(0, 10).map((member) => (
                        <Link to="/manager/care" key={`${member.member_code}-${member.reason}`} className="grid grid-cols-[1fr_auto] gap-3 rounded-2xl border border-slate-100 bg-white p-3 transition hover:border-blue-100 hover:bg-blue-50/40">
                          <div className="min-w-0"><p className="truncate font-extrabold text-slate-950">{member.member_name}</p><p className="text-xs font-semibold text-slate-500">{member.member_code} • {member.phone}</p><div className="mt-2"><StatusBadge tone={statusTone(member.reason)}>{member.reason}</StatusBadge></div></div>
                          <div className="text-right"><p className="text-xl font-black text-slate-950">{member.risk_score}</p><p className="text-xs font-bold text-slate-500">{member.risk_level}</p><p className="mt-2 text-xs font-semibold text-slate-500">{member.assigned_to}</p></div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
              <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center gap-2 font-black text-slate-900"><WalletCards className="h-4 w-4" /><h3>Công nợ đang mở</h3></div>
                <div className="max-h-[300px] overflow-y-auto pr-1">
                  {data.debt_members.length === 0 ? <EmptyState title="Không có công nợ" description="Các hóa đơn chưa thanh toán sẽ xuất hiện ở đây." /> : (
                    <div className="space-y-2">
                      {data.debt_members.slice(0, 8).map((item) => (
                        <Link to="/manager/payments" key={item.invoice_code} className="grid grid-cols-[1fr_auto] gap-3 rounded-2xl border border-slate-100 bg-white p-3 transition hover:border-rose-100 hover:bg-rose-50/30">
                          <div className="min-w-0"><p className="truncate font-extrabold text-slate-950">{item.member_name}</p><p className="font-mono text-xs font-bold text-slate-500">{item.member_code} • {item.invoice_code}</p></div>
                          <div className="text-right"><p className="font-black text-rose-600">{money(item.amount)}</p><p className="text-xs text-slate-500">Hạn: {item.due_date || '—'}</p></div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center gap-2 font-black text-slate-900"><CalendarClock className="h-4 w-4" /><h3>Lịch hôm nay</h3></div>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <Link to="/manager/schedule" className="rounded-2xl bg-blue-50 p-4 transition hover:bg-blue-100"><p className="text-2xl font-black text-blue-700">{data.schedule_today.pt_bookings}</p><p className="mt-1 text-xs font-bold text-blue-600">Buổi PT</p></Link>
                  <Link to="/manager/schedule" className="rounded-2xl bg-emerald-50 p-4 transition hover:bg-emerald-100"><p className="text-2xl font-black text-emerald-700">{data.schedule_today.class_sessions}</p><p className="mt-1 text-xs font-bold text-emerald-600">Lớp nhóm</p></Link>
                  <Link to="/manager/schedule" className="rounded-2xl bg-violet-50 p-4 transition hover:bg-violet-100"><p className="text-2xl font-black text-violet-700">{data.schedule_today.class_bookings}</p><p className="mt-1 text-xs font-bold text-violet-600">Đăng ký lớp</p></Link>
                </div>
              </section>

              <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
                <div className="mb-4 flex items-center gap-2 font-black text-slate-900"><HeartHandshake className="h-4 w-4" /><h3>Lý do chăm sóc phổ biến</h3></div>
                <div className="space-y-3">
                  {data.care_reason_breakdown.slice(0, 6).map((row) => {
                    const max = Math.max(...data.care_reason_breakdown.map((x) => x.count), 1);
                    return <div key={row.reason}><div className="mb-1 flex justify-between text-xs font-bold text-slate-600"><span>{row.label}</span><span>{row.count}</span></div><div className="h-2 rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-500" style={{ width: `${Math.max(8, Math.round((row.count / max) * 100))}%` }} /></div></div>;
                  })}
                </div>
              </section>
            </div>
          </>
        ) : null}
      </div>
    </DashboardShell>
  );
}
