import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Download,
  FileText,
  Filter,
  History,
  Info,
  RefreshCw,
  Search,
  ShieldAlert,
  UserRoundCog,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { managerAnalyticsApi, type AuditLogRow, type ManagerAuditLogResponse } from '../../api/adapters/managerAnalyticsApi';
import { SectionCard, StatCard, StatusBadge } from '../../shared/components/business';
import { DashboardShell, ManagerTopNav, PageHeader } from '../../shared/components/layout';
import { Input, Select } from '../../shared/components/ui';
import { authService } from '../../services/authService';

const severityTone = (severity?: string): 'blue' | 'green' | 'red' | 'amber' | 'purple' | 'orange' | 'slate' => {
  if (severity === 'CRITICAL' || severity === 'HIGH') return 'red';
  if (severity === 'WARNING') return 'amber';
  return 'blue';
};

const roleTone = (role?: string): 'blue' | 'green' | 'red' | 'amber' | 'purple' | 'orange' | 'slate' => {
  if (role === 'MANAGER') return 'purple';
  if (role === 'RECEPTIONIST') return 'green';
  if (role === 'PT') return 'orange';
  return 'slate';
};

const moduleLabel = (value?: string | null) => {
  const key = String(value || '').toLowerCase();
  if (key.includes('payment') || key.includes('thanh') || key.includes('tài')) return 'Tài chính';
  if (key.includes('care') || key.includes('chăm')) return 'Chăm sóc';
  if (key.includes('attendance') || key.includes('điểm') || key.includes('check')) return 'Check-in';
  if (key.includes('shift') || key.includes('ca')) return 'Đối soát ca';
  if (key.includes('schedule') || key.includes('lịch')) return 'Lịch tập';
  if (key.includes('member') || key.includes('hội')) return 'Hội viên';
  if (key.includes('staff') || key.includes('nhân') || key.includes('tài khoản')) return 'Nhân sự';
  if (key.includes('entitlement') || key.includes('quyền')) return 'Quyền lợi';
  return value || 'Hệ thống';
};

const severityLabel = (value?: string | null) => ({ INFO: 'Thông tin', WARNING: 'Cần chú ý', HIGH: 'Quan trọng', CRITICAL: 'Khẩn cấp' }[String(value || '')] || value || 'Thông tin');
const roleLabel = (value?: string | null) => ({ MANAGER: 'Quản lý', RECEPTIONIST: 'Lễ tân', PT: 'PT', MEMBER: 'Hội viên', SYSTEM: 'Hệ thống' }[String(value || '')] || value || 'Hệ thống');

function SummaryList({ title, items, emptyText }: { title: string; items?: Array<{ label: string; value: string }>; emptyText: string }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm shadow-slate-100">
      <p className="mb-3 text-xs font-black uppercase tracking-wider text-slate-500">{title}</p>
      {items && items.length > 0 ? (
        <div className="space-y-2">
          {items.map((item, index) => (
            <div key={`${item.label}-${index}`} className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-sm">
              <span className="font-bold text-slate-500">{item.label}</span>
              <span className="max-w-[60%] text-right font-extrabold text-slate-800">{item.value}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-xl bg-slate-50 p-3 text-sm font-semibold text-slate-500">{emptyText}</p>
      )}
    </div>
  );
}

function ChangeList({ row }: { row: AuditLogRow }) {
  const changes = row.change_summary || [];
  if (!changes.length) {
    return (
      <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
        <p className="flex items-center gap-2 text-sm font-extrabold text-emerald-700"><CheckCircle2 className="h-4 w-4" /> Không có dữ liệu trước/sau cần so sánh.</p>
        <p className="mt-1 text-xs font-semibold text-emerald-700/80">Bản ghi này dùng để xác nhận thao tác đã diễn ra, ví dụ tạo mới, ghi nhận thanh toán hoặc check-in.</p>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm shadow-slate-100">
      <p className="mb-3 text-xs font-black uppercase tracking-wider text-slate-500">Thay đổi chính</p>
      <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
        {changes.map((item, index) => (
          <div key={`${item.label}-${index}`} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
            <p className="text-sm font-extrabold text-slate-800">{item.label}</p>
            <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
              <div className="rounded-lg bg-white p-2"><span className="font-bold text-slate-400">Trước</span><p className="mt-1 font-bold text-slate-700">{item.before}</p></div>
              <div className="rounded-lg bg-blue-50 p-2"><span className="font-bold text-blue-500">Sau</span><p className="mt-1 font-bold text-blue-800">{item.after}</p></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function DetailPanel({ row }: { row: AuditLogRow | null }) {
  if (!row) {
    return (
      <SectionCard title="Chi tiết thao tác" icon={<FileText className="h-5 w-5" />} actionLabel="" className="xl:sticky xl:top-24">
        <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
          <History className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-bold text-slate-500">Chọn một dòng nhật ký để xem ai đã làm gì, ở khu vực nào và dữ liệu nào đã thay đổi.</p>
        </div>
      </SectionCard>
    );
  }

  return (
    <SectionCard title="Chi tiết thao tác" icon={<FileText className="h-5 w-5" />} actionLabel="" className="xl:sticky xl:top-24">
      <div className="max-h-[calc(100vh-10rem)] space-y-4 overflow-y-auto pr-1">
        <div className="overflow-hidden rounded-3xl border border-slate-100 bg-slate-950 text-white shadow-lg shadow-slate-200">
          <div className="bg-[radial-gradient(circle_at_top_right,rgba(34,211,238,0.24),transparent_35%),linear-gradient(135deg,#020617,#0f172a)] p-5">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <StatusBadge tone={severityTone(row.severity)}>{severityLabel(row.severity)}</StatusBadge>
              <StatusBadge tone={roleTone(row.actor_role)}>{roleLabel(row.actor_role)}</StatusBadge>
              <StatusBadge tone="blue">{moduleLabel(row.module)}</StatusBadge>
            </div>
            <p className="text-lg font-black">{row.action_label}</p>
            <p className="mt-1 text-sm font-semibold text-slate-300">{row.client_summary || `${row.actor_name} thao tác trên ${row.object_name}`}</p>
          </div>
        </div>

        <div className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-black uppercase text-slate-400">Thời gian</p><p className="mt-1 font-extrabold text-slate-900">{row.time_label}</p></div>
          <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-black uppercase text-slate-400">Người thực hiện</p><p className="mt-1 font-extrabold text-slate-900">{row.actor_name}</p></div>
          <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-black uppercase text-slate-400">Dữ liệu liên quan</p><p className="mt-1 font-extrabold text-slate-900">{row.object_type_label || row.object_type}</p><p className="text-xs font-semibold text-slate-500">{row.object_name}</p></div>
          <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-black uppercase text-slate-400">Kết quả</p><p className="mt-1 font-extrabold text-slate-900">{row.result_label || 'Thành công'}</p><p className="text-xs font-semibold text-slate-500">Mã: {row.id}</p></div>
        </div>

        {row.note ? <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4 text-sm font-semibold text-amber-800"><Info className="mr-2 inline h-4 w-4" />{row.note}</div> : null}

        <ChangeList row={row} />
        <SummaryList title="Thông tin nghiệp vụ" items={row.metadata_summary} emptyText="Không có ghi chú nghiệp vụ bổ sung." />
        <SummaryList title="Dữ liệu trước" items={row.before_summary} emptyText="Không có dữ liệu trước thao tác." />
        <SummaryList title="Dữ liệu sau" items={row.after_summary} emptyText="Không có dữ liệu sau thao tác." />
      </div>
    </SectionCard>
  );
}

function exportAuditCsv(rows: AuditLogRow[]) {
  const header = ['Thời gian', 'Người thực hiện', 'Vai trò', 'Khu vực', 'Thao tác', 'Đối tượng', 'Mức độ', 'Kết quả'];
  const body = rows.map((row) => [row.time_label, row.actor_name, roleLabel(row.actor_role), moduleLabel(row.module), row.action_label, row.object_name, severityLabel(row.severity), row.result_label || 'Thành công']);
  const csv = [header, ...body].map((line) => line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\n');
  const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `nhat-ky-fitcore-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function AuditLogsPage() {
  const user = authService.getCurrentUser();
  const [data, setData] = useState<ManagerAuditLogResponse | null>(null);
  const [selected, setSelected] = useState<AuditLogRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [severity, setSeverity] = useState('');
  const [action, setAction] = useState('');
  const [module, setModule] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 25;

  const load = (nextPage = page) => {
    setLoading(true);
    managerAnalyticsApi.auditLogs({ q, severity, action, module, date_from: dateFrom, date_to: dateTo, page: nextPage, page_size: pageSize })
      .then((res) => {
        setData(res);
        setSelected((current) => res.results.find((row) => row.id === current?.id) || res.results[0] || null);
        setError('');
        setPage(res.page || nextPage);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Không tải được nhật ký hệ thống.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(1); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const moduleStats = useMemo(() => data?.module_stats || [], [data]);
  const totalPages = Math.max(1, Math.ceil((data?.count || 0) / pageSize));

  if (!user) return null;

  return (
    <DashboardShell topNav={<ManagerTopNav active="audit" user={user} />}>
      <PageHeader
        title="Nhật ký hệ thống"
        description="Theo dõi lịch sử thao tác quan trọng để quản lý truy vết bán gói, tài chính, check-in, lịch tập, chăm sóc và đối soát ca."
        icon={<History className="h-7 w-7" />}
        actions={(
          <div className="flex flex-wrap gap-2">
            <button onClick={() => load(1)} className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-sm font-bold text-white shadow-sm"><RefreshCw className="h-4 w-4" /> Tải lại</button>
            <button onClick={() => exportAuditCsv(data?.results || [])} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm"><Download className="h-4 w-4" /> Xuất CSV</button>
          </div>
        )}
      />

      {data ? (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Tổng nhật ký" value={String(data.summary.total)} helper="Toàn bộ thao tác đã lưu" icon={History} tone="blue" />
          <StatCard label="Hôm nay" value={String(data.summary.today)} helper="Phát sinh trong ngày" icon={CalendarClock} tone="green" />
          <StatCard label="Đang hiển thị" value={String(data.summary.filtered)} helper="Theo bộ lọc hiện tại" icon={Filter} tone="purple" />
          <StatCard label="Cần chú ý" value={String(data.summary.high_or_critical)} helper="Quan trọng / khẩn cấp" icon={ShieldAlert} tone="red" />
        </section>
      ) : null}

      <SectionCard title="Bộ lọc nhật ký" icon={<Search className="h-5 w-5" />} actionLabel="">
        <div className="grid gap-3 lg:grid-cols-[1.2fr_170px_200px_200px_155px_155px_auto] lg:items-end">
          <label className="block"><span className="mb-1.5 block text-sm font-bold text-slate-700">Tìm kiếm</span><div className="relative"><div className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 pointer-events-none"><Search className="h-4 w-4" /></div><input className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tên nhân sự, mã hóa đơn, mã hội viên..." /></div></label>
          <Select label="Mức độ" value={severity} onChange={(e) => setSeverity(e.target.value)}>
            <option value="">Tất cả</option>
            <option value="INFO">Thông tin</option>
            <option value="WARNING">Cần chú ý</option>
            <option value="HIGH">Quan trọng</option>
            <option value="CRITICAL">Khẩn cấp</option>
          </Select>
          <Select label="Khu vực" value={module} onChange={(e) => setModule(e.target.value)}>
            <option value="">Tất cả</option>
            {(data?.filters.modules || moduleStats.map((item) => ({ value: item.module, label: item.module }))).map((item) => <option key={item.value} value={item.value}>{moduleLabel(item.label)}</option>)}
          </Select>
          <Select label="Thao tác" value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="">Tất cả</option>
            {(data?.filters.actions || []).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </Select>
          <label className="block"><span className="mb-1.5 block text-sm font-bold text-slate-700">Từ ngày</span><input type="date" className="w-full rounded-xl border border-slate-200 py-2.5 px-3 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} /></label>
          <label className="block"><span className="mb-1.5 block text-sm font-bold text-slate-700">Đến ngày</span><input type="date" className="w-full rounded-xl border border-slate-200 py-2.5 px-3 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none" value={dateTo} onChange={(e) => setDateTo(e.target.value)} /></label>
          <button onClick={() => { setPage(1); load(1); }} className="rounded-full bg-blue-600 px-5 py-2.5 text-sm font-black text-white shadow-lg shadow-blue-600/20">Áp dụng</button>
        </div>
      </SectionCard>

      {error ? <p className="rounded-2xl border border-rose-100 bg-rose-50 p-5 text-sm font-bold text-rose-700">{error}</p> : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_430px]">
        <SectionCard title="Danh sách nhật ký" icon={<ClipboardList className="h-5 w-5" />} actionLabel="" className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-slate-500">
            <span>{loading ? 'Đang tải...' : `Hiển thị ${data?.results.length || 0}/${data?.count || 0} bản ghi`}</span>
            <span>Trang {page}/{totalPages}</span>
          </div>
          <div className="max-h-[760px] overflow-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full min-w-[980px] border-collapse text-left text-sm">
              <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-extrabold uppercase tracking-wide text-slate-500 shadow-sm">
                <tr>
                  <th className="px-4 py-3">Thời gian</th>
                  <th className="px-4 py-3">Người thực hiện</th>
                  <th className="px-4 py-3">Khu vực</th>
                  <th className="px-4 py-3">Thao tác</th>
                  <th className="px-4 py-3">Liên quan</th>
                  <th className="px-4 py-3">Mức độ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white text-slate-700">
                {(data?.results || []).map((row) => (
                  <tr key={row.id} onClick={() => setSelected(row)} className={`cursor-pointer transition-colors hover:bg-blue-50/60 ${selected?.id === row.id ? 'bg-blue-50' : ''}`}>
                    <td className="px-4 py-3 font-mono text-xs font-bold text-slate-500">{row.time_label}</td>
                    <td className="px-4 py-3"><p className="font-extrabold text-slate-900">{row.actor_name}</p><StatusBadge tone={roleTone(row.actor_role)}>{roleLabel(row.actor_role)}</StatusBadge></td>
                    <td className="px-4 py-3"><StatusBadge tone="blue">{moduleLabel(row.module)}</StatusBadge></td>
                    <td className="px-4 py-3 font-bold text-slate-700">{row.action_label}</td>
                    <td className="px-4 py-3"><p className="font-bold text-slate-800">{row.object_name}</p><p className="text-xs font-semibold text-slate-400">{row.object_type_label || row.object_type}</p></td>
                    <td className="px-4 py-3"><StatusBadge tone={severityTone(row.severity)}>{severityLabel(row.severity)}</StatusBadge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <button disabled={page <= 1 || loading} onClick={() => load(page - 1)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-40">Trước</button>
            <p className="text-sm font-bold text-slate-500">Mỗi trang {pageSize} bản ghi</p>
            <button disabled={page >= totalPages || loading} onClick={() => load(page + 1)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-40">Sau</button>
          </div>
        </SectionCard>

        <DetailPanel row={selected} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <SectionCard title="Thống kê theo khu vực" icon={<UserRoundCog className="h-5 w-5" />} actionLabel="">
          <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
            {moduleStats.map((item) => (
              <div key={item.module} className="rounded-2xl bg-slate-50 p-3">
                <div className="mb-2 flex items-center justify-between text-sm font-extrabold"><span>{moduleLabel(item.module)}</span><span>{item.count}</span></div>
                <div className="h-2 rounded-full bg-slate-200"><div className="h-full rounded-full bg-blue-500" style={{ width: `${Math.min(100, (item.count / Math.max(1, data?.summary.filtered || 1)) * 100)}%` }} /></div>
              </div>
            ))}
          </div>
        </SectionCard>
        <SectionCard title="Nguyên tắc sử dụng nhật ký" icon={<AlertTriangle className="h-5 w-5" />} actionLabel="">
          <div className="space-y-3 text-sm font-semibold text-slate-600">
            <p className="rounded-2xl bg-slate-50 p-4">Nhật ký dùng để truy vết thao tác quan trọng: bán gói, thu tiền, chỉnh quyền lợi, check-in, chăm sóc hội viên, lịch tập và đối soát ca.</p>
            <p className="rounded-2xl bg-amber-50 p-4 text-amber-800">Không chỉnh trực tiếp dữ liệu từ màn này. Khi cần xử lý sai lệch, hãy mở đúng module nghiệp vụ liên quan để thao tác, hệ thống sẽ tự ghi nhật ký mới.</p>
          </div>
        </SectionCard>
      </div>
    </DashboardShell>
  );
}
