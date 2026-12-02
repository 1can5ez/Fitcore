import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Dumbbell,
  Gauge,
  Layers,
  Phone,
  Search,
  ShieldAlert,
  UserRound,
} from 'lucide-react';
import { fetchEntitlementDetail, fetchEntitlementLedger, fetchEntitlementSummary, fetchEntitlements } from '../../api/adapters/managerEntitlementsApi';
import { SectionCard, StatCard, StatusBadge } from '../../shared/components/business';
import { DashboardShell, ManagerTopNav, PageHeader } from '../../shared/components/layout';
import { authService } from '../../services/authService';

type EntitlementRow = {
  id: number;
  member_code: string;
  member_name: string;
  phone: string;
  entitlement_type: string;
  entitlement_label: string;
  total_qty: number;
  used_qty: number;
  remaining_qty: number;
  unit: string;
  status: string;
  expiry_date: string | null;
  start_date?: string | null;
  package_name: string | null;
  source_ref?: string;
  is_low_balance: boolean;
  is_expired: boolean;
};
type LedgerRow = { id: number; created_at: string; action: string; action_label: string; delta: number; balance_after: number; actor_name: string; note: string; source_ref: string };
type EntitlementListResp = { count?: number; page?: number; page_size?: number; results?: EntitlementRow[] } | EntitlementRow[];
type FilterState = { q: string; entitlement_type: string; status: string; date_from: string; date_to: string; low_balance: string };

type Summary = {
  active_entitlements_count?: number;
  pt_sessions_remaining?: number;
  group_class_remaining?: number;
  body_metrics_remaining?: number;
  gym_access_active_count?: number;
  low_balance_count?: number;
  expired_count?: number;
  aggregate?: Record<'PT_SESSION' | 'GROUP_CLASS' | 'BODY_METRICS' | 'GYM_ACCESS', {
    total?: number;
    used?: number;
    remaining?: number;
  }>;
};

const statusTone = (status: string): 'green' | 'red' | 'amber' | 'blue' | 'slate' => ({ ACTIVE: 'green', EXHAUSTED: 'amber', EXPIRED: 'red', FROZEN: 'blue' }[status] as any || 'slate');
const statusLabel = (status: string) => ({ ACTIVE: 'Đang hoạt động', EXHAUSTED: 'Đã dùng hết', EXPIRED: 'Hết hạn', FROZEN: 'Tạm ngưng' }[status] || status);
const typeIcon = (type: string) => ({ GYM_ACCESS: Dumbbell, PT_SESSION: UserRound, GROUP_CLASS: Layers, BODY_METRICS: Activity }[type] || ClipboardList);
const typeLabel = (type: string) => ({ PT_SESSION: 'Buổi PT', GROUP_CLASS: 'Lớp nhóm', BODY_METRICS: 'Đo chỉ số cơ thể', GYM_ACCESS: 'Vào phòng tập' }[type] || type);
const actionLabelMap: Record<string, string> = { INITIAL_GRANT: 'Cấp quyền lợi', GRANT_FROM_PLAN: 'Cấp từ gói tập', USE_PT_SESSION: 'Dùng buổi PT', USE_GROUP_CLASS: 'Dùng lớp nhóm', USE_BODY_METRICS: 'Dùng đo chỉ số', CHECKIN_USE: 'Check-in', MANUAL_ADJUSTMENT: 'Điều chỉnh', REFUND_REVERSAL: 'Hoàn quyền lợi' };
const fmt = (v?: string | null) => v ? new Date(v).toLocaleDateString('vi-VN') : '—';
const sourceDisplay = (value?: string) => {
  if (!value) return '—';
  const up = value.toUpperCase();
  if (up.includes('INV-')) return `Hóa đơn ${up.slice(up.indexOf('INV-'))}`;
  if (up.includes('BOOKING')) return 'Lịch đặt';
  return value;
};
const pct = (used: number, total: number) => total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;

export function EntitlementsManagementPage() {
  const user = authService.getCurrentUser();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [rows, setRows] = useState<EntitlementRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [filters, setFilters] = useState<FilterState>({ q: '', entitlement_type: '', status: '', date_from: '', date_to: '', low_balance: '' });

  const load = async (nextFilters = filters, nextPage = page, nextPageSize = pageSize) => {
    try {
      setLoading(true);
      setError('');
      const [s, listResp] = await Promise.all([
        fetchEntitlementSummary() as Promise<Summary>,
        fetchEntitlements({ ...nextFilters, page: String(nextPage), page_size: String(nextPageSize) }) as Promise<EntitlementListResp>,
      ]);
      const list = Array.isArray(listResp) ? listResp : (listResp.results || []);
      const listCount = Array.isArray(listResp) ? listResp.length : (listResp.count ?? list.length);
      setSummary(s);
      setRows(list);
      setTotal(listCount);
      const keep = selectedId && list.some((x) => x.id === selectedId);
      const nextSelected = keep ? selectedId : (list[0]?.id ?? null);
      setSelectedId(nextSelected || null);
      if (!nextSelected) { setDetail(null); setLedger([]); }
    } catch {
      setError('Không thể tải dữ liệu quyền lợi. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(filters, 1, pageSize); }, []);
  useEffect(() => {
    if (!selectedId) return;
    void Promise.all([fetchEntitlementDetail(selectedId), fetchEntitlementLedger(selectedId)]).then(([d, l]) => {
      setDetail(d);
      setLedger((l as LedgerRow[]) || []);
    });
  }, [selectedId]);

  const warnings = useMemo(() => rows.filter((r) => r.is_low_balance || r.is_expired || r.status === 'EXHAUSTED'), [rows]);
  const aggregate = useMemo(() => {
    const base: Record<string, { total: number; used: number; remaining: number; label: string }> = {
      PT_SESSION: { total: 0, used: 0, remaining: 0, label: 'Buổi PT' },
      GROUP_CLASS: { total: 0, used: 0, remaining: 0, label: 'Lớp nhóm' },
      BODY_METRICS: { total: 0, used: 0, remaining: 0, label: 'Đo chỉ số cơ thể' },
      GYM_ACCESS: { total: 0, used: 0, remaining: 0, label: 'Vào phòng tập' },
    };
    rows.forEach((r) => { if (base[r.entitlement_type]) { base[r.entitlement_type].total += r.total_qty; base[r.entitlement_type].used += r.used_qty; base[r.entitlement_type].remaining += r.remaining_qty; } });
    return base;
  }, [rows]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  const runFilter = async (nextFilters = filters) => {
    setFilters(nextFilters);
    setPage(1);
    await load(nextFilters, 1, pageSize);
  };

  if (!user) return null;

  return <DashboardShell topNav={<ManagerTopNav active="entitlements" user={user} />}>
    <PageHeader title="Quyền lợi hội viên" description="Theo dõi số buổi còn lại, hạn sử dụng và lịch sử dùng quyền lợi phát sinh từ gói đã bán." />

    {summary && <section className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
      <StatCard label="Đang hiệu lực" value={String(summary.active_entitlements_count ?? 0)} helper="Quyền lợi còn khả dụng" icon={Gauge} tone="blue" />
      <StatCard label="Buổi PT còn lại" value={String(summary.pt_sessions_remaining ?? 0)} helper="Từ các gói PT" icon={UserRound} tone="green" />
      <StatCard label="Lớp nhóm còn lại" value={String(summary.group_class_remaining ?? 0)} helper="Từ gói lớp nhóm" icon={Layers} tone="purple" />
      <StatCard label="Đo chỉ số còn lại" value={String(summary.body_metrics_remaining ?? 0)} helper="Dịch vụ đo cơ thể" icon={Activity} tone="cyan" />
      <StatCard label="Cần chú ý" value={String((summary.low_balance_count ?? 0) + (summary.expired_count ?? 0))} helper="Sắp hết hoặc hết hạn" icon={ShieldAlert} tone="amber" />
    </section>}

    <SectionCard title="Bộ lọc" icon={<Search className="h-4 w-4" />} actionLabel="" className="mb-5">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-6">
        <label className="xl:col-span-2"><span className="mb-1.5 block text-sm font-bold text-slate-700">Tìm kiếm</span><div className="relative"><div className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 pointer-events-none"><Search className="h-4 w-4" /></div><input className="w-full rounded-xl border border-slate-200 py-2 pl-10 pr-3 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} placeholder="Tên, mã hội viên, SĐT, loại quyền lợi..." /></div></label>
        <SelectField label="Loại quyền lợi" value={filters.entitlement_type} onChange={(value) => setFilters({ ...filters, entitlement_type: value })} options={[['', 'Tất cả'], ['GYM_ACCESS', 'Vào phòng tập'], ['PT_SESSION', 'Buổi PT'], ['GROUP_CLASS', 'Lớp nhóm'], ['BODY_METRICS', 'Đo chỉ số cơ thể']]} />
        <SelectField label="Trạng thái" value={filters.status} onChange={(value) => setFilters({ ...filters, status: value })} options={[['', 'Tất cả'], ['ACTIVE', 'Đang hoạt động'], ['EXHAUSTED', 'Đã dùng hết'], ['EXPIRED', 'Hết hạn'], ['FROZEN', 'Tạm ngưng']]} />
        <SelectField label="Cần chú ý" value={filters.low_balance} onChange={(value) => setFilters({ ...filters, low_balance: value })} options={[['', 'Tất cả'], ['true', 'Sắp hết / hết hạn'], ['false', 'Đang ổn định']]} />
        <label><span className="mb-1.5 block text-sm font-bold text-slate-700">Đến ngày</span><input type="date" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" value={filters.date_to} onChange={(e) => setFilters({ ...filters, date_to: e.target.value })} /></label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2"><button className="rounded-full bg-blue-600 px-4 py-2 text-sm font-semibold text-white" onClick={() => void runFilter(filters)}>Lọc</button><button className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700" onClick={() => void runFilter({ q: '', entitlement_type: '', status: '', date_from: '', date_to: '', low_balance: '' })}>Đặt lại</button></div>
    </SectionCard>

    {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}

    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_390px] items-start">
      <SectionCard title="Danh sách quyền lợi" icon={<ClipboardList className="h-4 w-4" />} actionLabel="">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
          <p>{total > 0 ? `Hiển thị ${from}–${to} trong tổng số ${total} quyền lợi` : 'Chưa có quyền lợi phù hợp.'}</p>
          <Pager page={page} totalPages={totalPages} pageSize={pageSize} loading={loading} onPageSize={(ps) => { setPageSize(ps); setPage(1); void load(filters, 1, ps); }} onPage={(p) => { setPage(p); void load(filters, p, pageSize); }} />
        </div>
        {loading ? <p className="text-sm text-slate-500">Đang tải dữ liệu quyền lợi...</p> : rows.length === 0 ? <p className="text-sm text-slate-500">Chưa có quyền lợi nào phù hợp.</p> : <div className="max-h-[560px] overflow-auto rounded-2xl border border-slate-200"><table className="w-full min-w-[860px] text-sm"><thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-3 text-left">Hội viên</th><th className="px-3 py-3 text-left">Quyền lợi</th><th className="px-3 py-3 text-left">Số dư</th><th className="px-3 py-3 text-left">Gói cấp</th><th className="px-3 py-3 text-left">Hạn dùng</th><th className="px-3 py-3 text-left">Trạng thái</th></tr></thead><tbody className="divide-y divide-slate-100">{rows.map((r) => <EntitlementTableRow key={r.id} row={r} selected={selectedId === r.id} onClick={() => setSelectedId(r.id)} />)}</tbody></table></div>}
      </SectionCard>

      <div className="sticky top-24 space-y-5 self-start">
        <DetailCard detail={detail} />
        <SectionCard title="Cảnh báo quyền lợi" icon={<AlertTriangle className="h-4 w-4" />} actionLabel="">
          {warnings.length === 0 ? <p className="text-sm text-slate-500">Chưa có cảnh báo quyền lợi trong danh sách đang xem.</p> : <div className="max-h-[300px] space-y-2 overflow-y-auto pr-1">{warnings.map((r) => <WarningRow key={r.id} row={r} />)}</div>}
        </SectionCard>
      </div>
    </div>

    <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
      <SectionCard title="Lịch sử sử dụng quyền lợi" icon={<ClipboardList className="h-4 w-4" />} actionLabel="">
        {!selectedId ? <p className="text-sm text-slate-500">Chọn một quyền lợi để xem lịch sử sử dụng.</p> : ledger.length === 0 ? <p className="text-sm text-slate-500">Chưa có lịch sử sử dụng quyền lợi.</p> : <div className="max-h-[420px] overflow-auto rounded-2xl border border-slate-200"><table className="w-full min-w-[900px] text-sm"><thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-3 text-left">Thời gian</th><th className="px-3 py-3 text-left">Nội dung</th><th className="px-3 py-3 text-left">Thay đổi</th><th className="px-3 py-3 text-left">Số dư sau</th><th className="px-3 py-3 text-left">Người thực hiện</th><th className="px-3 py-3 text-left">Ghi chú</th></tr></thead><tbody className="divide-y divide-slate-100">{ledger.map((x) => <tr key={x.id}><td className="px-3 py-3">{new Date(x.created_at).toLocaleString('vi-VN')}</td><td className="px-3 py-3">{actionLabelMap[x.action] || x.action_label || 'Cập nhật quyền lợi'}</td><td className={`px-3 py-3 font-bold ${x.delta >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{x.delta > 0 ? `+${x.delta}` : x.delta}</td><td className="px-3 py-3">{x.balance_after}</td><td className="px-3 py-3">{x.actor_name || '—'}</td><td className="px-3 py-3">{x.note || '—'}</td></tr>)}</tbody></table></div>}
      </SectionCard>

      <SectionCard title="Tổng hợp theo loại" icon={<Gauge className="h-4 w-4" />} actionLabel="">
        {!summary?.aggregate ? <p className="text-sm text-slate-500">Đang tải...</p> : <div className="space-y-3">{(
          [
            { ...summary.aggregate.PT_SESSION, label: 'Buổi PT' },
            { ...summary.aggregate.GROUP_CLASS, label: 'Lớp nhóm' },
            { ...summary.aggregate.BODY_METRICS, label: 'Đo chỉ số cơ thể' },
            { ...summary.aggregate.GYM_ACCESS, label: 'Vào phòng tập' }
          ]
        ).map((item) => { const usedPct = pct(item.used, item.total); return <article key={item.label} className="rounded-xl border border-slate-200 p-3"><div className="flex items-center justify-between"><p className="text-sm font-bold text-slate-800">{item.label}</p><span className="text-xs text-slate-500">Đã dùng {usedPct}%</span></div><div className="mt-2 grid grid-cols-3 gap-2 text-xs"><span>Tổng: <b>{item.total || 0}</b></span><span>Dùng: <b>{item.used || 0}</b></span><span>Còn: <b>{item.remaining || 0}</b></span></div><div className="mt-2 h-2 rounded-full bg-slate-200"><div className="h-2 rounded-full bg-indigo-500" style={{ width: `${usedPct}%` }} /></div></article>; })}</div>}
      </SectionCard>
    </div>
  </DashboardShell>;
}

function SelectField({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: string[][] }) {
  return <label><span className="mb-1.5 block text-sm font-bold text-slate-700">{label}</span><select className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>;
}

function Pager({ page, totalPages, pageSize, loading, onPageSize, onPage }: { page: number; totalPages: number; pageSize: number; loading: boolean; onPageSize: (value: number) => void; onPage: (value: number) => void }) {
  return <div className="flex items-center gap-2"><select className="rounded-lg border border-slate-200 px-2 py-1" value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))}><option value={12}>12 / trang</option><option value={24}>24 / trang</option><option value={48}>48 / trang</option></select><button className="rounded-lg border border-slate-200 p-1 disabled:opacity-40" disabled={page <= 1 || loading} onClick={() => onPage(page - 1)}><ChevronLeft className="h-4 w-4" /></button><span className="font-bold">{page}/{totalPages}</span><button className="rounded-lg border border-slate-200 p-1 disabled:opacity-40" disabled={page >= totalPages || loading} onClick={() => onPage(page + 1)}><ChevronRight className="h-4 w-4" /></button></div>;
}

function EntitlementTableRow({ row, selected, onClick }: { key?: number; row: EntitlementRow; selected: boolean; onClick: () => void }) {
  const usedPct = pct(row.used_qty, row.total_qty);
  const Icon = typeIcon(row.entitlement_type);
  return <tr className={`cursor-pointer transition ${selected ? 'bg-blue-50 outline outline-2 -outline-offset-2 outline-blue-400' : 'hover:bg-slate-50'}`} onClick={onClick}><td className="px-3 py-3"><p className="font-semibold text-slate-900">{row.member_name}</p><p className="text-xs text-slate-500 flex items-center gap-1"><Phone className="h-3 w-3" />{row.member_code} · {row.phone || 'Chưa có SĐT'}</p></td><td className="px-3 py-3"><div className="flex items-center gap-2"><span className="rounded-xl bg-blue-50 p-2 text-blue-600"><Icon className="h-4 w-4" /></span><span>{row.entitlement_label || typeLabel(row.entitlement_type)}</span></div></td><td className="px-3 py-3"><p className={`font-semibold ${row.remaining_qty <= 2 ? 'text-amber-600' : 'text-emerald-600'}`}>Còn {row.remaining_qty}/{row.total_qty} {row.unit}</p><p className="text-xs text-slate-500">Đã dùng {row.used_qty}</p><div className="mt-1 h-1.5 w-28 rounded-full bg-slate-200"><div className="h-1.5 rounded-full bg-blue-500" style={{ width: `${usedPct}%` }} /></div></td><td className="px-3 py-3">{row.package_name || 'Từ gói đã mua'}</td><td className="whitespace-nowrap px-3 py-3">{fmt(row.expiry_date)}</td><td className="px-3 py-3"><StatusBadge tone={statusTone(row.status)}>{statusLabel(row.status)}</StatusBadge></td></tr>;
}

function DetailCard({ detail }: { detail: any }) {
  if (!detail) return <SectionCard title="Chi tiết quyền lợi" icon={<ClipboardList className="h-4 w-4" />} actionLabel=""><p className="text-sm text-slate-500">Chọn một quyền lợi để xem chi tiết.</p></SectionCard>;
  const ent = detail.entitlement;
  const Icon = typeIcon(ent.entitlement_type);
  const usedPct = pct(ent.used_qty, ent.total_qty);
  return <SectionCard title="Chi tiết quyền lợi" icon={<ClipboardList className="h-4 w-4" />} actionLabel=""><div className="space-y-4 text-sm"><div className="rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-4 text-white"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold text-white/60">{detail.member.member_code}</p><h3 className="mt-1 text-xl font-black">{detail.member.member_name}</h3><p className="text-sm text-white/70">{detail.member.phone || 'Chưa có SĐT'}</p></div><span className="rounded-2xl bg-white/12 p-3"><Icon className="h-5 w-5" /></span></div><div className="mt-3 flex flex-wrap gap-2"><StatusBadge tone={statusTone(ent.status)}>{statusLabel(ent.status)}</StatusBadge><StatusBadge tone="blue">{ent.entitlement_label || typeLabel(ent.entitlement_type)}</StatusBadge></div></div><div className="grid grid-cols-3 gap-2"><InfoBox label="Tổng cấp" value={ent.total_qty} /><InfoBox label="Đã dùng" value={ent.used_qty} /><InfoBox label="Còn lại" value={`${ent.remaining_qty} ${ent.unit}`} /></div><div className="rounded-xl border border-slate-200 p-3"><div className="mb-2 flex items-center justify-between"><span className="font-bold">Mức sử dụng</span><span>{usedPct}%</span></div><div className="h-2 rounded-full bg-slate-200"><div className="h-2 rounded-full bg-blue-500" style={{ width: `${usedPct}%` }} /></div></div><div className="rounded-xl border border-slate-200 p-3"><p><span className="font-semibold">Gói cấp:</span> {detail.package?.name || 'Từ gói đã mua'}</p><p><span className="font-semibold">Hóa đơn/lịch liên quan:</span> {sourceDisplay(ent.source_ref)}</p><p><span className="font-semibold">Ngày hiệu lực:</span> {fmt(ent.effective_date)}</p><p><span className="font-semibold">Ngày hết hạn:</span> {fmt(ent.expiry_date)}</p></div><div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-800">Mọi thay đổi số dư phải được ghi qua lịch sử sử dụng quyền lợi để manager truy vết được.</div></div></SectionCard>;
}

function InfoBox({ label, value }: { label: string; value: string | number }) {
  return <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><p className="font-black text-slate-900">{value}</p></div>;
}

function WarningRow({ row }: { key?: number; row: EntitlementRow }) {
  const subject = row.entitlement_label || typeLabel(row.entitlement_type);
  const msg = row.is_expired ? `${subject} đã hết hạn` : row.status === 'EXHAUSTED' ? `${subject} đã dùng hết` : row.remaining_qty <= 2 ? `${subject} sắp hết` : `${subject} sắp hết hạn`;
  return <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800"><p className="font-semibold">{row.member_name}</p><p>{msg}</p></div>;
}
