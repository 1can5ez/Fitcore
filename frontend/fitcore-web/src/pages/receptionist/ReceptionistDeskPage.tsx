import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Banknote, CalendarDays, CheckCircle2, Clock3, CreditCard, LogOut, QrCode, ReceiptText, Search, UserPlus, UsersRound, XCircle } from 'lucide-react';
import { ReceptionistTopNav } from '../../components/receptionist/ReceptionistTopNav';
import { Alert, EmptyState } from '../../shared/components/business';
import { DashboardShell, PageHeader, PageSection } from '../../shared/components/layout';
import { Badge, Button, Card, Input, Select, Table, TableBody, TableCell, TableContainer, TableHead, TableHeader, TableRow, Textarea } from '../../shared/components/ui';
import { authService } from '../../services/authService';
import { receptionistDeskApi } from '../../api/adapters/receptionistDeskApi';
import { HttpError } from '../../api/httpClient';
import type { DeskActivityLog, DeskAlert, DeskCheckinPreview, DeskContext, DeskEntitlementSummary, DeskQueueItem, DeskSummaryResponse, DeskTransaction, RecentCheckInRow } from '../../api/types/receptionistDesk';

const money = (value?: number) => new Intl.NumberFormat('vi-VN').format(value ?? 0) + 'đ';
const dateTime = (value?: string) => value ? new Date(value).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '-';
const dateOnly = (value?: string | null) => value ? new Date(value).toLocaleDateString('vi-VN') : '';
const daysUntil = (value?: string | null) => {
  if (!value) return 0;
  const today = new Date();
  const target = new Date(value);
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.max(Math.round((target.getTime() - today.getTime()) / 86400000), 0);
};

const normalizeEntitlements = (preview: DeskCheckinPreview | null): DeskEntitlementSummary[] => {
  if (!preview) return [];
  if (preview.entitlements_summary?.length) return preview.entitlements_summary;
  const grouped = new Map<string, DeskEntitlementSummary>();
  preview.entitlements.forEach((item) => {
    const key = item.type || item.label;
    const existing = grouped.get(key);
    if (existing) {
      if (key === 'GYM_ACCESS' && item.expiry_date) {
        if (!existing.expiry_date || item.expiry_date > existing.expiry_date) {
          existing.expiry_date = item.expiry_date;
          existing.remaining = daysUntil(item.expiry_date);
        }
      } else {
        existing.remaining += Number(item.remaining || 0);
      }
      existing.breakdown_count = (existing.breakdown_count || 1) + 1;
      return;
    }
    grouped.set(key, { type: key, label: item.label, remaining: key === 'GYM_ACCESS' && item.expiry_date ? daysUntil(item.expiry_date) : Number(item.remaining || 0), unit: item.unit, status_label: Number(item.remaining || 0) > 0 ? 'Đang hoạt động' : 'Không khả dụng', breakdown_count: 1, expiry_date: item.expiry_date });
  });
  return Array.from(grouped.values());
};

const quickActions = [
  { label: 'Tạo hội viên', route: '/receptionist/members', icon: UserPlus, permission: 'can_create_member' as const },
  { label: 'Bán/gia hạn gói', route: '/receptionist/sell-package', icon: CreditCard, permission: 'can_sell_package' as const },
  { label: 'Đặt lịch PT', route: '/receptionist/bookings', icon: CalendarDays, permission: 'can_create_booking' as const },
  { label: 'Lớp nhóm', route: '/receptionist/bookings', icon: UsersRound, permission: 'can_create_booking' as const },
  { label: 'Xem hóa đơn', route: '/receptionist/invoices', icon: ReceiptText, permission: null },
  { label: 'Đóng ca', route: '/receptionist/shift-close', icon: LogOut, permission: 'can_close_shift' as const },
];

type ModalMode = 'open-shift' | 'close-shift' | 'queue' | null;

function KpiCard({ label, value, hint, className, icon }: { label: string; value: string; hint: string; className: string; icon: ReactNode }) {
  return <div className={`rounded-[2rem] overflow-hidden border-0 p-6 text-white shadow-xl ${className}`}><div className="flex items-center gap-5"><span className="rounded-full bg-white/20 p-4 ring-1 ring-white/30">{icon}</span><div><p className="text-sm font-bold text-white/90">{label}</p><p className="mt-1 text-3xl font-black">{value}</p><p className="mt-1 text-xs font-semibold text-white/80">{hint}</p></div></div></div>;
}

function FriendlyError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <Alert variant="error" title={message}><Button variant="secondary" onClick={onRetry}>Thử lại</Button></Alert>;
}

export function ReceptionistDeskPage() {
  const user = authService.getCurrentUser();
  const navigate = useNavigate();
  const [context, setContext] = useState<DeskContext | null>(null);
  const [summary, setSummary] = useState<DeskSummaryResponse | null>(null);
  const [recent, setRecent] = useState<RecentCheckInRow[]>([]);
  const [alerts, setAlerts] = useState<DeskAlert[]>([]);
  const [queue, setQueue] = useState<DeskQueueItem[]>([]);
  const [transactions, setTransactions] = useState<DeskTransaction[]>([]);
  const [logs, setLogs] = useState<DeskActivityLog[]>([]);
  const [query, setQuery] = useState('');
  const [preview, setPreview] = useState<DeskCheckinPreview | null>(null);
  const [checking, setChecking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [checkinError, setCheckinError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [modal, setModal] = useState<ModalMode>(null);
  const [shiftName, setShiftName] = useState('Ca A');
  const [openingCash, setOpeningCash] = useState(1000000);
  const [closingCash, setClosingCash] = useState(0);
  const [modalNote, setModalNote] = useState('');
  const [queueType, setQueueType] = useState('RENEW_PACKAGE');
  const [queueMemberCode, setQueueMemberCode] = useState('');
  const [queueMemberName, setQueueMemberName] = useState('');

  const loadDeskData = async () => {
    setLoadError('');
    try {
      const [ctx, sum, recentRows, alertRows, queueRows, transactionRows, logRows] = await Promise.all([
        receptionistDeskApi.fetchDeskContext(),
        receptionistDeskApi.fetchDeskSummary(),
        receptionistDeskApi.fetchRecentCheckins(),
        receptionistDeskApi.fetchDeskAlerts(),
        receptionistDeskApi.fetchDeskQueue(),
        receptionistDeskApi.fetchDeskTransactions(),
        receptionistDeskApi.fetchDeskActivityLogs(),
      ]);
      setContext(ctx);
      setSummary(sum);
      setRecent(recentRows.results);
      setAlerts(alertRows.results);
      setQueue(queueRows.results);
      setTransactions(transactionRows.results);
      setLogs(logRows.results);
      setClosingCash(ctx.current_shift?.expected_cash ?? 0);
    } catch (error) {
      setLoadError(error instanceof HttpError ? error.message : 'Không tải được dữ liệu quầy lễ tân. Vui lòng thử lại.');
    }
  };

  useEffect(() => { void loadDeskData(); }, []);

  const kpis = useMemo(() => [
    { label: 'Check-in hôm nay', value: String(summary?.checkins_today ?? '—'), hint: 'Dữ liệu hệ thống', className: 'bg-gradient-to-br from-blue-500 to-sky-600', icon: <QrCode className="h-6 w-6" /> },
    { label: 'Thành công', value: String(summary?.checkins_success ?? '—'), hint: 'Hợp lệ trong ngày', className: 'bg-gradient-to-br from-cyan-500 to-teal-500', icon: <CheckCircle2 className="h-6 w-6" /> },
    { label: 'Bị từ chối', value: String(summary?.checkins_rejected ?? '—'), hint: 'Cần xử lý tại quầy', className: 'bg-gradient-to-br from-emerald-500 to-green-600', icon: <XCircle className="h-6 w-6" /> },
    { label: 'Doanh thu ca', value: summary ? money(summary.shift_revenue).replace('000.000đ', ' triệu') : '—', hint: 'Theo giao dịch trong ca', className: 'bg-gradient-to-br from-amber-400 to-orange-500', icon: <Banknote className="h-6 w-6" /> },
    { label: 'Giao dịch ca', value: String(summary?.shift_transactions ?? '—'), hint: 'Hóa đơn / thanh toán', className: 'bg-gradient-to-br from-rose-500 to-pink-600', icon: <ReceiptText className="h-6 w-6" /> },
    { label: 'Ca hiện tại', value: summary?.current_shift_name ?? '—', hint: summary?.current_shift_time || 'Chưa mở ca', className: 'bg-gradient-to-br from-indigo-500 to-violet-600', icon: <Clock3 className="h-6 w-6" /> },
  ], [summary]);

  if (!user) return null;

  const handleValidate = async () => {
    if (!query.trim()) {
      setCheckinError('Vui lòng nhập mã hội viên, SĐT hoặc quét QR.');
      return;
    }
    setChecking(true); setCheckinError(''); setSuccessMessage(''); setPreview(null);
    try {
      setPreview(await receptionistDeskApi.validateDeskCheckin({ input_value: query.trim() }));
    } catch (error) {
      setCheckinError(error instanceof HttpError ? error.message : 'Không kiểm tra được hội viên. Vui lòng thử lại.');
    } finally { setChecking(false); }
  };

  const handleConfirm = async () => {
    if (!query.trim() || !preview || !preview.can_checkin) return;
    setConfirming(true); setCheckinError('');
    try {
      const result = await receptionistDeskApi.confirmDeskCheckin({ input_value: query.trim() });
      setSuccessMessage(result.result === 'VALID' ? 'Đã xác nhận check-in thành công.' : `Đã ghi nhận check-in bị từ chối: ${result.reason_label}`);
      await loadDeskData();
    } catch (error) {
      setCheckinError(error instanceof HttpError ? error.message : 'Không xác nhận được check-in. Vui lòng thử lại.');
    } finally { setConfirming(false); }
  };

  const handleOpenShift = async () => {
    await receptionistDeskApi.openDeskShift({ name: shiftName, opening_cash: openingCash, note: modalNote });
    setModal(null); setModalNote(''); await loadDeskData();
  };

  const handleCloseShift = async () => {
    await receptionistDeskApi.closeDeskShift({ shift_id: context?.current_shift?.id, closing_cash: closingCash, note: modalNote });
    setModal(null); setModalNote(''); await loadDeskData();
  };

  const handleCreateQueue = async () => {
    await receptionistDeskApi.createQueueItem({ request_type: queueType, member_code: queueMemberCode, member_name: queueMemberName, note: modalNote });
    setModal(null); setModalNote(''); setQueueMemberCode(''); setQueueMemberName(''); await loadDeskData();
  };

  const shift = context?.current_shift;
  const permissions = context?.permissions;
  const previewEntitlements = normalizeEntitlements(preview);

  return <DashboardShell topNav={<ReceptionistTopNav active="desk" user={user} />} className="w-full max-w-full overflow-x-hidden bg-[#eef4f8] font-sans text-slate-800" mainClassName="mx-auto w-full max-w-[1520px] space-y-5 px-4 py-5 sm:px-6 lg:px-8">
    <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
      <PageHeader variant="gradient" title="Quầy lễ tân" description="Check-in hội viên, xử lý giao dịch và vận hành ca làm việc." icon={<QrCode className="h-7 w-7" />} />
      {context ? <div className="flex flex-wrap items-center gap-3"><div className="flex items-center gap-3 rounded-[2rem] border border-slate-100 bg-white px-5 py-3 shadow-sm"><div className="grid h-12 w-12 place-items-center rounded-full bg-slate-900 text-lg font-black text-white">{context.staff.full_name.slice(0, 1)}</div><div><p className="font-black text-slate-900">{context.staff.full_name} <span className="ml-1 inline-block h-2 w-2 rounded-full bg-emerald-500" /></p><p className="text-xs font-semibold text-slate-500">{context.staff.staff_code} · {context.staff.role_label} · {context.staff.branch_name}</p></div></div>{shift?.status === 'OPEN' ? <button className="inline-flex items-center rounded-full bg-rose-600 px-5 py-3 text-sm font-black text-white shadow-sm transition-all hover:bg-rose-700" onClick={() => setModal('close-shift')}><LogOut className="mr-2 h-4 w-4" /> Đóng ca</button> : <button className="rounded-full bg-blue-600 px-5 py-3 text-sm font-black text-white shadow-sm transition-all hover:bg-blue-700" onClick={() => setModal('open-shift')}>Mở ca</button>}<button className="inline-flex items-center rounded-full border border-slate-200 bg-white px-5 py-3 text-sm font-black text-slate-700 transition-all hover:bg-slate-50" onClick={() => document.getElementById('shift-transactions')?.scrollIntoView({ behavior: 'smooth' })}><ReceiptText className="mr-2 h-4 w-4" /> Xem giao dịch ca</button></div> : null}
    </div>
    {loadError ? <FriendlyError message={loadError} onRetry={() => void loadDeskData()} /> : null}

    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">{kpis.map((kpi) => <KpiCard key={kpi.label} {...kpi} />)}</section>

    <section className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(360px,0.75fr)]">
      <div className="space-y-6">
        <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center gap-2"><Clock3 className="h-5 w-5 text-slate-400" /><h2 className="text-xl font-black text-slate-900">Ca làm việc hiện tại</h2></div>
          {shift ? <div className="space-y-4"><Alert variant="info" title="Ca đang mở, có thể check-in và xử lý giao dịch." /><div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[
            ['Lễ tân mở ca', shift.opened_by_name], ['Mã ca', shift.shift_code], ['Mở ca lúc', dateTime(shift.opened_at)], ['Tiền đầu ca', money(shift.opening_cash)], ['Tiền mặt trong ca', money(shift.cash_sales)], ['Chuyển khoản', money(shift.transfer_sales)], ['Tạm tính cuối ca', money(shift.expected_cash)], ['Trạng thái', shift.status_label],
          ].map(([label, value]) => <div key={label} className="rounded-2xl border border-slate-100 bg-slate-50 p-4"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</p><p className="mt-1 text-sm font-black text-slate-900">{value}</p></div>)}</div></div> : <EmptyState title="Chưa có ca đang mở." description="Mở ca để bắt đầu ghi nhận giao dịch tiền mặt và check-in theo ca." action={<button className="mt-3 rounded-full bg-blue-600 px-5 py-2 font-bold text-white transition-all hover:bg-blue-700" onClick={() => setModal('open-shift')}>Mở ca</button>} />}
        </div>

        <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center gap-2"><QrCode className="h-5 w-5 text-slate-400" /><h2 className="text-xl font-black text-slate-900">Check-in hội viên</h2></div>
          <p className="mb-5 text-sm text-slate-500">Quét QR, nhập mã hội viên hoặc SĐT để kiểm tra quyền vào phòng.</p>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
            <div className="relative">
              <Search className="absolute left-4 top-3.5 h-5 w-5 text-slate-400" />
              <input className="h-12 w-full rounded-full border border-slate-200 pl-11 pr-4 font-semibold outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" value={query} placeholder="Nhập mã hội viên, SĐT hoặc quét QR..." onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') void handleValidate(); }} />
            </div>
            <button className="h-12 rounded-full bg-blue-600 px-6 font-black text-white shadow-sm transition-all hover:bg-blue-700 disabled:opacity-50 disabled:grayscale" onClick={() => void handleValidate()} disabled={checking || !permissions?.can_checkin}>{checking ? 'Đang kiểm tra...' : 'Kiểm tra'}</button>
          </div>
          {checkinError ? <div className="mt-5"><Alert variant="error" title={checkinError} /></div> : null}
          {successMessage ? <div className="mt-5"><Alert variant="success" title={successMessage} /></div> : null}
          {preview ? <div className={`mt-5 rounded-2xl border p-5 ${preview.can_checkin ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'}`}><div className="flex flex-wrap items-start justify-between gap-4"><div><div className="flex flex-wrap items-center gap-3"><h3 className="text-2xl font-black text-slate-900">{preview.member?.name ?? 'Không xác định'}</h3><span className={`rounded-full px-3 py-1 text-xs font-bold ${preview.can_checkin ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>{preview.result_label}</span></div><p className="mt-2 text-sm font-semibold text-slate-600">{preview.member?.member_code ?? query} · {preview.message}</p></div><button className={`rounded-full px-6 py-3 font-black text-white shadow-sm transition-all disabled:opacity-50 disabled:grayscale ${preview.can_checkin ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-slate-400'}`} onClick={() => void handleConfirm()} disabled={confirming || !preview.can_checkin}>{preview.can_checkin ? (confirming ? 'Đang ghi nhận...' : 'Xác nhận check-in') : 'Không thể check-in'}</button></div><div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"><div className="rounded-2xl border border-white bg-white/60 p-4 shadow-sm"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Gói hiện tại</p><p className="mt-1 font-black text-slate-900">{preview.current_package?.package_display_label ?? preview.current_package?.name ?? '-'}</p>{preview.current_package?.latest_membership_end_date || preview.current_package?.end_date ? <p className="mt-1 text-xs font-semibold text-slate-500">Hạn dùng đến: {dateOnly(preview.current_package?.latest_membership_end_date ?? preview.current_package?.end_date)}</p> : null}</div><div className="rounded-2xl border border-white bg-white/60 p-4 shadow-sm"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Trạng thái</p><p className="mt-1 font-black text-slate-900">{preview.member?.status_label ?? '-'}</p></div><div className="rounded-2xl border border-white bg-white/60 p-4 shadow-sm"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Công nợ</p><p className="mt-1 font-black text-slate-900">{money(preview.debt_amount)}</p></div>{previewEntitlements.map((entitlement) => <div key={entitlement.type || entitlement.label} className="rounded-2xl border border-white bg-white/60 p-4 shadow-sm"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">{entitlement.label}</p><p className="mt-1 font-black text-slate-900">{entitlement.remaining} {entitlement.unit}</p>{entitlement.expiry_date ? <p className="mt-1 text-xs font-semibold text-slate-500">Hiệu lực đến: {dateOnly(entitlement.expiry_date)}</p> : entitlement.status_label ? <p className="mt-1 text-xs font-semibold text-slate-500">{entitlement.status_label}</p> : null}</div>)}</div><div className="mt-5 flex flex-wrap gap-3"><button className="rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-bold text-slate-700 transition-all hover:bg-slate-50" onClick={() => navigate('/receptionist/members')}>Xem hồ sơ</button><button className="rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-bold text-slate-700 transition-all hover:bg-slate-50 disabled:opacity-50 disabled:grayscale" disabled={!permissions?.can_sell_package} onClick={() => navigate('/receptionist/sell-package')}>Bán/gia hạn gói</button><button className="rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-bold text-slate-700 transition-all hover:bg-slate-50" onClick={() => navigate('/receptionist/care')}>Tạo phiếu chăm sóc</button></div></div> : <div className="mt-5"><EmptyState title="Nhập mã hội viên hoặc quét QR để kiểm tra." description="Kết quả quyền lợi, công nợ và trạng thái check-in sẽ hiển thị tại đây." /></div>}
        </div>

        <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center gap-2"><CreditCard className="h-5 w-5 text-slate-400" /><h2 className="text-xl font-black text-slate-900">Thao tác nhanh</h2></div>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">{quickActions.map((action) => { const Icon = action.icon; const disabled = action.permission ? !permissions?.[action.permission] : false; return <button key={action.label} className="flex h-24 flex-col items-center justify-center rounded-2xl border border-slate-100 bg-white p-2 text-xs font-bold text-slate-700 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md hover:border-blue-200 disabled:opacity-50 disabled:grayscale disabled:hover:translate-y-0 disabled:hover:shadow-sm" disabled={disabled} onClick={() => navigate(action.route)}><Icon className="mb-2 h-7 w-7 text-blue-500" />{action.label}</button>; })}</div>
        </div>
      </div>

      <div className="space-y-6">
        <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center gap-2"><Clock3 className="h-5 w-5 text-slate-400" /><h2 className="text-xl font-black text-slate-900">Check-in gần đây</h2></div>
          {recent.length === 0 ? <EmptyState title="Ca hiện tại chưa có check-in." description="Các KPI phía trên đang tính theo toàn ngày." /> : <div className="space-y-3">{recent.slice(0, 7).map((item) => <div key={item.id} className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/50 p-4"><Clock3 className="h-5 w-5 text-slate-400" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-black">{item.member_name}</p><p className="mt-1 text-xs font-semibold text-slate-500">{item.time} · {item.member_code}</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold ${item.result === 'VALID' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>{item.result_label}</span></div>)}</div>}
        </div>
        <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center gap-2"><AlertCircle className="h-5 w-5 text-slate-400" /><h2 className="text-xl font-black text-slate-900">Cảnh báo cần xử lý</h2></div>
          {alerts.length === 0 ? <EmptyState title="Chưa có cảnh báo cần xử lý." description="Hệ thống chưa phát hiện vấn đề cần lễ tân xử lý." /> : <div className="space-y-3">{alerts.map((item) => <div key={item.type} className="flex items-center gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"><AlertCircle className={`h-6 w-6 ${item.severity === 'DANGER' ? 'text-rose-500' : item.severity === 'WARNING' ? 'text-amber-500' : 'text-blue-500'}`} /><div className="min-w-0 flex-1"><p className="font-black text-slate-900">{item.title}</p><p className="mt-1 text-xs font-semibold text-slate-500">{item.description}</p></div><span className="text-2xl font-black text-slate-900">{item.count}</span></div>)}</div>}
        </div>
        <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center justify-between"><div className="flex items-center gap-2"><UsersRound className="h-5 w-5 text-slate-400" /><h2 className="text-xl font-black text-slate-900">Hàng chờ tại quầy</h2></div><button className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-all hover:bg-slate-50" onClick={() => setModal('queue')}>Thêm hàng chờ</button></div>
          {queue.length === 0 ? <EmptyState title="Không có hàng chờ tại quầy." description="Khi tạo yêu cầu tại quầy, danh sách sẽ hiển thị tại đây." /> : <div className="space-y-3">{queue.slice(0, 5).map((item, index) => <div key={item.id} className="flex items-center gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-all hover:shadow-md hover:border-blue-100"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-50 text-sm font-black text-blue-600 ring-1 ring-blue-100">{index + 1}</span><div className="min-w-0 flex-1"><p className="font-black text-slate-900">{item.request_type_label}</p><p className="mt-1 truncate text-xs font-semibold text-slate-500">{item.member_name}</p></div><span className="shrink-0 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700 ring-1 ring-amber-100">{item.waiting_minutes} phút</span></div>)}</div>}
        </div>
      </div>
    </section>

    <section id="shift-transactions" className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(360px,0.75fr)]">
      <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-2"><ReceiptText className="h-5 w-5 text-slate-400" /><h2 className="text-xl font-black text-slate-900">Giao dịch gần đây trong ca</h2></div>
        {transactions.length === 0 ? <EmptyState title="Chưa có giao dịch trong ca." description="Giao dịch từ hóa đơn/thanh toán thật sẽ hiển thị tại đây." /> : <div className="overflow-x-auto rounded-2xl border border-slate-100"><table className="w-full text-sm"><thead className="bg-slate-50 text-xs font-black uppercase tracking-wider text-slate-500"><tr>{['Mã HĐ', 'Hội viên', 'Loại', 'Thanh toán', 'Giá trị', 'Lễ tân', 'Giờ', 'Trạng thái', 'Chi tiết'].map((h) => <th key={h} className="whitespace-nowrap px-4 py-4 text-left">{h}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{transactions.map((item) => <tr key={item.id} className="transition-colors hover:bg-slate-50/50"><td className="whitespace-nowrap px-4 py-4 font-black text-slate-900">{item.invoice_code}</td><td className="whitespace-nowrap px-4 py-4 font-bold">{item.member_name}</td><td className="whitespace-nowrap px-4 py-4">{item.type_label}</td><td className="whitespace-nowrap px-4 py-4">{item.payment_method_label}</td><td className="whitespace-nowrap px-4 py-4 font-black text-blue-700">{money(item.amount)}</td><td className="whitespace-nowrap px-4 py-4">{item.receptionist_name}</td><td className="whitespace-nowrap px-4 py-4 text-slate-500">{item.time}</td><td className="whitespace-nowrap px-4 py-4"><span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">{item.status_label}</span></td><td className="whitespace-nowrap px-4 py-4"><button className="rounded-full border border-slate-200 px-4 py-1 text-xs font-bold transition-all hover:bg-slate-50 hover:border-slate-300" onClick={() => navigate('/receptionist/invoices')}>Xem</button></td></tr>)}</tbody></table></div>}
      </div>
      <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-2"><Clock3 className="h-5 w-5 text-slate-400" /><h2 className="text-xl font-black text-slate-900">Nhật ký quầy lễ tân</h2></div>
        {logs.length === 0 ? <EmptyState title="Chưa có nhật ký trong ca." description="Thao tác mở/đóng ca, check-in và thanh toán sẽ được ghi nhận." /> : <div className="relative space-y-6 before:absolute before:inset-y-2 before:left-[5px] before:w-0.5 before:bg-slate-100">{logs.map((item) => <div key={item.id} className="relative pl-6"><span className={`absolute left-0 top-1.5 h-3 w-3 rounded-full ring-4 ring-white ${item.severity === 'SUCCESS' ? 'bg-emerald-500 shadow-emerald-200' : item.severity === 'DANGER' ? 'bg-rose-500 shadow-rose-200' : item.severity === 'WARNING' ? 'bg-amber-500 shadow-amber-200' : 'bg-blue-500 shadow-blue-200'} shadow-sm`} /><p className="text-sm font-bold text-slate-900"><span className="mr-3 rounded-md bg-slate-50 px-2 py-1 text-xs font-black text-slate-500">{item.time}</span>{item.action_label}</p></div>)}</div>}
      </div>
    </section>

    {modal ? <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4 backdrop-blur-sm"><div className="w-full max-w-lg rounded-[2rem] bg-white p-8 shadow-2xl"><h3 className="mb-6 text-2xl font-black text-slate-900">{modal === 'open-shift' ? 'Mở ca làm việc' : modal === 'close-shift' ? 'Đóng ca làm việc' : 'Thêm hàng chờ tại quầy'}</h3><div className="space-y-4">{modal === 'open-shift' ? <><label className="block text-sm font-bold text-slate-700">Ca<input className="mt-1 h-12 w-full rounded-2xl border border-slate-200 px-4 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" value={shiftName} onChange={(e) => setShiftName(e.target.value)} /></label><label className="block text-sm font-bold text-slate-700">Tiền đầu ca<div className="relative mt-1"><Banknote className="absolute left-3 top-3 h-5 w-5 text-slate-400" /><input type="number" className="h-12 w-full rounded-2xl border border-slate-200 pl-10 pr-4 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" value={openingCash} onChange={(e) => setOpeningCash(Number(e.target.value))} /></div></label></> : null}{modal === 'close-shift' ? <><div className="rounded-2xl bg-slate-50 p-5"><p className="text-sm font-bold text-slate-500">Tạm tính cuối ca</p><p className="mt-1 text-3xl font-black text-slate-900">{money(shift?.expected_cash)}</p><p className="mt-2 text-xs font-semibold text-slate-500">Chênh lệch: {money(closingCash - (shift?.expected_cash ?? 0))}</p></div><label className="block text-sm font-bold text-slate-700">Tiền thực tế cuối ca<div className="relative mt-1"><Banknote className="absolute left-3 top-3 h-5 w-5 text-slate-400" /><input type="number" className="h-12 w-full rounded-2xl border border-slate-200 pl-10 pr-4 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" value={closingCash} onChange={(e) => setClosingCash(Number(e.target.value))} /></div></label></> : null}{modal === 'queue' ? <><label className="block text-sm font-bold text-slate-700">Loại yêu cầu<select className="mt-1 h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" value={queueType} onChange={(e) => setQueueType(e.target.value)}><option value="RENEW_PACKAGE">Gia hạn gói</option><option value="PT_BOOKING">Đặt lịch PT</option><option value="CLASS_BOOKING">Đăng ký lớp nhóm</option><option value="PAYMENT_DEBT">Xử lý công nợ</option><option value="MEMBER_SUPPORT">Hỗ trợ hội viên</option><option value="OTHER">Khác</option></select></label><label className="block text-sm font-bold text-slate-700">Mã hội viên<input className="mt-1 h-12 w-full rounded-2xl border border-slate-200 px-4 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" value={queueMemberCode} onChange={(e) => setQueueMemberCode(e.target.value)} /></label><label className="block text-sm font-bold text-slate-700">Tên hội viên/khách<input className="mt-1 h-12 w-full rounded-2xl border border-slate-200 px-4 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" value={queueMemberName} onChange={(e) => setQueueMemberName(e.target.value)} /></label></> : null}<label className="block text-sm font-bold text-slate-700">Ghi chú<textarea className="mt-1 w-full rounded-2xl border border-slate-200 p-4 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" rows={3} value={modalNote} onChange={(e) => setModalNote(e.target.value)} /></label></div><div className="mt-8 flex justify-end gap-3"><button className="rounded-full border border-slate-200 px-6 py-3 font-black transition-all hover:bg-slate-50" onClick={() => setModal(null)}>Hủy</button><button className={`rounded-full px-6 py-3 font-black text-white shadow-sm transition-all ${modal === 'close-shift' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-blue-600 hover:bg-blue-700'}`} onClick={() => void (modal === 'open-shift' ? handleOpenShift() : modal === 'close-shift' ? handleCloseShift() : handleCreateQueue())}>{modal === 'close-shift' ? 'Đóng ca' : 'Lưu'}</button></div></div></div> : null}
  </DashboardShell>;
}
