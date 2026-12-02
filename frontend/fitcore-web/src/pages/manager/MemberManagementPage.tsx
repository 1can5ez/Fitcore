import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  Banknote,
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CreditCard,
  FileText,
  HeartHandshake,
  Mail,
  Phone,
  Search,
  ShieldCheck,
  Snowflake,
  UserCircle2,
  Users,
  WalletCards,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { fetchManagerMemberDetail, fetchManagerMemberSummary, fetchManagerMembers } from '../../api/adapters/managerMembersApi';
import { freezeApi } from '../../api/adapters/memberApi';
import { EmptyState, PageErrorState, PageLoadingState } from '../../components/ui/PageState';
import { SectionCard, StatCard, StatusBadge } from '../../shared/components/business';
import { DashboardShell, ManagerTopNav, PageHeader } from '../../shared/components/layout';
import { authService } from '../../services/authService';

type MemberRow = Record<string, any>;
type MemberListResponse = { count: number; page: number; page_size: number; items: MemberRow[] };
type PendingRequest = Record<string, any>;

type Tone = 'blue' | 'green' | 'red' | 'amber' | 'purple' | 'orange' | 'slate';

const PAGE_SIZE = 10;
const fmtDate = (value?: string | null) => value ? new Date(value).toLocaleDateString('vi-VN') : '—';
const fmtDateTime = (value?: string | null) => value ? new Date(value).toLocaleString('vi-VN') : '—';
const fmtMoney = (value?: number | string | null) => `${Number(value || 0).toLocaleString('vi-VN')} đ`;
const initials = (name?: string) => (name || 'HV').split(' ').filter(Boolean).slice(-2).map((x) => x[0]).join('').toUpperCase();

const statusTone = (status?: string): Tone => {
  const value = String(status || '').toUpperCase();
  if (value === 'ACTIVE') return 'green';
  if (value === 'FROZEN') return 'blue';
  if (value === 'EXPIRED') return 'amber';
  if (value === 'ARCHIVED') return 'slate';
  return 'blue';
};

const reasonTone = (text?: string): Tone => {
  const value = String(text || '').toLowerCase();
  if (value.includes('nợ') || value.includes('quá') || value.includes('lỗi')) return 'red';
  if (value.includes('sắp') || value.includes('hết')) return 'amber';
  if (value.includes('đóng') || value.includes('bảo')) return 'blue';
  return 'purple';
};

function InfoTile({ label, value, tone = 'slate' }: { label: string; value: string; tone?: 'slate' | 'red' | 'green' | 'blue' | 'amber' | 'purple' }) {
  const toneClass = tone === 'red'
    ? 'border-rose-100 bg-rose-50 text-rose-800'
    : tone === 'green'
      ? 'border-emerald-100 bg-emerald-50 text-emerald-800'
      : tone === 'blue'
        ? 'border-blue-100 bg-blue-50 text-blue-800'
        : tone === 'amber'
          ? 'border-amber-100 bg-amber-50 text-amber-800'
          : tone === 'purple'
            ? 'border-violet-100 bg-violet-50 text-violet-800'
            : 'border-slate-100 bg-slate-50 text-slate-800';
  return <div className={`rounded-2xl border px-4 py-3 ${toneClass}`}><p className="text-xs font-bold opacity-70">{label}</p><p className="mt-1 text-sm font-black leading-5">{value}</p></div>;
}

function MiniInfo({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-slate-100 bg-white px-4 py-3"><p className="text-xs font-bold uppercase tracking-wide text-slate-400">{label}</p><p className="mt-1 text-sm font-extrabold text-slate-900">{value}</p></div>;
}

function ListCard({ row, active, onClick }: { key?: string; row: MemberRow; active: boolean; onClick: () => void }) {
  const hasDebt = Number(row.debt_amount || 0) > 0;
  return (
    <button onClick={onClick} className={`w-full rounded-3xl border p-4 text-left transition ${active ? 'border-blue-500 bg-blue-50/60 shadow-md shadow-blue-100' : 'border-slate-100 bg-white hover:border-blue-200 hover:bg-blue-50/30'}`}>
      <div className="flex gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-950 text-sm font-black text-white">{initials(row.full_name)}</div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0"><p className="truncate font-black text-slate-950">{row.full_name}</p><p className="mt-0.5 text-xs font-semibold text-slate-500">{row.member_code} · {row.phone}</p></div>
            <StatusBadge tone={statusTone(row.status)}>{row.status_label || row.status}</StatusBadge>
          </div>
          <div className="mt-3 grid grid-cols-[1fr_auto] gap-3 text-xs font-semibold text-slate-500">
            <div className="min-w-0"><p className="truncate text-sm font-extrabold text-slate-800">{row.current_package_name || 'Chưa có gói'}</p><p>{row.latest_checkin_label || 'Chưa có check-in gần đây'}</p></div>
            <div className="text-right">{hasDebt ? <p className="font-black text-rose-600">Nợ {fmtMoney(row.debt_amount)}</p> : <p>{row.remaining_days != null ? `Còn ${row.remaining_days} ngày` : '—'}</p>}</div>
          </div>
        </div>
      </div>
    </button>
  );
}

function QuickAction({ to, icon, title, subtitle, disabled = false }: { to: string; icon: ReactNode; title: string; subtitle: string; disabled?: boolean }) {
  const className = `group flex min-h-[86px] flex-col justify-between rounded-2xl border px-4 py-3 text-left transition ${disabled ? 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400' : 'border-slate-200 bg-white text-slate-800 hover:-translate-y-0.5 hover:border-blue-300 hover:bg-blue-50 hover:shadow-md hover:shadow-blue-100'}`;
  const content = <><span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700 group-hover:bg-white">{icon}</span><span><span className="block text-sm font-black leading-5">{title}</span><span className="mt-0.5 block text-xs font-semibold text-slate-500">{subtitle}</span></span></>;
  return disabled ? <div className={className}>{content}</div> : <Link to={to} className={className}>{content}</Link>;
}

function DetailPanel({ detail }: { detail: Record<string, any> | null }) {
  const entitlements = useMemo(() => {
    const items = (detail?.entitlements || []) as Array<Record<string, any>>;
    const result: Record<string, { text: string; pct: number }> = {
      pt: { text: '0/0', pct: 0 },
      class: { text: '0/0', pct: 0 },
      access: { text: '0/0', pct: 0 },
      metric: { text: '0/0', pct: 0 },
    };
    items.forEach((item) => {
      const label = String(item.display_label || item.label || '');
      const remaining = Number(item.remaining_qty ?? item.remaining ?? 0);
      const total = Number(item.total_qty ?? item.total ?? 0);
      const text = `${remaining}/${total}`;
      const pct = total > 0 ? Math.min(100, Math.max(0, (remaining / total) * 100)) : 0;
      if (label.includes('PT')) result.pt = { text, pct };
      else if (label.includes('Lớp')) result.class = { text, pct };
      else if (label.includes('Vào phòng')) result.access = { text, pct };
      else if (label.includes('chỉ số')) result.metric = { text, pct };
    });
    return result;
  }, [detail]);

  if (!detail) return <EmptyState title="Chọn hội viên" description="Bấm vào một hội viên trong danh sách để xem hồ sơ 360, gói, quyền lợi, công nợ và lịch sử vận hành." />;

  const basic = detail.basic_info || {};
  const current = detail.current_membership || {};
  const debt = detail.debt || {};
  const debtAmount = Number(debt.debt_amount || debt.amount || 0);
  const recentCheckins = detail.attendance?.recent_checkins || [];
  const recentInvoices = detail.debt?.outstanding_invoices || [];
  const bookings = detail.bookings?.recent || detail.recent_bookings || [];
  const care = detail.care || {};
  const memberCode = basic.member_code || detail.member_code || '';

  const progressBar = (item: { text: string; pct: number }, tone = 'blue') => <div className="space-y-1.5"><div className="flex justify-between text-xs font-bold text-slate-600"><span>{item.text}</span><span>{Math.round(item.pct)}%</span></div><div className="h-2 rounded-full bg-slate-100"><div className={`h-2 rounded-full ${tone === 'green' ? 'bg-emerald-500' : tone === 'amber' ? 'bg-amber-500' : 'bg-blue-600'}`} style={{ width: `${item.pct}%` }} /></div></div>;

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-[1.75rem] bg-slate-950 text-white shadow-xl">
        <div className="bg-[radial-gradient(circle_at_15%_15%,rgba(37,99,235,0.55),transparent_30%),radial-gradient(circle_at_95%_5%,rgba(20,184,166,0.35),transparent_28%)] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-white/60">{memberCode}</p>
              <h3 className="mt-1 text-2xl font-black tracking-tight">{basic.full_name}</h3>
              <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-white/75">
                <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{basic.phone || 'Chưa có SĐT'}</span>
                <span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5" />{basic.email || 'Chưa có email'}</span>
              </div>
            </div>
            <StatusBadge tone={statusTone(basic.status)}>{basic.status_label || basic.status}</StatusBadge>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <QuickAction to={`/manager/payments?member=${memberCode}`} icon={<CreditCard className="h-4 w-4" />} title="Hóa đơn" subtitle="Công nợ, thanh toán" />
        <QuickAction to={`/manager/entitlements?member=${memberCode}`} icon={<WalletCards className="h-4 w-4" />} title="Quyền lợi" subtitle="PT, lớp, vào phòng" />
        <QuickAction to={`/manager/attendance?member=${memberCode}`} icon={<CalendarDays className="h-4 w-4" />} title="Check-in" subtitle="Lịch sử vào phòng" />
        <QuickAction to={`/manager/care?member=${memberCode}`} icon={<HeartHandshake className="h-4 w-4" />} title="Chăm sóc" subtitle="Phiếu và nhắc hẹn" />
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <InfoTile label="Công nợ" value={fmtMoney(debtAmount)} tone={debtAmount > 0 ? 'red' : 'green'} />
        <InfoTile label="Gói hiện tại" value={current.package_name || 'Chưa có gói'} tone="blue" />
        <InfoTile label="Buổi PT" value={entitlements.pt.text} />
        <InfoTile label="Lớp nhóm" value={entitlements.class.text} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <h4 className="font-black text-slate-900">Hồ sơ cơ bản</h4>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <MiniInfo label="Ngày sinh" value={fmtDate(basic.date_of_birth || basic.birthday)} />
            <MiniInfo label="Địa chỉ" value={basic.address || 'Chưa cập nhật'} />
            <MiniInfo label="Mục tiêu" value={basic.training_goal || basic.fitness_goal || 'Chưa cập nhật'} />
            <MiniInfo label="Sức khỏe" value={basic.health_note || 'Không có ghi chú'} />
          </div>
        </section>

        <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <h4 className="font-black text-slate-900">Gói đang dùng</h4>
          <div className="mt-4 space-y-3 text-sm font-semibold text-slate-600">
            <div className="flex justify-between gap-3"><span>Tên gói</span><b className="text-slate-900">{current.package_name || 'Chưa có gói'}</b></div>
            <div className="flex justify-between gap-3"><span>Ngày bắt đầu</span><b className="text-slate-900">{fmtDate(current.start_date)}</b></div>
            <div className="flex justify-between gap-3"><span>Ngày hết hạn</span><b className="text-slate-900">{current.end_date ? `${fmtDate(current.end_date)} · còn ${current.remaining_days ?? '—'} ngày` : '—'}</b></div>
            <div className="flex justify-between gap-3"><span>PT phụ trách</span><b className="text-slate-900">{basic.assigned_pt_name || current.assigned_pt_name || 'Chưa phân công'}</b></div>
          </div>
        </section>
      </div>

      <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
        <h4 className="font-black text-slate-900">Quyền lợi còn lại</h4>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div><p className="text-xs font-bold text-slate-500">Buổi PT 1-1</p>{progressBar(entitlements.pt)}</div>
          <div><p className="text-xs font-bold text-slate-500">Lớp nhóm</p>{progressBar(entitlements.class, 'green')}</div>
          <div><p className="text-xs font-bold text-slate-500">Vào phòng</p>{progressBar(entitlements.access)}</div>
          <div><p className="text-xs font-bold text-slate-500">Đo chỉ số cơ thể</p>{progressBar(entitlements.metric, 'amber')}</div>
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <h4 className="font-black text-slate-900">Check-in gần đây</h4>
          <div className="mt-4 max-h-[180px] space-y-2 overflow-y-auto pr-1 text-sm">
            {recentCheckins.length ? recentCheckins.slice(0, 8).map((item: any, index: number) => <div key={index} className="flex items-center justify-between rounded-2xl bg-slate-50 px-3 py-2"><span className="font-semibold text-slate-600 flex items-center gap-1"><Clock3 className="w-3.5 h-3.5"/>{fmtDateTime(item.checked_at || item.check_in_time)}</span><span className="font-black text-slate-900">{item.result_label || 'Thành công'}</span></div>) : <p className="text-sm text-slate-500">Chưa có check-in gần đây.</p>}
          </div>
        </section>
        <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <h4 className="font-black text-slate-900">Công nợ & hóa đơn</h4>
          <div className="mt-4 max-h-[180px] space-y-2 overflow-y-auto pr-1 text-sm">
            {recentInvoices.length ? recentInvoices.slice(0, 6).map((invoice: any) => <div key={invoice.invoice_code} className="flex items-center justify-between rounded-2xl bg-rose-50 px-3 py-2"><span className="font-bold text-slate-700 flex items-center gap-1"><FileText className="w-3.5 h-3.5"/>{invoice.invoice_code}</span><span className="font-black text-rose-600">{fmtMoney(invoice.remaining_amount)}</span></div>) : <p className="rounded-2xl bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-700">Đã thanh toán đủ.</p>}
          </div>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <h4 className="font-black text-slate-900">Lịch đặt gần đây</h4>
          <div className="mt-4 max-h-[150px] space-y-2 overflow-y-auto pr-1 text-sm">
            {bookings.length ? bookings.slice(0, 6).map((booking: any, index: number) => <div key={booking.id || index} className="rounded-2xl bg-slate-50 px-3 py-2"><b>{booking.title || booking.class_name || booking.type_label || 'Lịch tập'}</b><p className="text-xs font-semibold text-slate-500 flex items-center gap-1 mt-1"><CalendarDays className="w-3.5 h-3.5"/>{fmtDateTime(booking.start_time)} · {booking.status_label || booking.status || 'Đã đặt'}</p></div>) : <p className="text-sm text-slate-500">Chưa có lịch đặt gần đây.</p>}
          </div>
        </section>
        <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <h4 className="font-black text-slate-900">Chăm sóc hội viên</h4>
          <div className="mt-4 rounded-2xl bg-slate-50 p-4 text-sm font-semibold text-slate-600">
            <div className="flex justify-between gap-3"><span>Phiếu đang mở</span><b className="text-slate-900">{care.open_ticket_code || care.open_ticket_count || 'Không có'}</b></div>
            <div className="mt-2 flex justify-between gap-3"><span>Trạng thái</span><b className="text-slate-900">{care.status_label || care.latest_status || 'Ổn định'}</b></div>
            <div className="mt-2 flex justify-between gap-3"><span>Liên hệ gần nhất</span><b className="text-slate-900">{fmtDateTime(care.last_contacted_at)}</b></div>
          </div>
        </section>
      </div>
    </div>
  );
}

function PendingFreezePanel({ title, rows, onApprove, onReject }: { title: string; rows: PendingRequest[]; onApprove: (row: PendingRequest) => void; onReject: (row: PendingRequest) => void }) {
  return (
    <SectionCard title={title} icon={<Calendar className="h-5 w-5" />} actionLabel="">
      <div className="max-h-[320px] space-y-3 overflow-y-auto pr-1 text-sm">
        {rows.length === 0 ? <EmptyState title="Không có yêu cầu" description="Các yêu cầu mới sẽ hiển thị tại đây để quản lý duyệt." /> : rows.map((row) => (
          <div key={row.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
            <div className="flex items-start justify-between gap-3"><div><p className="font-black text-slate-900">{row.member_name}</p><p className="text-xs font-semibold text-slate-500">{row.member_code} · {row.package_name}</p><p className="mt-1 text-xs text-slate-500 flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{fmtDate(row.start_date)} → {fmtDate(row.end_date || row.requested_end_date)} · {row.freeze_days || row.actual_freeze_days_preview || '—'} ngày</p><p className="mt-1 text-xs text-slate-500 flex items-center gap-1"><FileText className="h-3.5 w-3.5" />Lý do: {row.reason || row.note || '—'}</p></div><StatusBadge tone="amber">{row.status_label || 'Chờ duyệt'}</StatusBadge></div>
            <div className="mt-3 flex gap-2"><button className="rounded-full bg-blue-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-blue-700" onClick={() => onApprove(row)}>Duyệt</button><button className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100 hover:border-rose-300" onClick={() => onReject(row)}>Từ chối</button></div>
          </div>
        ))}
      </div>
    </SectionCard>
  );
}

function ApprovalModal({ title, description, mode, note, onNote, onCancel, onConfirm }: { title: string; description: string; mode: 'approve' | 'reject'; note?: string; onNote?: (value: string) => void; onCancel: () => void; onConfirm: () => void }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"><div className="w-full max-w-xl rounded-[2rem] bg-white p-6 shadow-2xl"><h3 className="text-xl font-black text-slate-900">{title}</h3><p className="mt-1 text-sm font-semibold text-slate-500">{description}</p>{mode === 'reject' ? <div className="relative mt-4"><FileText className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" /><textarea className="min-h-[110px] w-full rounded-2xl border border-slate-200 pl-10 pr-4 py-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" placeholder="Nhập lý do từ chối để nhân viên xử lý lại rõ ràng." value={note} onChange={(e) => onNote?.(e.target.value)} /></div> : null}<div className="mt-5 flex justify-end gap-2"><button className="rounded-full border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50" onClick={onCancel}>Hủy</button><button className={`${mode === 'approve' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-rose-600 hover:bg-rose-700'} rounded-full px-4 py-2 text-sm font-bold text-white transition`} onClick={onConfirm}>{mode === 'approve' ? 'Duyệt yêu cầu' : 'Từ chối'}</button></div></div></div>;
}

export function MemberManagementPage() {
  const user = authService.getCurrentUser();
  const [summary, setSummary] = useState<Record<string, any> | null>(null);
  const [rows, setRows] = useState<MemberRow[]>([]);
  const [total, setTotal] = useState(0);
  const [detail, setDetail] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [debtFilter, setDebtFilter] = useState('');
  const [selectedCode, setSelectedCode] = useState('');
  const [page, setPage] = useState(1);
  const [showFreezePanel, setShowFreezePanel] = useState(false);
  const [pendingFreezes, setPendingFreezes] = useState<PendingRequest[]>([]);
  const [freezeActionError, setFreezeActionError] = useState('');
  const [approveTarget, setApproveTarget] = useState<{ row: PendingRequest; end?: boolean } | null>(null);
  const [rejectTarget, setRejectTarget] = useState<{ row: PendingRequest; end?: boolean } | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  const canNext = page * PAGE_SIZE < total;
  const pendingCount = pendingFreezes.length;

  const loadDetail = async (code: string) => {
    setDetailLoading(true);
    try {
      setDetail(await fetchManagerMemberDetail(code) as Record<string, any>);
    } finally {
      setDetailLoading(false);
    }
  };

  const load = async (keepCode?: string) => {
    try {
      setLoading(true);
      setError('');
      const params: Record<string, string> = { page: String(page), page_size: String(PAGE_SIZE) };
      if (q) params.q = q;
      if (status) params.status = status;
      if (debtFilter) params.has_debt = debtFilter;
      const [nextSummary, listRaw, freezes] = await Promise.all([
        fetchManagerMemberSummary() as Promise<Record<string, any>>,
        fetchManagerMembers(params) as Promise<MemberListResponse>,
        freezeApi.listManagerPendingFreezeRequests(),
      ]);
      const nextRows = listRaw.items || [];
      setSummary(nextSummary);
      setRows(nextRows);
      setTotal(listRaw.count || nextRows.length);
      setPendingFreezes(freezes.items || []);
      const nextCode = keepCode || (nextRows.some((item) => item.member_code === selectedCode) ? selectedCode : nextRows[0]?.member_code || '');
      setSelectedCode(nextCode);
      if (nextCode) await loadDetail(nextCode);
      else setDetail(null);
    } catch {
      setError('Không thể tải dữ liệu hội viên. Vui lòng thử lại.');
      setRows([]);
      setDetail(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [page]);

  const selectMember = async (code: string) => {
    setSelectedCode(code);
    await loadDetail(code);
  };

  const applyFilter = () => { setPage(1); void load(); };
  const resetFilter = () => { setQ(''); setStatus(''); setDebtFilter(''); setPage(1); setTimeout(() => void load(), 0); };

  const approve = async () => {
    if (!approveTarget) return;
    try {
      setFreezeActionError('');
      if (approveTarget.end) await freezeApi.approveManagerFreezeEndRequest(approveTarget.row.id);
      else await freezeApi.approveManagerFreezeRequest(approveTarget.row.id);
      setApproveTarget(null);
      await load(selectedCode);
    } catch {
      setFreezeActionError('Không thể duyệt yêu cầu. Vui lòng thử lại.');
    }
  };

  const reject = async () => {
    if (!rejectTarget) return;
    try {
      setFreezeActionError('');
      if (rejectTarget.end) await freezeApi.rejectManagerFreezeEndRequest(rejectTarget.row.id, rejectNote || 'Không phù hợp thời điểm vận hành.');
      else await freezeApi.rejectManagerFreezeRequest(rejectTarget.row.id, rejectNote || 'Không phù hợp thời điểm vận hành.');
      setRejectTarget(null);
      setRejectNote('');
      await load(selectedCode);
    } catch {
      setFreezeActionError('Không thể từ chối yêu cầu. Vui lòng thử lại.');
    }
  };

  if (!user) return null;

  return <DashboardShell topNav={<ManagerTopNav active="members" user={user} />}>
    <div className="mx-auto max-w-[1440px] space-y-6">
      <PageHeader title="Hội viên" description="Theo dõi hồ sơ 360, gói tập, quyền lợi, công nợ, bảo lưu và lịch sử vận hành. Thao tác tại quầy do lễ tân xử lý." icon={<Users className="h-7 w-7" />} />

      {summary ? <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <StatCard label="Tổng hội viên" value={String(summary.total_members ?? 0)} helper="Tất cả hồ sơ đang quản lý" icon={Users} tone="blue" />
        <StatCard label="Đang hoạt động" value={String(summary.active_members ?? 0)} helper="Có thể sử dụng dịch vụ" icon={ShieldCheck} tone="green" />
        <StatCard label="Đang bảo lưu" value={String(summary.frozen_members ?? 0)} helper="Tạm dừng theo yêu cầu" icon={Snowflake} tone="cyan" />
        <StatCard label="Hết hạn" value={String(summary.expired_members ?? 0)} helper="Cần gia hạn gói" icon={AlertTriangle} tone="amber" />
        <StatCard label="Có công nợ" value={String(summary.debt_members ?? 0)} helper="Cần xử lý thanh toán" icon={FileText} tone="red" />
        <StatCard label="Cần chú ý" value={String(summary.high_risk_members ?? 0)} helper="Sắp hết hạn / lâu chưa đến" icon={UserCircle2} tone="purple" />
      </section> : null}

      <SectionCard title="Bộ lọc nhanh" actionLabel="">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[1.7fr_1fr_1fr_auto_auto_auto]">
          <div className="relative"><Search className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" /><input className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 pl-10 text-sm font-semibold outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Tìm tên, SĐT, mã hội viên..." /></div>
          <div className="relative"><UserCircle2 className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" /><select className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 pl-10 text-sm font-semibold outline-none focus:border-blue-400" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">Tất cả trạng thái</option><option value="ACTIVE">Đang hoạt động</option><option value="FROZEN">Đang bảo lưu</option><option value="EXPIRED">Hết hạn</option></select></div>
          <div className="relative"><Banknote className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" /><select className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 pl-10 text-sm font-semibold outline-none focus:border-blue-400" value={debtFilter} onChange={(event) => setDebtFilter(event.target.value)}><option value="">Tất cả</option><option value="true">Có công nợ</option><option value="false">Không có nợ</option></select></div>
          <button className="h-12 rounded-full bg-blue-600 px-6 text-sm font-black text-white shadow-sm transition hover:bg-blue-700" onClick={applyFilter}>Lọc</button>
          <button className="h-12 rounded-full border border-slate-200 px-6 text-sm font-bold text-slate-700 transition hover:bg-slate-50" onClick={resetFilter}>Đặt lại</button>
          <button className={`h-12 rounded-full px-6 text-sm font-black transition ${pendingCount ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200 hover:bg-amber-100' : 'bg-slate-50 text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'}`} onClick={() => setShowFreezePanel((value) => !value)}>Bảo lưu ({pendingCount})</button>
        </div>
      </SectionCard>

      {showFreezePanel ? <div className="grid grid-cols-1 gap-4"><PendingFreezePanel title="Yêu cầu bảo lưu chờ duyệt" rows={pendingFreezes} onApprove={(row) => setApproveTarget({ row })} onReject={(row) => { setRejectTarget({ row }); setRejectNote(''); }} /></div> : null}
      {freezeActionError ? <PageErrorState title="Không xử lý được yêu cầu" description={freezeActionError} /> : null}
      {error ? <PageErrorState description={error} onRetry={() => void load(selectedCode)} /> : null}

      <main className="grid gap-6 xl:grid-cols-[430px_1fr]">
        <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between"><div><h2 className="text-lg font-black text-slate-900">Danh sách hội viên</h2><p className="text-sm font-semibold text-slate-500">Phân trang để danh sách dài không làm trang quá cao.</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-600">{total} hồ sơ</span></div>
          {loading ? <PageLoadingState title="Đang tải hội viên" description="FitCore đang lấy danh sách từ database." /> : <div className="mt-4 max-h-[760px] space-y-3 overflow-y-auto pr-1">{rows.map((row) => <ListCard key={row.member_code} row={row} active={selectedCode === row.member_code} onClick={() => void selectMember(row.member_code)} />)}{rows.length === 0 ? <EmptyState title="Không tìm thấy hội viên" description="Thử đổi từ khóa hoặc bộ lọc khác." /> : null}</div>}
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-sm"><button disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-2 font-bold text-slate-700 disabled:opacity-40"><ChevronLeft className="h-4 w-4" />Trước</button><span className="font-black text-slate-600">Trang {page} · Hiển thị {rows.length}/{total}</span><button disabled={!canNext} onClick={() => setPage((value) => value + 1)} className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-2 font-bold text-slate-700 disabled:opacity-40">Sau<ChevronRight className="h-4 w-4" /></button></div>
        </section>

        <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm xl:sticky xl:top-24 xl:max-h-[calc(100vh-7rem)] xl:overflow-y-auto">
          <div className="mb-4 flex items-center justify-between"><h2 className="inline-flex items-center gap-2 text-lg font-black text-slate-900"><UserCircle2 className="h-5 w-5 text-blue-600" />Hồ sơ 360</h2>{detailLoading ? <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-xs font-black text-blue-700"><Clock3 className="h-3.5 w-3.5" />Đang tải</span> : null}</div>
          <DetailPanel detail={detail} />
        </section>
      </main>
    </div>

    {approveTarget ? <ApprovalModal title="Duyệt yêu cầu?" description="Hệ thống sẽ cập nhật trạng thái bảo lưu hoặc mở lại gói và ghi nhận vào lịch sử thao tác." mode="approve" onCancel={() => setApproveTarget(null)} onConfirm={() => void approve()} /> : null}
    {rejectTarget ? <ApprovalModal title="Từ chối yêu cầu" description="Nhập lý do để lễ tân hoặc hội viên hiểu cách xử lý tiếp theo." mode="reject" note={rejectNote} onNote={setRejectNote} onCancel={() => setRejectTarget(null)} onConfirm={() => void reject()} /> : null}
  </DashboardShell>;
}
