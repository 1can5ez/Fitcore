import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock3,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  Search,
  Shield,
  Unlock,
  UserCheck,
  UserLock,
  Users,
  UserSquare2,
} from 'lucide-react';
import { EmptyState, PageErrorState, PageLoadingState } from '../../components/ui/PageState';
import { DashboardShell, ManagerTopNav, PageHeader } from '../../shared/components/layout';
import { authService } from '../../services/authService';
import {
  createManagerStaff,
  fetchManagerStaffAttention,
  fetchManagerStaffAuditLogs,
  fetchManagerStaffDetail,
  fetchManagerStaffList,
  fetchManagerStaffSummary,
  lockManagerStaff,
  resetManagerStaffPassword,
  unlockManagerStaff,
  updateManagerStaff,
} from '../../api/adapters/managerStaffApi';
import type { StaffDetail, StaffListItem, StaffRole, StaffSummary } from '../../api/types/staff';

type AttentionItem = { staff_code: string; full_name: string; reason: string; last_login: string | null };
type AuditItem = { actor: string | null; target_staff: string; action: string; note: string; created_at: string };

const ROLE_LABEL: Record<string, string> = { MANAGER: 'Quản lý', RECEPTIONIST: 'Lễ tân', PT: 'PT' };
const STATUS_LABEL: Record<string, string> = { ACTIVE: 'Đang hoạt động', LOCKED: 'Tài khoản khóa', INACTIVE: 'Tạm ngưng', ON_LEAVE: 'Nghỉ' };
const ACTION_LABEL: Record<string, string> = { BACKFILL: 'Khởi tạo hồ sơ', CREATE: 'Tạo nhân sự', UPDATE: 'Cập nhật', ROLE_CHANGE: 'Đổi vai trò', LOCK: 'Khóa tài khoản', UNLOCK: 'Mở khóa', RESET_PASSWORD: 'Đặt lại mật khẩu' };
const DEFAULT_BRANCH_LABEL = 'FitCore Main';
const PAGE_SIZE = 12;

const isEmail = (value: string) => /^\S+@\S+\.\S+$/.test(value);
const display = (value?: string | null, fallback = '—') => (value && value.trim() ? value : fallback);
const fmtDateTime = (value?: string | null) => {
  if (!value) return 'Chưa từng đăng nhập';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date);
};

const asNumber = (value: unknown) => Array.isArray(value) ? value.length : Number(value || 0);
const upcomingSessionLabels = (value: unknown) => {
  if (!Array.isArray(value)) return [] as string[];
  return value.slice(0, 3).map((item) => {
    if (!item || typeof item !== 'object') return '';
    const row = item as Record<string, unknown>;
    const name = String(row.member_name || row.class_name || row.booking_code || 'Lịch sắp tới');
    const time = row.start_time ? fmtDateTime(String(row.start_time)) : '';
    return time ? `${name} · ${time}` : name;
  }).filter(Boolean);
};

const roleBadgeClass = (role?: string) => role === 'MANAGER' ? 'bg-indigo-100 text-indigo-700 ring-indigo-200' : role === 'RECEPTIONIST' ? 'bg-cyan-100 text-cyan-700 ring-cyan-200' : 'bg-violet-100 text-violet-700 ring-violet-200';
const statusBadgeClass = (status?: string) => status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700 ring-emerald-200' : status === 'LOCKED' ? 'bg-rose-100 text-rose-700 ring-rose-200' : status === 'INACTIVE' ? 'bg-amber-100 text-amber-700 ring-amber-200' : 'bg-slate-100 text-slate-700 ring-slate-200';

function Badge({ children, className }: { children: ReactNode; className: string; key?: string }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-black ring-1 ${className}`}>{children}</span>;
}

function Field({ label, value }: { label: string; value: ReactNode }) {
  return <div className="rounded-2xl bg-slate-50 px-3 py-3"><p className="text-xs font-bold text-slate-500">{label}</p><div className="mt-1 text-sm font-black text-slate-850">{value}</div></div>;
}

function ModalField({ label, children }: { label: string; children: ReactNode }) {
  return <label className="space-y-1 text-xs font-bold text-slate-600"><span>{label}</span>{children}</label>;
}

function ModalShell({ title, description, children, onClose }: { title: string; description?: string; children: ReactNode; onClose: () => void }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"><div className="w-full max-w-2xl rounded-[2rem] bg-white p-6 shadow-2xl"><div className="mb-5 flex items-start justify-between gap-4"><div><h4 className="text-xl font-black text-slate-950">{title}</h4>{description ? <p className="mt-1 text-sm font-semibold text-slate-500">{description}</p> : null}</div><button className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50" onClick={onClose}>Đóng</button></div>{children}</div></div>;
}

export function StaffManagementPage() {
  const user = authService.getCurrentUser();
  const [summary, setSummary] = useState<StaffSummary | null>(null);
  const [list, setList] = useState<StaffListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<StaffListItem | null>(null);
  const [detail, setDetail] = useState<StaffDetail | null>(null);
  const [attention, setAttention] = useState<AttentionItem[]>([]);
  const [audit, setAudit] = useState<AuditItem[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ q: '', role: 'ALL', status: 'ALL', branch: '', shift_today: '0' });
  const [modal, setModal] = useState<'create' | 'edit' | 'lock' | 'unlock' | 'reset' | null>(null);
  const [form, setForm] = useState<Record<string, string>>({ full_name: '', email: '', phone: '', role: 'RECEPTIONIST', title: '', branch_name: '', hire_date: '', temporary_password: '', reason: '' });

  const loadAll = async (pageOverride = page) => {
    setBusy(true);
    setError('');
    try {
      const [s, l, a, au] = await Promise.all([
        fetchManagerStaffSummary(),
        fetchManagerStaffList({ page: String(pageOverride), page_size: String(PAGE_SIZE), ...filters }),
        fetchManagerStaffAttention(),
        fetchManagerStaffAuditLogs(),
      ]);
      setSummary(s);
      setList(l.results || []);
      setTotal(l.count || 0);
      setAttention(a || []);
      setAudit(au.results || []);
      const keep = l.results.find((item) => item.id === selected?.id) ?? l.results[0] ?? null;
      setSelected(keep);
      setDetail(keep ? await fetchManagerStaffDetail(keep.id) : null);
    } catch {
      setError('Không thể tải dữ liệu nhân sự. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => { void loadAll(); }, [page]);
  useEffect(() => { if (selected) void fetchManagerStaffDetail(selected.id).then(setDetail).catch(() => setDetail(null)); }, [selected?.id]);

  const kpis = useMemo(() => ([
    { label: 'Tổng nhân sự', value: summary?.total_staff ?? 0, helper: 'Đang quản lý', icon: Users, grad: 'from-indigo-500 via-blue-500 to-sky-500' },
    { label: 'Lễ tân', value: summary?.receptionists ?? 0, helper: 'Vận hành quầy', icon: UserCheck, grad: 'from-cyan-500 via-sky-500 to-blue-500' },
    { label: 'PT', value: summary?.pts ?? 0, helper: 'Huấn luyện viên', icon: UserSquare2, grad: 'from-violet-500 via-purple-500 to-fuchsia-500' },
    { label: 'Quản lý', value: summary?.managers ?? 0, helper: 'Điều phối hệ thống', icon: Shield, grad: 'from-emerald-500 via-teal-500 to-cyan-500' },
    { label: 'Tài khoản khóa', value: summary?.locked_accounts ?? 0, helper: 'Cần xử lý', icon: UserLock, grad: 'from-rose-500 via-red-500 to-orange-500' },
    { label: 'Ca hôm nay', value: summary?.on_shift_today ?? 0, helper: 'Đang mở ca', icon: Clock3, grad: 'from-amber-500 via-orange-500 to-yellow-500' },
  ]), [summary]);

  const reloadAfterMutation = async () => { await loadAll(); };
  const openCreate = () => { setError(''); setForm({ full_name: '', email: '', phone: '', role: 'RECEPTIONIST', title: '', branch_name: '', hire_date: '', temporary_password: '', reason: '' }); setModal('create'); };
  const openEdit = () => { if (!detail) return; setError(''); setForm({ full_name: detail.full_name || '', email: detail.email || '', phone: detail.phone || '', role: detail.role || 'RECEPTIONIST', title: detail.title || '', branch_name: detail.branch_name || '', hire_date: detail.hire_date || '', temporary_password: '', reason: '', status: detail.status || 'ACTIVE' }); setModal('edit'); };
  const submitCreate = async () => { if (!form.full_name.trim()) return setError('Họ tên là bắt buộc.'); if (!form.email.trim() || !isEmail(form.email)) return setError('Email đăng nhập chưa hợp lệ.'); if (!form.role || form.role === 'MEMBER') return setError('Vai trò không hợp lệ.'); if (!form.temporary_password.trim()) return setError('Mật khẩu tạm thời là bắt buộc.'); try { await createManagerStaff(form); setModal(null); await reloadAfterMutation(); } catch { setError('Không thể tạo nhân sự. Vui lòng kiểm tra email và thông tin bắt buộc.'); } };
  const submitEdit = async () => { if (!detail) return; if (!form.full_name.trim()) return setError('Họ tên là bắt buộc.'); try { await updateManagerStaff(detail.id, { full_name: form.full_name, phone: form.phone, role: form.role, title: form.title, branch_name: form.branch_name, hire_date: form.hire_date || null, status: form.status }); setModal(null); await reloadAfterMutation(); } catch { setError('Không thể cập nhật nhân sự. Vui lòng thử lại.'); } };
  const submitLock = async () => { if (!detail) return; if (!form.reason.trim()) return setError('Lý do khóa là bắt buộc.'); try { await lockManagerStaff(detail.id, { reason: form.reason }); setModal(null); await reloadAfterMutation(); } catch { setError('Không thể khóa tài khoản. Vui lòng thử lại.'); } };
  const submitUnlock = async () => { if (!detail) return; try { await unlockManagerStaff(detail.id, { note: 'Mở khóa bởi quản lý' }); setModal(null); await reloadAfterMutation(); } catch { setError('Không thể mở khóa tài khoản. Vui lòng thử lại.'); } };
  const submitReset = async () => { if (!detail) return; if (!form.temporary_password.trim()) return setError('Mật khẩu tạm thời là bắt buộc.'); try { await resetManagerStaffPassword(detail.id, { temporary_password: form.temporary_password }); setModal(null); await reloadAfterMutation(); } catch { setError('Không thể đặt lại mật khẩu. Vui lòng thử lại.'); } };

  if (!user) return null;
  const initials = (detail?.full_name || selected?.full_name || 'NV').split(' ').filter(Boolean).map((part) => part[0]).slice(0, 2).join('').toUpperCase();
  const receptionistContext = detail?.receptionist_context as Record<string, unknown> | undefined;
  const ptContext = detail?.pt_context as Record<string, unknown> | undefined;
  const canNext = page * PAGE_SIZE < total;

  return <DashboardShell topNav={<ManagerTopNav active="staff" user={user} />}>
    <div className="mx-auto max-w-[1440px] space-y-6">
      <PageHeader title="Nhân sự" description="Quản lý tài khoản, vai trò, trạng thái vận hành và phân quyền cho quản lý, lễ tân, PT." actions={<button className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-black text-white shadow-sm transition hover:bg-slate-800" onClick={openCreate}><Plus className="h-4 w-4" />Thêm nhân sự</button>} />
      {error ? <PageErrorState title="Có lỗi thao tác" description={error} onRetry={() => void loadAll()} /> : null}

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-6">
        {kpis.map((kpi) => <div key={kpi.label} className={`relative min-h-[126px] overflow-hidden rounded-2xl bg-gradient-to-br ${kpi.grad} p-4 text-white shadow-lg shadow-slate-200/70`}><kpi.icon className="absolute -right-2 top-4 h-16 w-16 opacity-25" /><div className="relative z-10 flex h-full flex-col justify-between"><p className="text-sm font-semibold opacity-90">{kpi.label}</p><div><p className="text-3xl font-black tracking-tight">{kpi.value}</p><p className="mt-1 text-xs font-bold opacity-90">{kpi.helper}</p></div></div></div>)}
      </section>

      <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-[1.4fr_1fr_1fr_1fr_1fr_auto_auto]">
          <label className="space-y-1 text-xs font-bold text-slate-600"><span>Tìm kiếm</span><div className="relative"><Search className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" /><input className="h-11 w-full rounded-full border border-slate-200 pl-10 pr-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" placeholder="Họ tên, email, SĐT, mã nhân sự" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} /></div></label>
          <label className="space-y-1 text-xs font-bold text-slate-600"><span>Vai trò</span><div className="relative"><UserCheck className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" /><select className="h-11 w-full rounded-full border border-slate-200 pl-10 pr-3 text-sm outline-none focus:border-blue-400" value={filters.role} onChange={(e) => setFilters({ ...filters, role: e.target.value })}><option value="ALL">Tất cả</option><option value="RECEPTIONIST">Lễ tân</option><option value="PT">PT</option><option value="MANAGER">Quản lý</option></select></div></label>
          <label className="space-y-1 text-xs font-bold text-slate-600"><span>Trạng thái</span><div className="relative"><Shield className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" /><select className="h-11 w-full rounded-full border border-slate-200 pl-10 pr-3 text-sm outline-none focus:border-blue-400" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}><option value="ALL">Tất cả</option><option value="ACTIVE">Đang hoạt động</option><option value="LOCKED">Tài khoản khóa</option><option value="INACTIVE">Tạm ngưng</option><option value="ON_LEAVE">Nghỉ</option></select></div></label>
          <label className="space-y-1 text-xs font-bold text-slate-600"><span>Chi nhánh</span><div className="relative"><Users className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" /><input className="h-11 w-full rounded-full border border-slate-200 pl-10 pr-3 text-sm outline-none focus:border-blue-400" placeholder={DEFAULT_BRANCH_LABEL} value={filters.branch} onChange={(e) => setFilters({ ...filters, branch: e.target.value })} /></div></label>
          <label className="space-y-1 text-xs font-bold text-slate-600"><span>Ca hôm nay</span><div className="relative"><Clock3 className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" /><select className="h-11 w-full rounded-full border border-slate-200 pl-10 pr-3 text-sm outline-none focus:border-blue-400" value={filters.shift_today} onChange={(e) => setFilters({ ...filters, shift_today: e.target.value })}><option value="0">Tất cả</option><option value="1">Có ca hôm nay</option></select></div></label>
          <div className="flex items-end"><button className="h-11 w-full rounded-full bg-slate-900 px-6 text-sm font-black text-white hover:bg-slate-800 transition" onClick={() => { setPage(1); void loadAll(1); }}>Lọc</button></div>
          <div className="flex items-end"><button className="h-11 w-full rounded-full border border-slate-200 px-5 text-sm font-bold text-slate-700 hover:bg-slate-50 transition" onClick={() => { setFilters({ q: '', role: 'ALL', status: 'ALL', branch: '', shift_today: '0' }); setPage(1); }}>Đặt lại</button></div>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(380px,0.65fr)]">
        <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <div className="border-b border-slate-100 pb-4"><h3 className="text-lg font-black text-slate-900">Danh sách nhân sự</h3><p className="text-sm font-semibold text-slate-500">Phân trang để danh sách dài không làm trang quá cao.</p></div>
          {busy ? <div className="py-5"><PageLoadingState title="Đang tải nhân sự" description="Đang lấy danh sách theo bộ lọc." /></div> : <>
            <div className="max-h-[610px] overflow-auto"><table className="w-full min-w-[940px] table-fixed text-sm"><thead className="sticky top-0 z-10 bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500"><tr><th className="w-[22%] px-4 py-3">Họ tên</th><th className="w-[12%] px-2 py-3">Mã</th><th className="w-[10%] px-2 py-3">Vai trò</th><th className="w-[12%] px-2 py-3">SĐT</th><th className="w-[19%] px-2 py-3">Email</th><th className="w-[13%] px-2 py-3">Chi nhánh</th><th className="w-[13%] px-2 py-3">Trạng thái</th><th className="w-[11%] px-2 py-3">Ca hôm nay</th></tr></thead><tbody className="divide-y divide-slate-100 bg-white">{list.map((staff) => <tr key={staff.id} className={`h-16 cursor-pointer transition hover:bg-blue-50/40 ${selected?.id === staff.id ? 'bg-blue-50' : ''}`} onClick={() => setSelected(staff)}><td className="px-4 py-3"><p className="font-black text-slate-900">{staff.full_name}</p><p className="truncate text-xs font-semibold text-slate-500">{display(staff.title, 'Chưa có chức danh')}</p></td><td className="px-2 py-3 font-bold text-slate-700">{staff.staff_code}</td><td className="px-2 py-3"><Badge className={roleBadgeClass(staff.role)}>{ROLE_LABEL[staff.role] || staff.role}</Badge></td><td className="px-2 py-3 font-semibold text-slate-700">{display(staff.phone)}</td><td className="truncate px-2 py-3 text-slate-700">{display(staff.email)}</td><td className="truncate px-2 py-3 text-slate-700">{display(staff.branch_name, DEFAULT_BRANCH_LABEL)}</td><td className="px-2 py-3"><Badge className={statusBadgeClass(staff.status)}>{STATUS_LABEL[staff.status] || staff.status}</Badge></td><td className="px-2 py-3 text-slate-700">{display(staff.today_shift_label, 'Không có ca')}</td></tr>)}</tbody></table>{list.length === 0 ? <div className="py-8"><EmptyState title="Không có nhân sự phù hợp" description="Thử đổi bộ lọc hoặc thêm nhân sự mới." /></div> : null}</div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm"><span className="font-bold text-slate-600">Trang {page} • Hiển thị {list.length}/{total} nhân sự</span><div className="flex gap-2"><button className="rounded-full border border-slate-200 px-3 py-1.5 font-bold text-slate-700 disabled:opacity-40 transition hover:bg-slate-50" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Trước</button><button className="rounded-full border border-slate-200 px-3 py-1.5 font-bold text-slate-700 disabled:opacity-40 transition hover:bg-slate-50" disabled={!canNext} onClick={() => setPage((p) => p + 1)}>Sau</button></div></div>
          </>}
        </section>

        <aside className="xl:sticky xl:top-24">
          <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
            {!detail ? <EmptyState title="Chọn nhân sự" description="Click một nhân sự trong danh sách để xem tài khoản, phân quyền và vận hành." /> : <div className="space-y-4"><div className="rounded-3xl bg-slate-950 p-5 text-white"><div className="flex items-center gap-4"><div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 text-xl font-black">{initials}</div><div><h3 className="text-xl font-black">{detail.full_name}</h3><p className="text-sm font-semibold text-white/70">{detail.staff_code} · {display(detail.title, ROLE_LABEL[detail.role])}</p><div className="mt-2 flex flex-wrap gap-2"><Badge className={roleBadgeClass(detail.role)}>{detail.role_label}</Badge><Badge className={statusBadgeClass(detail.status)}>{detail.status_label}</Badge></div></div></div></div>
              <div className="grid grid-cols-2 gap-3"><Field label="Email" value={display(detail.email)} /><Field label="SĐT" value={display(detail.phone)} /><Field label="Chi nhánh" value={display(detail.branch_name, DEFAULT_BRANCH_LABEL)} /><Field label="Ngày vào làm" value={display(detail.hire_date)} /></div>
              <section className="rounded-2xl border border-slate-100 p-4"><h4 className="mb-3 font-black text-slate-900">Tài khoản</h4><div className="grid grid-cols-2 gap-3"><Field label="Tên đăng nhập" value={detail.account.username} /><Field label="Lần đăng nhập cuối" value={fmtDateTime(detail.account.last_login)} /><Field label="Trạng thái đăng nhập" value={detail.account.is_active ? 'Có thể đăng nhập' : 'Đã khóa'} /><Field label="Ca hôm nay" value={detail.today_work.is_on_shift_now ? detail.today_work.shift_label || 'Đang mở ca' : 'Không có ca'} /></div></section>
              <section className="rounded-2xl border border-slate-100 p-4"><h4 className="mb-3 font-black text-slate-900">Vận hành theo vai trò</h4>{detail.role === 'RECEPTIONIST' && <div className="grid grid-cols-2 gap-3"><Field label="Check-in hôm nay" value={String(receptionistContext?.checkins_today ?? 0)} /><Field label="Doanh thu tiền mặt" value={`${Number(receptionistContext?.cash_collected_today || 0).toLocaleString('vi-VN')} đ`} /><Field label="Phiếu chăm sóc" value={String(receptionistContext?.open_care_tickets ?? 0)} /><Field label="Ca hiện tại" value={String(receptionistContext?.current_shift_label ?? 'Không có ca')} /></div>}{detail.role === 'PT' && <div className="space-y-3"><div className="grid grid-cols-2 gap-3"><Field label="Học viên phụ trách" value={String(ptContext?.assigned_members ?? 0)} /><Field label="Buổi PT hôm nay" value={String(ptContext?.pt_sessions_today ?? 0)} /><Field label="Lớp nhóm hôm nay" value={String(ptContext?.group_classes_today ?? 0)} /><Field label="Lịch sắp tới" value={String(asNumber(ptContext?.upcoming_sessions))} /></div>{upcomingSessionLabels(ptContext?.upcoming_sessions).length ? <div className="space-y-2 rounded-2xl bg-slate-50 p-3"><p className="text-xs font-bold text-slate-500">Các lịch gần nhất</p>{upcomingSessionLabels(ptContext?.upcoming_sessions).map((item) => <p key={item} className="rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-700">{item}</p>)}</div> : null}</div>}{detail.role === 'MANAGER' && <p className="text-sm font-semibold text-slate-600">Quản lý có quyền điều phối nhân sự, lịch tập, báo cáo, chăm sóc hội viên, đối soát ca và nhật ký hệ thống.</p>}</section>

              <div className="flex flex-wrap gap-2"><button className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50" onClick={openEdit}><Pencil className="h-4 w-4" />Sửa</button>{detail.status === 'ACTIVE' ? <button className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-4 py-2 text-sm font-bold text-rose-700 transition hover:bg-rose-100" onClick={() => { setError(''); setForm({ ...form, reason: '' }); setModal('lock'); }}><Lock className="h-4 w-4" />Khóa</button> : null}{detail.status === 'LOCKED' ? <button className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-700 transition hover:bg-emerald-100" onClick={() => { setError(''); setModal('unlock'); }}><Unlock className="h-4 w-4" />Mở khóa</button> : null}<button className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-4 py-2 text-sm font-bold text-blue-700 transition hover:bg-blue-100" onClick={() => { setError(''); setForm({ ...form, temporary_password: '' }); setModal('reset'); }}><KeyRound className="h-4 w-4" />Reset mật khẩu</button></div>
            </div>}
          </section>
        </aside>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm"><div className="mb-4 flex items-center justify-between gap-3"><div className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-amber-500" /><h3 className="font-black text-slate-900">Tài khoản cần chú ý</h3></div>{attention.length ? <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-black text-amber-700">{attention.length} mục</span> : null}</div>{attention.length ? <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">{attention.map((item) => <div key={item.staff_code} className="rounded-2xl border border-amber-100 bg-amber-50/80 p-3 text-sm"><div className="flex items-start justify-between gap-3"><div><p className="font-black text-slate-900">{item.staff_code} · {display(item.full_name)}</p><p className="mt-1 text-slate-600">{display(item.reason, 'Cần rà soát')}</p><p className="mt-1 text-xs text-amber-700">Đăng nhập cuối: {fmtDateTime(item.last_login)}</p></div><Badge className={item.reason?.toLowerCase().includes('khóa') ? 'bg-rose-100 text-rose-700 ring-rose-200' : 'bg-amber-100 text-amber-700 ring-amber-200'}>{item.reason?.toLowerCase().includes('khóa') ? 'Cao' : 'Trung bình'}</Badge></div></div>)}</div> : <EmptyState title="Không có tài khoản cần chú ý" description="Tài khoản khóa hoặc chưa từng đăng nhập sẽ hiển thị ở đây." />}</section>
        <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm"><div className="mb-4 flex items-center justify-between gap-3"><div className="flex items-center gap-2"><CalendarClock className="h-5 w-5 text-blue-500" /><h3 className="font-black text-slate-900">Lịch sử thao tác nhân sự</h3></div>{audit.length ? <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-black text-blue-700">{audit.length} bản ghi</span> : null}</div>{audit.length ? <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">{audit.map((item, index) => <div key={`${item.created_at}-${index}`} className="rounded-2xl border border-slate-100 bg-slate-50 p-3 text-sm"><div className="flex items-start justify-between gap-3"><p className="font-black text-slate-900">{ACTION_LABEL[item.action] || 'Cập nhật thông tin'}</p><span className="shrink-0 text-xs font-semibold text-slate-500">{fmtDateTime(item.created_at)}</span></div><p className="mt-1 text-slate-600">Nhân sự: {display(item.target_staff)}</p><p className="text-slate-600">Thực hiện: {item.actor || 'Hệ thống'}</p>{item.note ? <p className="mt-2 rounded-xl bg-white px-3 py-2 text-slate-600">{item.note}</p> : null}</div>)}</div> : <EmptyState title="Chưa có lịch sử thao tác" description="Thao tác tạo, sửa, khóa hoặc đặt lại mật khẩu sẽ hiển thị tại đây." />}</section>
      </div>

      {modal ? <ModalShell title={modal === 'create' ? 'Thêm nhân sự' : modal === 'edit' ? 'Sửa thông tin nhân sự' : modal === 'lock' ? 'Khóa tài khoản nhân sự' : modal === 'unlock' ? 'Mở khóa tài khoản' : 'Đặt lại mật khẩu'} description={modal === 'create' ? 'Tạo tài khoản đăng nhập và hồ sơ nhân sự nội bộ.' : modal === 'edit' ? 'Cập nhật hồ sơ nghiệp vụ nhân sự.' : modal === 'lock' ? 'Nhân sự sẽ không thể đăng nhập cho đến khi được mở khóa.' : modal === 'unlock' ? 'Xác nhận mở khóa tài khoản để nhân sự đăng nhập trở lại.' : 'Nhập mật khẩu tạm thời mới.'} onClose={() => setModal(null)}>
        {(modal === 'create' || modal === 'edit') ? <div className="grid grid-cols-1 gap-3 md:grid-cols-2"><ModalField label="Họ tên *"><input className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" value={form.full_name || ''} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></ModalField>{modal === 'create' ? <ModalField label="Email đăng nhập *"><input className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} /></ModalField> : <ModalField label="Email đăng nhập"><div className="flex h-11 items-center rounded-xl bg-slate-50 px-3 text-sm text-slate-600">{display(detail?.email)}</div></ModalField>}<ModalField label="SĐT"><input className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></ModalField><ModalField label="Vai trò *"><select className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" value={form.role || 'RECEPTIONIST'} onChange={(e) => setForm({ ...form, role: e.target.value as StaffRole })}><option value="RECEPTIONIST">Lễ tân</option><option value="PT">PT</option><option value="MANAGER">Quản lý</option></select></ModalField><ModalField label="Chức danh"><input className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" value={form.title || ''} onChange={(e) => setForm({ ...form, title: e.target.value })} /></ModalField><ModalField label="Chi nhánh"><input className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" placeholder={DEFAULT_BRANCH_LABEL} value={form.branch_name || ''} onChange={(e) => setForm({ ...form, branch_name: e.target.value })} /></ModalField><ModalField label="Ngày vào làm"><input className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" type="date" value={form.hire_date || ''} onChange={(e) => setForm({ ...form, hire_date: e.target.value })} /></ModalField>{modal === 'create' ? <ModalField label="Mật khẩu tạm thời *"><input className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" value={form.temporary_password || ''} onChange={(e) => setForm({ ...form, temporary_password: e.target.value })} /></ModalField> : <ModalField label="Trạng thái"><select className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" value={form.status || 'ACTIVE'} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="ACTIVE">Đang hoạt động</option><option value="LOCKED">Tài khoản khóa</option><option value="INACTIVE">Tạm ngưng</option><option value="ON_LEAVE">Nghỉ</option></select></ModalField>}</div> : null}
        {modal === 'lock' ? <ModalField label="Lý do khóa *"><textarea className="min-h-[110px] w-full rounded-xl border border-slate-200 p-3 text-sm" value={form.reason || ''} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></ModalField> : null}
        {modal === 'reset' ? <ModalField label="Mật khẩu tạm thời *"><input className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" value={form.temporary_password || ''} onChange={(e) => setForm({ ...form, temporary_password: e.target.value })} /></ModalField> : null}
        {modal === 'edit' ? <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">Thay đổi vai trò sẽ cập nhật đồng thời tài khoản đăng nhập và hồ sơ nhân sự để quyền truy cập luôn nhất quán.</p> : null}
        <div className="mt-5 flex justify-end gap-2"><button className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50" onClick={() => setModal(null)}>Hủy</button><button className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-black text-white hover:bg-slate-800" onClick={() => { if (modal === 'create') void submitCreate(); else if (modal === 'edit') void submitEdit(); else if (modal === 'lock') void submitLock(); else if (modal === 'unlock') void submitUnlock(); else void submitReset(); }}>Xác nhận</button></div>
      </ModalShell> : null}
    </div>
  </DashboardShell>;
}
