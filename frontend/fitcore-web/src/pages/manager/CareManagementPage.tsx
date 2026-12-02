import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  HeartHandshake,
  History,
  Megaphone,
  Phone,
  PhoneCall,
  Search,
  ShieldAlert,
  Sparkles,
  UserRound,
  UsersRound,
  XCircle,
} from 'lucide-react';
import {
  closeCareTicketFailed,
  closeCareTicketSuccess,
  contactCareTicket,
  createCareTicket,
  fetchCareActivityLogs,
  fetchCareReasonStats,
  fetchCareSummary,
  fetchCareTicketDetail,
  fetchCareTickets,
  fetchRetentionStats,
  scanCareRisk,
  updateCareTicket,
} from '../../api/adapters/managerCareApi';
import { fetchManagerMembers } from '../../api/adapters/managerMembersApi';
import { fetchManagerStaffList } from '../../api/adapters/managerStaffApi';
import type {
  CareActivityLog,
  CareReason,
  CareReasonStat,
  CareStatus,
  CareTicketDetail,
  CareTicketListItem,
  RetentionStats,
} from '../../api/types/care';
import { authService } from '../../services/authService';
import { SectionCard, StatCard, StatusBadge } from '../../shared/components/business';
import { DashboardShell, ManagerTopNav, PageHeader } from '../../shared/components/layout';
import { Button, Card, Input, Select } from '../../shared/components/ui';

type StaffOption = { id: number; full_name: string; role_label?: string; role?: string };
type MemberOption = { member_code: string; full_name: string; phone: string };
type ModalKind = 'create' | 'contact' | 'update' | 'success' | 'failed' | null;

type CareFilters = { q: string; status: string; risk_level: string; assigned_to: string; reason: string };

const emptySummary = { high_risk_members: 0, open_tickets: 0, overdue_tickets: 0, successful_tickets: 0, success_rate: 0, calls_due_today: 0 };
const statusOptions = [
  ['', 'Tất cả'],
  ['NEW', 'Mới'],
  ['IN_PROGRESS', 'Đang xử lý'],
  ['OVERDUE', 'Quá hạn'],
  ['SUCCESSFUL', 'Thành công'],
  ['FAILED', 'Thất bại'],
];
const riskOptions = [['', 'Tất cả'], ['LOW', 'Thấp'], ['MEDIUM', 'Trung bình'], ['HIGH', 'Cao'], ['CRITICAL', 'Nghiêm trọng']];
const reasonOptions: Array<[CareReason, string]> = [
  ['LOW_ATTENDANCE', 'Ít đến phòng'],
  ['PACKAGE_EXPIRING', 'Gói sắp hết hạn'],
  ['PACKAGE_EXPIRED', 'Gói đã hết hạn'],
  ['DEBT', 'Công nợ'],
  ['REJECTED_CHECKIN', 'Check-in bị từ chối'],
  ['ENTITLEMENT_WARNING', 'Quyền lợi sắp hết'],
  ['FREEZE', 'Bảo lưu'],
  ['OTHER', 'Khác'],
];
const pipeline: Array<{ key: CareStatus; title: string; icon: typeof AlertTriangle; tone: 'blue' | 'green' | 'red' | 'amber' | 'purple' | 'orange' | 'slate' }> = [
  { key: 'NEW', title: 'Mới', icon: Megaphone, tone: 'blue' },
  { key: 'IN_PROGRESS', title: 'Đang xử lý', icon: PhoneCall, tone: 'purple' },
  { key: 'OVERDUE', title: 'Quá hạn', icon: Clock3, tone: 'red' },
  { key: 'SUCCESSFUL', title: 'Thành công', icon: CheckCircle2, tone: 'green' },
  { key: 'FAILED', title: 'Thất bại', icon: XCircle, tone: 'slate' },
];

const fmtDate = (value?: string | null) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};
const money = (value?: number | string | null) => `${Number(value || 0).toLocaleString('vi-VN')}đ`;
const riskLevelText = (level?: string, fallback?: string) => level === 'CRITICAL' ? 'Nghiêm trọng' : (fallback || 'Thấp');
const riskTone = (level?: string): 'green' | 'red' | 'amber' | 'purple' => {
  if (level === 'CRITICAL') return 'red';
  if (level === 'HIGH') return 'red';
  if (level === 'MEDIUM') return 'amber';
  return 'green';
};
const roleLabel = (role?: string) => {
  if (!role) return 'Nhân sự';
  if (role.includes('PT')) return 'Huấn luyện viên';
  if (role.includes('RECEPTIONIST') || role.includes('Lễ')) return 'Lễ tân';
  if (role.includes('MANAGER') || role.includes('Quản')) return 'Quản lý';
  return role;
};

export function CareManagementPage() {
  const user = authService.getCurrentUser();
  const [summary, setSummary] = useState(emptySummary);
  const [tickets, setTickets] = useState<CareTicketListItem[]>([]);
  const [selected, setSelected] = useState<CareTicketListItem | null>(null);
  const [detail, setDetail] = useState<CareTicketDetail | null>(null);
  const [reasonStats, setReasonStats] = useState<CareReasonStat[]>([]);
  const [retention, setRetention] = useState<RetentionStats>({ successful: 0, failed: 0, tracking: 0, success_rate: 0 });
  const [logs, setLogs] = useState<CareActivityLog[]>([]);
  const [staff, setStaff] = useState<StaffOption[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [filters, setFilters] = useState<CareFilters>({ q: '', status: '', risk_level: '', assigned_to: '', reason: '' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [count, setCount] = useState(0);
  const [modal, setModal] = useState<ModalKind>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const loadStatic = async () => {
    const [sum, reasons, ret, activity, staffRows, memberRows] = await Promise.all([
      fetchCareSummary(),
      fetchCareReasonStats(),
      fetchRetentionStats(),
      fetchCareActivityLogs(),
      fetchManagerStaffList({ page: '1', page_size: '120', status: 'ACTIVE' }) as Promise<{ results: StaffOption[] }>,
      fetchManagerMembers({ page: '1', page_size: '150' }) as Promise<{ results?: MemberOption[]; items?: MemberOption[] }>,
    ]);
    setSummary(sum);
    setReasonStats(reasons.results || []);
    setRetention(ret);
    setLogs(activity.results || []);
    setStaff(staffRows.results || []);
    setMembers(memberRows.results || memberRows.items || []);
  };

  const loadTickets = async (nextFilters = filters, nextPage = page, nextPageSize = pageSize) => {
    const list = await fetchCareTickets({ ...nextFilters, page: String(nextPage), page_size: String(nextPageSize) });
    setTickets(list.results || []);
    setCount(list.count || 0);
    const currentStillVisible = selected && (list.results || []).some((ticket) => ticket.id === selected.id);
    if (!currentStillVisible) setSelected(list.results?.[0] || null);
  };

  const loadAll = async (nextFilters = filters, nextPage = page, nextPageSize = pageSize) => {
    setLoading(true);
    try {
      await Promise.all([loadStatic(), loadTickets(nextFilters, nextPage, nextPageSize)]);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu chăm sóc hội viên.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void loadAll(filters, 1, pageSize); }, []);
  useEffect(() => {
    if (!selected) { setDetail(null); return; }
    fetchCareTicketDetail(selected.id).then(setDetail).catch(() => setDetail(null));
  }, [selected?.id]);

  const ticketsByStatus = useMemo(() => Object.fromEntries(pipeline.map((col) => [col.key, tickets.filter((ticket) => ticket.status === col.key)])), [tickets]);
  const actionableTickets = tickets.filter((ticket) => ['NEW', 'IN_PROGRESS', 'OVERDUE'].includes(ticket.status)).slice(0, 6);
  const totalPages = Math.max(1, Math.ceil(count / pageSize));

  const applyFilters = async () => {
    setPage(1);
    setLoading(true);
    try { await loadTickets(filters, 1, pageSize); setError(''); }
    catch (err) { setError(err instanceof Error ? err.message : 'Không thể áp dụng bộ lọc.'); }
    finally { setLoading(false); }
  };

  const resetFilters = async () => {
    const blank = { q: '', status: '', risk_level: '', assigned_to: '', reason: '' };
    setFilters(blank);
    setPage(1);
    await loadAll(blank, 1, pageSize);
  };

  const scanRisk = async () => {
    setMessage('');
    const res = await scanCareRisk();
    setMessage(res.message || `Đã quét ${res.scanned_members} hội viên, tạo ${res.created_tickets} phiếu mới.`);
    await loadAll(filters, page, pageSize);
  };

  if (!user) return null;

  return <DashboardShell topNav={<ManagerTopNav active="care" user={user} />}>
    <PageHeader
      title="Chăm sóc hội viên"
      description="Theo dõi rủi ro rời bỏ, phân công chăm sóc và ghi nhận lịch sử liên hệ từ cùng một hệ thống phiếu."
      actions={<div className="flex flex-wrap gap-2"><Button onClick={() => void scanRisk()}><Sparkles className="h-4 w-4" /> Quét rủi ro</Button><Button variant="secondary" onClick={() => setModal('create')}><HeartHandshake className="h-4 w-4" /> Tạo phiếu chăm sóc</Button></div>}
    />
    {message && <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">{message}</div>}
    {error && <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">{error}</div>}

    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-6">
      <StatCard label="Rủi ro cao" value={String(summary.high_risk_members)} helper="Cần quản lý theo dõi" icon={ShieldAlert} tone="red" />
      <StatCard label="Phiếu đang mở" value={String(summary.open_tickets)} helper="Chưa kết thúc xử lý" icon={HeartHandshake} tone="blue" />
      <StatCard label="Quá hạn" value={String(summary.overdue_tickets)} helper="Cần xử lý sớm" icon={Clock3} tone="amber" />
      <StatCard label="Đã giữ chân" value={String(summary.successful_tickets)} helper="Kết quả chăm sóc tốt" icon={CheckCircle2} tone="green" />
      <StatCard label="Tỷ lệ giữ chân" value={`${summary.success_rate}%`} helper="Trên phiếu đã kết thúc" icon={Sparkles} tone="purple" />
      <StatCard label="Cần gọi hôm nay" value={String(summary.calls_due_today)} helper="Đến hạn chăm sóc" icon={PhoneCall} tone="cyan" />
    </section>

    <SectionCard title="Bộ lọc nhanh" icon={<Search className="h-4 w-4" />} actionLabel="" className="mt-5">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-6">
        <div className="xl:col-span-2"><label className="mb-1.5 block text-sm font-bold text-slate-700">Tìm kiếm</label><div className="relative"><div className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 pointer-events-none"><Search className="h-4 w-4" /></div><input className="w-full rounded-xl border border-slate-200 py-2 pl-10 pr-3 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none" placeholder="Tên hội viên, mã hội viên, SĐT..." value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} /></div></div>
        <Select label="Trạng thái" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>{statusOptions.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
        <Select label="Lý do" value={filters.reason} onChange={(e) => setFilters({ ...filters, reason: e.target.value })}><option value="">Tất cả</option>{reasonOptions.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
        <Select label="Mức rủi ro" value={filters.risk_level} onChange={(e) => setFilters({ ...filters, risk_level: e.target.value })}>{riskOptions.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
        <Select label="Phụ trách" value={filters.assigned_to} onChange={(e) => setFilters({ ...filters, assigned_to: e.target.value })}><option value="">Tất cả</option>{staff.map((item) => <option key={item.id} value={item.id}>{item.full_name}</option>)}</Select>
      </div>
      <div className="mt-4 flex flex-wrap gap-2"><Button disabled={loading} onClick={() => void applyFilters()}>Áp dụng lọc</Button><Button variant="secondary" disabled={loading} onClick={() => void resetFilters()}>Đặt lại</Button></div>
    </SectionCard>

    <section className="mt-5">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div><h2 className="text-xl font-black text-slate-900">Quy trình chăm sóc</h2><p className="text-sm text-slate-500">Mỗi cột là một trạng thái xử lý của cùng một phiếu chăm sóc.</p></div>
        {loading && <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">Đang tải...</span>}
      </div>
      <div className="grid gap-4 xl:grid-cols-5">
        {pipeline.map((col) => {
          const Icon = col.icon;
          const rows = ticketsByStatus[col.key] || [];
          return <Card key={col.key} className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-black text-slate-800"><Icon className="h-4 w-4" />{col.title}</h3>
              <StatusBadge tone={col.tone}>{rows.length}</StatusBadge>
            </div>
            <div className="max-h-[360px] space-y-3 overflow-y-auto pr-1">
              {rows.map((ticket) => <TicketCard key={ticket.id} ticket={ticket} active={selected?.id === ticket.id} onClick={() => setSelected(ticket)} />)}
              {rows.length === 0 && <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">Chưa có phiếu trong trạng thái này.</p>}
            </div>
          </Card>;
        })}
      </div>
    </section>

    <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_420px]">
      <SectionCard title="Danh sách phiếu chăm sóc" icon={<UsersRound className="h-4 w-4" />} actionLabel="">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
          <p>{count ? `Hiển thị ${Math.min((page - 1) * pageSize + 1, count)}–${Math.min(page * pageSize, count)} trong ${count} phiếu` : 'Chưa có phiếu phù hợp.'}</p>
          <div className="flex items-center gap-2">
            <select className="rounded-lg border border-slate-200 px-2 py-1" value={pageSize} onChange={(e) => { const next = Number(e.target.value); setPageSize(next); setPage(1); void loadAll(filters, 1, next); }}><option value={15}>15 / trang</option><option value={20}>20 / trang</option><option value={30}>30 / trang</option></select>
            <button className="rounded-lg border border-slate-200 p-1 disabled:opacity-40" disabled={page <= 1 || loading} onClick={() => { const next = page - 1; setPage(next); void loadAll(filters, next, pageSize); }}><ChevronLeft className="h-4 w-4" /></button>
            <span className="font-bold">{page}/{totalPages}</span>
            <button className="rounded-lg border border-slate-200 p-1 disabled:opacity-40" disabled={page >= totalPages || loading} onClick={() => { const next = page + 1; setPage(next); void loadAll(filters, next, pageSize); }}><ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>
        <div className="max-h-[560px] overflow-auto rounded-2xl border border-slate-200 pr-1">
          <table className="w-full min-w-max text-sm">
            <thead className="sticky top-0 z-10 bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Mã phiếu</th>
                <th className="px-4 py-3">Hội viên</th>
                <th className="px-4 py-3 text-center">Rủi ro</th>
                <th className="px-4 py-3">Lý do</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3">Hạn xử lý</th>
                <th className="px-4 py-3">Phụ trách</th>
                <th className="px-4 py-3">Ghi chú mới</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tickets.map((ticket) => (
                <tr key={ticket.id} onClick={() => setSelected(ticket)} className={`cursor-pointer transition hover:bg-indigo-50 ${selected?.id === ticket.id ? 'bg-indigo-50' : ''}`}>
                  <td className="whitespace-nowrap px-4 py-3 font-bold">{ticket.ticket_code}</td>
                  <td className="px-4 py-3">
                    <p className="truncate font-bold" title={ticket.member_name}>{ticket.member_name}</p>
                    <p className="flex items-center gap-1 truncate text-xs text-slate-500"><Phone className="h-3 w-3" />{ticket.member_code} - {ticket.phone || 'Chưa có SĐT'}</p>
                  </td>
                  <td className="px-4 py-3 text-center"><StatusBadge tone={riskTone(ticket.risk_level)}>{ticket.risk_score}/100</StatusBadge></td>
                  <td className="px-4 py-3"><p className="truncate" title={ticket.reason_label}>{ticket.reason_label}</p></td>
                  <td className="px-4 py-3"><StatusBadge tone={ticket.status === 'SUCCESSFUL' ? 'green' : ticket.status === 'FAILED' ? 'slate' : ticket.status === 'OVERDUE' ? 'red' : 'blue'}>{ticket.status_label}</StatusBadge></td>
                  <td className="px-4 py-3"><div className="flex items-center gap-1.5"><Calendar className="h-4 w-4 text-slate-400" />{fmtDate(ticket.due_at)}</div></td>
                  <td className="px-4 py-3"><p className="flex items-center gap-1.5 truncate" title={ticket.assigned_to_name || 'Chưa phân công'}><UserRound className="h-4 w-4 text-slate-400" />{ticket.assigned_to_name || 'Chưa phân công'}</p></td>
                  <td className="px-4 py-3"><p className="truncate" title={ticket.latest_note || 'Chưa có ghi chú'}>{ticket.latest_note || 'Chưa có ghi chú'}</p></td>
                </tr>
              ))}
            </tbody>
          </table>
          {tickets.length === 0 && <p className="p-6 text-center text-slate-500">Chưa có phiếu chăm sóc theo bộ lọc.</p>}
        </div>
      </SectionCard>
      <DetailPanel detail={detail} loading={loading} onContact={() => setModal('contact')} onUpdate={() => setModal('update')} onSuccess={() => setModal('success')} onFailed={() => setModal('failed')} />
    </div>

    <div className="mt-5 grid gap-5 lg:grid-cols-4">
      <SectionCard title="Hiệu quả giữ chân" icon={<CheckCircle2 className="h-4 w-4" />} actionLabel=""><div className="space-y-3 text-sm"><InfoLine label="Thành công" value={retention.successful} /><InfoLine label="Thất bại" value={retention.failed} /><InfoLine label="Đang theo dõi" value={retention.tracking} /><InfoLine label="Tỷ lệ giữ chân" value={`${retention.success_rate}%`} /></div></SectionCard>
      <SectionCard title="Lý do phổ biến" icon={<AlertTriangle className="h-4 w-4" />} actionLabel=""><div className="max-h-[260px] space-y-3 overflow-y-auto pr-1">{reasonStats.length === 0 && <p className="text-sm text-slate-500">Chưa có dữ liệu lý do.</p>}{reasonStats.slice(0, 8).map((row) => <div key={row.reason}><div className="flex justify-between text-sm"><span>{row.reason_label}</span><b>{row.count}</b></div><div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-indigo-500" style={{ width: `${Math.min(row.percentage, 100)}%` }} /></div></div>)}</div></SectionCard>
      <SectionCard title="Việc cần xử lý" icon={<Clock3 className="h-4 w-4" />} actionLabel=""><div className="max-h-[260px] space-y-3 overflow-y-auto pr-1">{actionableTickets.map((ticket) => <button key={ticket.id} onClick={() => setSelected(ticket)} className="block w-full rounded-xl bg-amber-50 p-3 text-left text-sm hover:bg-amber-100"><b className="block truncate">{ticket.member_name}</b><span className="block truncate">{ticket.reason_label} · {fmtDate(ticket.due_at)}</span></button>)}{actionableTickets.length === 0 && <p className="text-sm text-slate-500">Chưa có việc cần xử lý.</p>}</div></SectionCard>
      <SectionCard title="Nhật ký gần đây" icon={<History className="h-4 w-4" />} actionLabel=""><div className="max-h-[260px] space-y-3 overflow-y-auto pr-1">{logs.length === 0 && <p className="text-sm text-slate-500">Chưa có hoạt động chăm sóc.</p>}{logs.slice(0, 12).map((log) => <div key={log.id} className="border-b pb-2 text-sm"><b>{log.ticket_code}</b> · {log.member_name}<p className="line-clamp-2 text-slate-500">{log.note || log.action_label || 'Hoạt động chăm sóc'} · {fmtDate(log.created_at)}</p></div>)}</div></SectionCard>
    </div>

    {modal && <CareModal kind={modal} ticket={selected} staff={staff} members={members} onClose={() => setModal(null)} onDone={async (nextDetail) => { setModal(null); if (nextDetail) setDetail(nextDetail); await loadAll(filters, page, pageSize); const detailId = nextDetail?.id || selected?.id; if (detailId) fetchCareTicketDetail(detailId).then(setDetail).catch(() => setDetail(null)); }} />}
  </DashboardShell>;
}

function TicketCard({ ticket, active, onClick }: { key?: number; ticket: CareTicketListItem; active: boolean; onClick: () => void }) {
  return <button onClick={onClick} className={`w-full min-w-0 rounded-2xl border p-3 text-left transition ${active ? 'border-indigo-300 bg-indigo-50' : 'border-slate-100 bg-slate-50 hover:border-indigo-200 hover:bg-white'}`}>
    <div className="flex items-center justify-between gap-2 text-xs font-bold"><span className="truncate">{ticket.ticket_code}</span><StatusBadge tone={riskTone(ticket.risk_level)}>{riskLevelText(ticket.risk_level, ticket.risk_level_label)} • {ticket.risk_score}/100</StatusBadge></div>
    <p className="mt-2 truncate font-bold text-slate-900" title={ticket.member_name}>{ticket.member_name}</p>
    <p className="truncate text-xs text-slate-500" title={ticket.reason_label}>{ticket.reason_label}</p>
    <p className="mt-2 truncate text-xs text-slate-600" title={`${ticket.assigned_to_name || 'Chưa phân công'} · ${fmtDate(ticket.due_at)}`}>{ticket.assigned_to_name || 'Chưa phân công'} · {fmtDate(ticket.due_at)}</p>
  </button>;
}

function InfoLine({ label, value }: { label: string; value: string | number }) {
  return <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2"><span className="text-slate-500">{label}</span><b>{value}</b></div>;
}

function DetailPanel({ detail, loading, onContact, onUpdate, onSuccess, onFailed }: { detail: CareTicketDetail | null; loading: boolean; onContact: () => void; onUpdate: () => void; onSuccess: () => void; onFailed: () => void }) {
  if (!detail) return <SectionCard title="Chi tiết phiếu" icon={<HeartHandshake className="h-4 w-4" />} actionLabel="" className="sticky top-24 self-start"><p className="text-sm text-slate-500">Chọn một phiếu để xem hồ sơ, rủi ro và lịch sử chăm sóc.</p></SectionCard>;
  return <SectionCard title="Chi tiết phiếu" icon={<HeartHandshake className="h-4 w-4" />} actionLabel="" className="sticky top-24 max-h-[calc(100vh-7rem)] self-start overflow-y-auto">
    <div className="rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950 p-5 text-white"><p className="text-xs font-bold text-white/60">{detail.ticket_code}</p><div className="mt-2 flex items-start justify-between gap-3"><div><h2 className="text-2xl font-black">{detail.member.member_name}</h2><p className="text-sm text-white/70">{detail.member.member_code} · {detail.member.phone || 'Chưa có SĐT'}</p></div><div className="rounded-2xl bg-white/12 px-3 py-2 text-center"><p className="text-xs font-bold">Điểm rủi ro</p><p className="text-2xl font-black">{detail.risk_score}<span className="text-sm font-medium text-white/60">/100</span></p></div></div><div className="mt-3 flex flex-wrap gap-2"><StatusBadge tone={riskTone(detail.risk_level)}>{riskLevelText(detail.risk_level, detail.risk_level_label)}</StatusBadge><StatusBadge tone={detail.status === 'OVERDUE' ? 'red' : detail.status === 'SUCCESSFUL' ? 'green' : 'blue'}>{detail.status_label}</StatusBadge></div></div>
    <div className="mt-4 grid grid-cols-2 gap-3 text-sm"><InfoBox label="Gói hiện tại" value={detail.member.current_package?.name || 'Chưa có gói'} /><InfoBox label="Công nợ" value={money(detail.member.debt_amount)} /><InfoBox label="Check-in gần nhất" value={fmtDate(detail.last_checkin)} /><InfoBox label="Hạn xử lý" value={fmtDate(detail.due_at)} /><InfoBox label="Phụ trách" value={detail.assigned_to_name || 'Chưa phân công'} /><InfoBox label="Lý do" value={detail.reason_label} /></div>
    <div className="mt-4 rounded-2xl border border-slate-200 p-4"><h3 className="font-black">Tín hiệu rủi ro</h3><div className="mt-3 grid gap-2 text-sm"><InfoLine label="Ngày chưa đến phòng" value={String(detail.risk_signals.days_since_last_checkin ?? '—')} /><InfoLine label="Gói còn lại" value={`${String(detail.risk_signals.package_expiring_days ?? '—')} ngày`} /><InfoLine label="Lượt check-in bị từ chối 30 ngày" value={String(detail.risk_signals.rejected_checkins_30d ?? 0)} /><InfoLine label="Bảo lưu" value={detail.freeze.active ? 'Đang bảo lưu' : detail.freeze.pending ? 'Chờ duyệt' : 'Không'} /></div></div>
    <div className="mt-4 rounded-2xl border border-blue-100 bg-blue-50 p-4"><h3 className="font-black text-blue-900">Kịch bản chăm sóc đề xuất</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-blue-900/80">{detail.suggested_actions.map((item) => <li key={item}>{item}</li>)}</ul></div>
    <div className="mt-4 grid grid-cols-2 gap-2"><Button onClick={onContact} className="rounded-full"><PhoneCall className="h-4 w-4" /> Ghi nhận liên hệ</Button><Button variant="secondary" onClick={onUpdate} className="rounded-full">Cập nhật</Button><Button className="rounded-full bg-emerald-600 hover:bg-emerald-700" onClick={onSuccess}>Thành công</Button><Button variant="danger" onClick={onFailed} className="rounded-full">Thất bại</Button></div>
    <h3 className="mt-5 font-black">Dòng thời gian</h3><div className="mt-3 max-h-[360px] space-y-3 overflow-y-auto pr-1">{detail.timeline_logs.map((log) => <div key={log.id} className="rounded-2xl border border-slate-100 p-3 text-sm"><b>{log.action_label}</b><p className="text-slate-500">{log.actor || 'Hệ thống'} · {fmtDate(log.created_at)}</p>{log.note && <p className="mt-1">{log.note}</p>}</div>)}</div>{loading && <p className="mt-3 text-sm text-slate-500">Đang tải...</p>}
  </SectionCard>;
}

function InfoBox({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><b className="text-slate-900">{value}</b></div>;
}

function CareModal({ kind, ticket, staff, members, onClose, onDone }: { kind: ModalKind; ticket: CareTicketListItem | null; staff: StaffOption[]; members: MemberOption[]; onClose: () => void; onDone: (detail?: CareTicketDetail) => void }) {
  const [form, setForm] = useState<Record<string, string>>({ member_code: members[0]?.member_code || '', reason: 'LOW_ATTENDANCE', priority: 'MEDIUM', due_at: new Date(Date.now() + 86400000).toISOString().slice(0, 16), assigned_to: '', note: '', contact_method: 'CALL', status: ticket?.status || 'IN_PROGRESS', resolution_note: '' });
  const [memberSearch, setMemberSearch] = useState('');
  const [error, setError] = useState('');
  const memberOptions = members.filter((member) => `${member.full_name} ${member.member_code} ${member.phone}`.toLowerCase().includes(memberSearch.toLowerCase())).slice(0, 30);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      let nextDetail: CareTicketDetail | undefined;
      if (kind === 'create') await createCareTicket({ ...form, due_at: form.due_at ? new Date(form.due_at).toISOString() : undefined });
      if (kind === 'contact' && ticket) nextDetail = await contactCareTicket(ticket.id, { contact_method: form.contact_method, note: form.note });
      if (kind === 'update' && ticket) await updateCareTicket(ticket.id, { status: form.status, priority: form.priority, assigned_to: form.assigned_to || null, due_at: form.due_at ? new Date(form.due_at).toISOString() : undefined, note: form.note });
      if (kind === 'success' && ticket) nextDetail = await closeCareTicketSuccess(ticket.id, { resolution_note: form.resolution_note });
      if (kind === 'failed' && ticket) nextDetail = await closeCareTicketFailed(ticket.id, { resolution_note: form.resolution_note });
      onDone(nextDetail);
    } catch (err) { setError(err instanceof Error ? err.message : 'Không thể lưu thao tác.'); }
  };
  const title = kind === 'create' ? 'Tạo phiếu chăm sóc' : kind === 'contact' ? 'Ghi nhận liên hệ' : kind === 'update' ? 'Cập nhật phiếu' : kind === 'success' ? 'Đánh dấu thành công' : 'Đánh dấu thất bại';
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"><form onSubmit={submit} className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-[2rem] bg-white p-7 shadow-2xl"><div className="mb-5 flex items-start justify-between"><div><h2 className="text-2xl font-black">{title}</h2><p className="text-sm text-slate-500">Mọi cập nhật sẽ được ghi vào lịch sử chăm sóc của hội viên.</p></div><button type="button" onClick={onClose} className="rounded-full bg-slate-100 px-3 py-1 text-xl font-bold">×</button></div>{error && <p className="mb-3 rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">{error}</p>}
    {kind === 'create' && <div className="grid gap-4 md:grid-cols-2"><div className="md:col-span-2"><label className="mb-1.5 block text-sm font-bold text-slate-700">Tìm hội viên</label><div className="relative"><div className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 pointer-events-none"><Search className="h-4 w-4" /></div><input className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm focus:border-[#5252D4] focus:ring-2 focus:ring-[#5252D4]/20 outline-none" placeholder="Gõ tên, SĐT hoặc mã hội viên..." value={memberSearch} onChange={(e) => setMemberSearch(e.target.value)} /></div></div><Select required label="Hội viên" value={form.member_code} onChange={(e) => setForm({ ...form, member_code: e.target.value })}><option value="">Chọn hội viên</option>{memberOptions.map((member) => <option key={member.member_code} value={member.member_code}>{member.full_name} · {member.phone}</option>)}</Select><Select required label="Lý do chăm sóc" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })}>{reasonOptions.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select><Select label="Mức ưu tiên" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}><option value="LOW">Thấp</option><option value="MEDIUM">Trung bình</option><option value="HIGH">Cao</option><option value="URGENT">Gấp</option></Select><Select label="Nhân viên phụ trách" value={form.assigned_to} onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}><option value="">Chưa phân công</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.full_name} · {roleLabel(s.role_label || s.role)}</option>)}</Select><Input required label="Hạn xử lý" type="datetime-local" value={form.due_at} onChange={(e) => setForm({ ...form, due_at: e.target.value })} /><label className="block"><span className="mb-1.5 block text-sm font-bold text-slate-700">Ghi chú</span><textarea className="min-h-[92px] w-full rounded-xl border border-slate-200 px-4 py-3 text-sm focus:border-[#5252D4] focus:outline-none focus:ring-2 focus:ring-[#5252D4]/20" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Nội dung cần trao đổi, cam kết hoặc lưu ý cho nhân viên phụ trách..." /></label></div>}
    {kind === 'contact' && <div className="space-y-4"><Select label="Phương thức liên hệ" value={form.contact_method} onChange={(e) => setForm({ ...form, contact_method: e.target.value })}><option value="CALL">Gọi điện</option><option value="IN_PERSON">Trao đổi trực tiếp</option><option value="ZALO">Ghi nhận Zalo thủ công</option><option value="SMS">Ghi nhận SMS thủ công</option><option value="NOTE">Ghi chú</option></Select><label className="block"><span className="mb-1.5 block text-sm font-bold text-slate-700">Ghi chú liên hệ</span><textarea required className="min-h-[120px] w-full rounded-xl border border-slate-200 px-4 py-3 text-sm focus:border-[#5252D4] focus:outline-none focus:ring-2 focus:ring-[#5252D4]/20" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label></div>}
    {kind === 'update' && <div className="grid gap-4 md:grid-cols-2"><Select label="Trạng thái" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>{statusOptions.filter(([v]) => v).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select><Select label="Mức ưu tiên" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}><option value="LOW">Thấp</option><option value="MEDIUM">Trung bình</option><option value="HIGH">Cao</option><option value="URGENT">Gấp</option></Select><Select label="Nhân viên phụ trách" value={form.assigned_to} onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}><option value="">Chưa phân công</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}</Select><Input label="Hạn xử lý" type="datetime-local" value={form.due_at} onChange={(e) => setForm({ ...form, due_at: e.target.value })} /><label className="block md:col-span-2"><span className="mb-1.5 block text-sm font-bold text-slate-700">Ghi chú cập nhật</span><textarea className="min-h-[110px] w-full rounded-xl border border-slate-200 px-4 py-3 text-sm focus:border-[#5252D4] focus:outline-none focus:ring-2 focus:ring-[#5252D4]/20" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label></div>}
    {(kind === 'success' || kind === 'failed') && <label className="block"><span className="mb-1.5 block text-sm font-bold text-slate-700">Ghi chú kết quả</span><textarea required className="min-h-[120px] w-full rounded-xl border border-slate-200 px-4 py-3 text-sm focus:border-[#5252D4] focus:outline-none focus:ring-2 focus:ring-[#5252D4]/20" value={form.resolution_note} onChange={(e) => setForm({ ...form, resolution_note: e.target.value })} /></label>}
    <div className="mt-6 flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Hủy</Button><Button type="submit">Lưu</Button></div></form></div>;
}
