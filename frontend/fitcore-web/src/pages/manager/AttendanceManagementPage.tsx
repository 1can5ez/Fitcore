import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  DoorOpen,
  FileWarning,
  History,
  PackageCheck,
  Phone,
  QrCode,
  Search,
  ShieldCheck,
  UserCheck,
  WalletCards,
  XCircle,
} from 'lucide-react';
import {
  fetchManagerAttendanceAttentionMembers,
  fetchManagerAttendanceLogDetail,
  fetchManagerAttendanceLogs,
  fetchManagerAttendanceSummary,
} from '../../api/adapters/managerAttendanceApi';
import { DashboardShell, ManagerTopNav, PageHeader } from '../../shared/components/layout';
import { authService } from '../../services/authService';
import { StatCard } from '../../shared/components/business/StatCard';
import { Button } from '../../shared/components/ui';

type Filters = { q: string; status: string; reason: string; date_from: string; date_to: string };
const INITIAL: Filters = { q: '', status: 'ALL', reason: 'ALL', date_from: '', date_to: '' };

const safeText = (v: unknown, f = '—') => (v == null || String(v).trim() === '' ? f : String(v));
const fmtDateTime = (v: unknown) => (v ? new Date(String(v)).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '—');
const fmtDate = (v: unknown) => (v ? new Date(String(v)).toLocaleDateString('vi-VN') : '—');
const fmtMoney = (v: unknown) => `${Number(v || 0).toLocaleString('vi-VN')}đ`;
const fmtPercent = (v: unknown) => `${Number(v || 0).toFixed(0)}%`;
const memberDisplay = (name: unknown) => safeText(name, 'Chưa liên kết hội viên');
const pageCount = (count: number, size: number) => Math.max(1, Math.ceil(count / size));

const reasonOptions = [
  ['ALL', 'Tất cả lý do'],
  ['DEBT', 'Còn công nợ'],
  ['NO_ACTIVE_PACKAGE', 'Chưa có gói'],
  ['EXPIRED_PACKAGE', 'Gói đã hết hạn'],
  ['FREEZE', 'Đang bảo lưu'],
  ['DUPLICATE_CHECKIN', 'Check-in trùng'],
  ['QR_EXPIRED', 'QR hết hạn'],
  ['MEMBER_NOT_FOUND', 'Không tìm thấy hội viên'],
];

function statusBadge(status: string) {
  return status === 'VALID'
    ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
    : 'border-rose-100 bg-rose-50 text-rose-700';
}

function reasonTone(text: string) {
  const t = text.toLowerCase();
  if (t.includes('công nợ')) return 'border-rose-200 bg-rose-50 text-rose-700';
  if (t.includes('bảo lưu')) return 'border-violet-200 bg-violet-50 text-violet-700';
  if (t.includes('qr')) return 'border-purple-200 bg-purple-50 text-purple-700';
  if (t.includes('trùng')) return 'border-blue-200 bg-blue-50 text-blue-700';
  if (t.includes('gói')) return 'border-amber-200 bg-amber-50 text-amber-700';
  return 'border-slate-200 bg-slate-50 text-slate-700';
}

function handlingSummary(detail: any) {
  if (!detail) return 'Chọn một lượt check-in để xem cách xử lý.';
  const reason = String(detail.reason_label || '').toLowerCase();
  if (detail.status === 'VALID') return 'Hội viên đủ điều kiện vào phòng. Không cần xử lý thêm.';
  if (reason.includes('công nợ')) return 'Cần chuyển sang Tài chính hoặc lễ tân để thu công nợ trước khi cho vào phòng.';
  if (reason.includes('bảo lưu')) return 'Gói đang bảo lưu. Chỉ quản lý mới nên duyệt mở lại gói hoặc xử lý ngoại lệ.';
  if (reason.includes('trùng')) return 'Hội viên vừa check-in trong thời gian giới hạn. Không tạo lượt vào phòng mới.';
  if (reason.includes('qr')) return 'QR đã hết hạn hoặc đã dùng. Yêu cầu hội viên tạo QR mới trên cổng hội viên.';
  if (reason.includes('gói')) return 'Hội viên chưa có gói hợp lệ. Cần bán/gia hạn gói trước khi check-in.';
  return 'Cần kiểm tra hồ sơ hội viên, gói hiện tại, công nợ và quyền vào phòng.';
}

function MiniMetric({ label, value, icon: Icon, tone }: { label: string; value: string; icon: any; tone: string }) {
  return (
    <div className={`rounded-2xl border p-4 ${tone}`}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide opacity-70">{label}</p>
          <p className="mt-1 text-xl font-black">{value}</p>
        </div>
        <Icon className="h-5 w-5 opacity-70" />
      </div>
    </div>
  );
}

export function AttendanceManagementPage() {
  const user = authService.getCurrentUser();
  const [filters, setFilters] = useState(INITIAL);
  const [applied, setApplied] = useState(INITIAL);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState<any>(null);
  const [logsData, setLogsData] = useState<any>({ count: 0, page: 1, page_size: 12, results: [] });
  const [attention, setAttention] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<any>(null);

  const paramsOf = (f: Filters, page = 1) => {
    const p: Record<string, string> = { page: String(page), page_size: '12' };
    if (f.q.trim()) p.q = f.q.trim();
    if (f.status !== 'ALL') p.status = f.status;
    if (f.reason !== 'ALL') p.reason = f.reason;
    if (f.date_from) p.date_from = f.date_from;
    if (f.date_to) p.date_to = f.date_to;
    return p;
  };

  const load = async (f: Filters, page = 1) => {
    try {
      setLoading(true);
      setError('');
      const params = paramsOf(f, page);
      const [s, l, a] = await Promise.all([
        fetchManagerAttendanceSummary(params),
        fetchManagerAttendanceLogs(params) as Promise<any>,
        fetchManagerAttendanceAttentionMembers(params) as Promise<any[]>,
      ]);
      const nextLogs = l || { count: 0, page, page_size: 12, results: [] };
      setSummary(s);
      setLogsData(nextLogs);
      setAttention(a || []);
      setSelectedId((current) => (nextLogs.results?.some((x: any) => x.id === current) ? current : nextLogs.results?.[0]?.id ?? null));
    } catch {
      setError('Không thể tải dữ liệu check-in. Vui lòng kiểm tra backend và thử lại.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(applied, 1); }, []);

  useEffect(() => {
    if (!selectedId) { setDetail(null); return; }
    setDetailLoading(true);
    fetchManagerAttendanceLogDetail(selectedId)
      .then(setDetail)
      .catch(() => setDetail(null))
      .finally(() => setDetailLoading(false));
  }, [selectedId]);

  const rejectionData = useMemo(() => {
    const source = summary?.rejections_by_reason?.length ? summary.rejections_by_reason : [];
    return source.slice(0, 6);
  }, [summary]);
  const hourlyData = summary?.hourly_distribution?.length ? summary.hourly_distribution : [];
  const rejectionMax = Math.max(1, ...rejectionData.map((x: any) => Number(x.count || 0)));
  const hourlyMax = Math.max(1, ...hourlyData.map((x: any) => Number(x.count || 0)));
  const pages = pageCount(Number(logsData.count || 0), Number(logsData.page_size || 12));

  const applyFilters = () => { setApplied(filters); load(filters, 1); };
  const resetFilters = () => { setFilters(INITIAL); setApplied(INITIAL); load(INITIAL, 1); };
  const changePage = (page: number) => load(applied, page);

  return (
    <DashboardShell topNav={<ManagerTopNav active="checkin" user={user} />}>
      <div className="mx-auto max-w-[1450px] space-y-5 px-2 pb-8">
        <PageHeader
          title="Quản lý check-in"
          description="Theo dõi lượt vào phòng, kiểm tra gói hội viên, công nợ, bảo lưu, QR và các lượt bị từ chối."
          icon={<QrCode className="h-7 w-7" />}
        />
        {error && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-700">{error}</div>}

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Check-in hôm nay" value={loading ? '...' : String(summary?.checkins_today ?? 0)} helper={`Từ chối: ${summary?.rejected_today ?? 0}`} icon={QrCode} tone="blue" />
          <StatCard label="Check-in tháng" value={loading ? '...' : String(summary?.checkins_month ?? 0)} helper="Tổng lượt vào phòng trong tháng" icon={CalendarDays} tone="cyan" />
          <StatCard label="Tỷ lệ hợp lệ" value={loading ? '...' : fmtPercent(summary?.success_rate_today)} helper="Hợp lệ trên tổng lượt hôm nay" icon={ShieldCheck} tone="green" />
          <StatCard label="Cần chú ý" value={loading ? '...' : String(summary?.attention_members_count ?? 0)} helper="Hội viên có lượt bị từ chối" icon={AlertTriangle} tone="amber" />
        </section>

        <section className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-950">Bộ lọc check-in</h2>
                <p className="text-sm font-semibold text-slate-500">Tìm theo hội viên, kết quả, lý do từ chối hoặc thời gian.</p>
              </div>
              <button className="text-xs font-bold text-blue-600" onClick={resetFilters}>Đặt lại tất cả</button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-[1.4fr_0.75fr_0.8fr_0.8fr_0.8fr]">
              <label className="sm:col-span-2 lg:col-span-2 2xl:col-span-1">
                <span className="mb-1.5 block text-xs font-bold text-slate-500">Tìm kiếm</span>
                <span className="relative block">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input className="h-11 w-full rounded-2xl border border-slate-200 bg-white pl-9 pr-3 text-sm font-semibold outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100" placeholder="Tên, mã hội viên, SĐT, QR..." value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
                </span>
              </label>
              <label>
                <span className="mb-1.5 block text-xs font-bold text-slate-500">Kết quả</span>
                <select className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
                  <option value="ALL">Tất cả</option>
                  <option value="VALID">Hợp lệ</option>
                  <option value="REJECTED">Từ chối</option>
                </select>
              </label>
              <label>
                <span className="mb-1.5 block text-xs font-bold text-slate-500">Lý do</span>
                <select className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100" value={filters.reason} onChange={(e) => setFilters({ ...filters, reason: e.target.value })}>
                  {reasonOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label>
                <span className="mb-1.5 block text-xs font-bold text-slate-500">Từ ngày</span>
                <input type="date" className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100" value={filters.date_from} onChange={(e) => setFilters({ ...filters, date_from: e.target.value })} />
              </label>
              <label>
                <span className="mb-1.5 block text-xs font-bold text-slate-500">Đến ngày</span>
                <input type="date" className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100" value={filters.date_to} onChange={(e) => setFilters({ ...filters, date_to: e.target.value })} />
              </label>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={applyFilters} className="rounded-full px-6"><Search className="h-4 w-4" /> Lọc dữ liệu</Button>
              <Button variant="secondary" onClick={resetFilters} className="rounded-full">Đặt lại</Button>
            </div>
          </div>

          <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
            <h2 className="text-base font-black text-slate-950">Tín hiệu vận hành</h2>
            <p className="text-xs font-semibold text-slate-500">Lấy từ lịch sử check-in thật.</p>
            <div className="mt-3 grid gap-2">
              <MiniMetric label="Giờ cao điểm" value={safeText(summary?.peak_hour_label)} icon={Clock3} tone="border-orange-100 bg-orange-50 text-orange-700" />
              <MiniMetric label="Check-in trùng" value={String(summary?.duplicate_checkins_today ?? 0)} icon={FileWarning} tone="border-violet-100 bg-violet-50 text-violet-700" />
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.45fr)_420px]">
          <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-black text-slate-950"><History className="h-5 w-5 text-slate-500" /> Lịch sử check-in</h2>
                <p className="text-sm font-semibold text-slate-500">Hiển thị {logsData.results?.length || 0}/{logsData.count || 0} lượt theo bộ lọc.</p>
              </div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-700">Dữ liệu thật</span>
            </div>
            <div className="max-h-[610px] overflow-auto rounded-2xl border border-slate-100">
              <table className="min-w-[940px] w-full text-left text-sm">
                <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-black uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Thời gian</th>
                    <th className="px-4 py-3">Hội viên</th>
                    <th className="px-4 py-3">Gói hiện tại</th>
                    <th className="px-4 py-3">Nguồn</th>
                    <th className="px-4 py-3">Kết quả</th>
                    <th className="px-4 py-3">Lý do</th>
                    <th className="px-4 py-3">Lễ tân / ca</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? <tr><td colSpan={7} className="px-4 py-10 text-center text-sm font-semibold text-slate-500">Đang tải dữ liệu check-in...</td></tr> : null}
                  {!loading && (logsData.results || []).length === 0 ? <tr><td colSpan={7} className="px-4 py-10 text-center text-sm font-semibold text-slate-500">Chưa có lượt check-in phù hợp.</td></tr> : null}
                  {(logsData.results || []).map((row: any) => {
                    const selected = row.id === selectedId;
                    return (
                      <tr key={row.id} onClick={() => setSelectedId(row.id)} className={`cursor-pointer transition hover:bg-blue-50/60 ${selected ? 'bg-blue-50' : 'bg-white'}`}>
                        <td className="px-4 py-3 font-semibold text-slate-700"><div className="flex items-center gap-1.5"><Calendar className="h-4 w-4 text-slate-400" />{fmtDateTime(row.checked_at)}</div></td>
                        <td className="px-4 py-3"><p className="font-black text-slate-950">{memberDisplay(row.member_name)}</p><p className="text-xs font-semibold text-slate-500 flex items-center gap-1"><Phone className="h-3 w-3" />{safeText(row.member_code)} · {safeText(row.phone)}</p></td>
                        <td className="px-4 py-3"><p className="font-bold text-slate-800">{safeText(row.current_package_name)}</p>{row.package_end_date ? <p className="text-xs text-slate-500">Hạn: {fmtDate(row.package_end_date)}</p> : null}</td>
                        <td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-black text-slate-600">{safeText(row.source)}</span></td>
                        <td className="px-4 py-3"><span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-black ${statusBadge(row.status)}`}>{safeText(row.status_label)}</span></td>
                        <td className="px-4 py-3"><span className={`inline-flex max-w-[190px] rounded-full border px-2.5 py-1 text-xs font-black ${row.status === 'REJECTED' ? reasonTone(row.reason_label || '') : 'border-slate-100 bg-slate-50 text-slate-500'}`}>{safeText(row.reason_label)}</span></td>
                        <td className="px-4 py-3"><p className="font-bold text-slate-700">{safeText(row.receptionist_name)}</p><p className="text-xs text-slate-500">{safeText(row.shift_label)}</p></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex items-center justify-between gap-3 text-sm font-bold text-slate-600">
              <span>Trang {logsData.page || 1}/{pages}</span>
              <div className="flex gap-2">
                <Button variant="secondary" disabled={(logsData.page || 1) <= 1 || loading} onClick={() => changePage((logsData.page || 1) - 1)} className="rounded-full"><ChevronLeft className="h-4 w-4" /> Trước</Button>
                <Button variant="secondary" disabled={(logsData.page || 1) >= pages || loading} onClick={() => changePage((logsData.page || 1) + 1)} className="rounded-full">Sau <ChevronRight className="h-4 w-4" /></Button>
              </div>
            </div>
          </div>

          <aside className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm xl:sticky xl:top-24 xl:self-start">
            <h2 className="text-lg font-black text-slate-950">Chi tiết lượt check-in</h2>
            <p className="text-sm font-semibold text-slate-500">Kiểm tra điều kiện vào phòng và hướng xử lý.</p>
            {detailLoading ? <p className="mt-6 text-sm font-semibold text-slate-500">Đang tải chi tiết...</p> : !detail ? <p className="mt-6 text-sm font-semibold text-slate-500">Chọn một lượt check-in ở danh sách bên trái.</p> : (
              <div className="mt-5 space-y-4">
                <div className={`rounded-2xl border p-4 ${detail.status === 'VALID' ? 'border-emerald-100 bg-emerald-50 text-emerald-800' : 'border-rose-100 bg-rose-50 text-rose-800'}`}>
                  <div className="flex items-start gap-3">
                    {detail.status === 'VALID' ? <CheckCircle2 className="h-6 w-6" /> : <XCircle className="h-6 w-6" />}
                    <div>
                      <p className="text-base font-black">{detail.status === 'VALID' ? 'Check-in hợp lệ' : 'Check-in bị từ chối'}</p>
                      {detail.reason_label && detail.reason_label !== '—' ? <p className="mt-1 text-sm font-bold">Lý do: {detail.reason_label}</p> : null}
                    </div>
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                  <p className="text-xs font-black uppercase tracking-wide text-slate-500">Tóm tắt xử lý</p>
                  <p className="mt-1 text-sm font-semibold text-slate-700">{handlingSummary(detail)}</p>
                </div>
                <div className="rounded-2xl border border-slate-100 p-4">
                  <p className="text-xs font-black uppercase tracking-wide text-slate-500">Hội viên</p>
                  <h3 className="mt-1 text-xl font-black text-slate-950">{memberDisplay(detail.member?.full_name)}</h3>
                  <p className="text-sm font-semibold text-slate-500">{safeText(detail.member?.member_code)} · {safeText(detail.member?.phone)}</p>
                  {detail.member?.member_code ? <Link className="mt-2 inline-flex text-sm font-black text-blue-600" to={`/manager/members?member=${detail.member.member_code}`}>Xem hồ sơ 360</Link> : null}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <MiniMetric label="Gói hiện tại" value={safeText(detail.current_package?.name)} icon={PackageCheck} tone="border-blue-100 bg-blue-50 text-blue-700" />
                  <MiniMetric label="Công nợ" value={fmtMoney(detail.debt?.amount)} icon={WalletCards} tone={detail.debt?.has_debt ? 'border-rose-100 bg-rose-50 text-rose-700' : 'border-emerald-100 bg-emerald-50 text-emerald-700'} />
                </div>
                <div className="rounded-2xl border border-slate-100 p-4">
                  <p className="text-xs font-black uppercase tracking-wide text-slate-500">Quyền vào phòng</p>
                  <div className="mt-2 flex items-center justify-between text-sm font-bold text-slate-700">
                    <span>{safeText(detail.gym_access?.remaining_qty)}/{safeText(detail.gym_access?.total_qty)} lượt</span>
                    <span>{safeText(detail.gym_access?.status_label)}</span>
                  </div>
                  {Number(detail.gym_access?.total_qty || 0) > 0 ? <div className="mt-3 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-blue-600" style={{ width: `${Math.max(8, Math.min(100, Math.round((Number(detail.gym_access?.remaining_qty || 0) / Number(detail.gym_access?.total_qty || 1)) * 100)))}%` }} /></div> : null}
                </div>
                <div className="rounded-2xl border border-slate-100 p-4">
                  <p className="text-xs font-black uppercase tracking-wide text-slate-500">Kiểm tra điều kiện</p>
                  <div className="mt-3 space-y-2">
                    {(detail.validation || []).map((v: any) => (
                      <div key={v.label} className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold ${v.passed ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                        {v.passed ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                        <span>{safeText(v.label)}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-100 p-4">
                  <p className="text-xs font-black uppercase tracking-wide text-slate-500">Thông tin check-in</p>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                    <p className="text-slate-500">Thời gian</p><p className="font-bold text-slate-800">{fmtDateTime(detail.checked_at)}</p>
                    <p className="text-slate-500">Nguồn</p><p className="font-bold text-slate-800">{safeText(detail.source)}</p>
                    <p className="text-slate-500">Lễ tân</p><p className="font-bold text-slate-800">{safeText(detail.receptionist_name)}</p>
                    <p className="text-slate-500">Ca</p><p className="font-bold text-slate-800">{safeText(detail.shift_label)}</p>
                  </div>
                </div>
              </div>
            )}
          </aside>
        </section>

        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-black text-slate-950">Lượt bị từ chối theo lý do</h2>
            <div className="mt-4 max-h-[240px] space-y-3 overflow-auto pr-2">
              {rejectionData.length === 0 ? <p className="text-sm font-semibold text-slate-500">Chưa có lượt bị từ chối.</p> : rejectionData.map((r: any) => (
                <div key={`${r.reason}-${r.reason_label}`}>
                  <div className="mb-1 flex justify-between text-xs font-bold text-slate-600"><span>{safeText(r.reason_label)}</span><span>{r.count}</span></div>
                  <div className="h-2 rounded-full bg-slate-100"><div className="h-2 min-w-[8px] rounded-full bg-gradient-to-r from-rose-400 to-pink-500" style={{ width: `${Math.round((Number(r.count || 0) / rejectionMax) * 100)}%` }} /></div>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-black text-slate-950">Check-in theo khung giờ</h2>
            <div className="mt-4 max-h-[240px] space-y-3 overflow-auto pr-2">
              {hourlyData.length === 0 ? <p className="text-sm font-semibold text-slate-500">Chưa có dữ liệu theo khung giờ.</p> : hourlyData.map((h: any) => (
                <div key={h.hour_range}>
                  <div className="mb-1 flex justify-between text-xs font-bold text-slate-600"><span>{safeText(h.hour_range)}</span><span>{h.count}</span></div>
                  <div className="h-2 rounded-full bg-slate-100"><div className="h-2 min-w-[8px] rounded-full bg-gradient-to-r from-cyan-400 to-blue-500" style={{ width: `${Math.round((Number(h.count || 0) / hourlyMax) * 100)}%` }} /></div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-950">Hội viên cần chú ý từ check-in</h2>
              <p className="text-sm font-semibold text-slate-500">Dựa trên các lượt bị từ chối gần đây, ưu tiên xử lý tại quầy hoặc chuyển sang chăm sóc.</p>
            </div>
            <DoorOpen className="h-6 w-6 text-slate-400" />
          </div>
          {attention.length === 0 ? <p className="text-sm font-semibold text-slate-500">Chưa có hội viên cần chú ý.</p> : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {attention.slice(0, 6).map((m: any) => {
                const n = memberDisplay(m.member_name);
                const initials = n.split(' ').filter(Boolean).slice(-2).map((x: string) => x[0]).join('').toUpperCase() || 'HV';
                const reason = safeText(m.reason_label, 'Không hợp lệ');
                return (
                  <div key={`${m.member_code}-${m.last_rejected_at}`} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-950 text-sm font-black text-white">{initials}</div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-black text-slate-950">{n}</p>
                        <p className="text-xs font-semibold text-slate-500">{safeText(m.member_code)} · {safeText(m.phone)}</p>
                        <span className={`mt-2 inline-flex rounded-full border px-2.5 py-1 text-xs font-black ${reasonTone(reason)}`}>{reason}</span>
                        <p className="mt-2 text-xs font-semibold text-slate-600">Số lần bị từ chối: {safeText(m.rejected_count)}</p>
                        <p className="text-xs font-semibold text-slate-500">Lần gần nhất: {fmtDateTime(m.last_rejected_at)}</p>
                        {m.member_code ? <Link className="mt-2 inline-flex text-xs font-black text-blue-600" to={`/manager/members?member=${m.member_code}`}>Xem hồ sơ</Link> : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}
