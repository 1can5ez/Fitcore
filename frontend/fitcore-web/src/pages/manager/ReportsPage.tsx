import {
  BarChart3,
  CalendarClock,
  Download,
  HeartHandshake,
  QrCode,
  TrendingUp,
  Users,
  WalletCards,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { managerAnalyticsApi, type ManagerReportSummary } from '../../api/adapters/managerAnalyticsApi';
import { DataTable, SectionCard, StatCard, StatusBadge } from '../../shared/components/business';
import { DashboardShell, ManagerTopNav, PageHeader } from '../../shared/components/layout';
import { authService } from '../../services/authService';

const money = (value?: number) => `${Number(value || 0).toLocaleString('vi-VN')} đ`;
const numberText = (value?: number) => Number(value || 0).toLocaleString('vi-VN');
const percent = (value?: number) => `${Number(value || 0).toLocaleString('vi-VN')}%`;
const maxOf = (items: number[]) => Math.max(1, ...items);

const periodOptions = [
  { value: 'TODAY', label: 'Hôm nay' },
  { value: 'LAST_7_DAYS', label: '7 ngày gần nhất' },
  { value: 'THIS_MONTH', label: 'Tháng này' },
  { value: 'LAST_30_DAYS', label: '30 ngày gần nhất' },
  { value: 'THIS_YEAR', label: 'Năm nay' },
];

const downloadCsv = (data: ManagerReportSummary) => {
  const rows = [
    ['Báo cáo vận hành FitCore'],
    [`Kỳ báo cáo: ${data.date_from} đến ${data.date_to}`],
    [],
    ['Chỉ số', 'Giá trị'],
    ['Doanh thu', data.kpis.revenue_total],
    ['Hóa đơn đã thanh toán', data.kpis.paid_invoice_count],
    ['Hội viên đang hoạt động', data.kpis.active_members],
    ['Check-in hợp lệ', data.kpis.valid_checkins],
    ['Lịch PT', data.kpis.pt_sessions],
    ['Buổi lớp nhóm', data.kpis.class_sessions],
    ['Tỷ lệ chăm sóc thành công', `${data.kpis.care_success_rate}%`],
    [],
    ['Doanh thu theo ngày'],
    ['Ngày', 'Doanh thu'],
    ...data.revenue_series.map((row) => [row.date, row.value]),
  ];
  const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(',')).join('\n');
  const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `bao-cao-fitcore-${data.date_from}-${data.date_to}.csv`;
  link.click();
  URL.revokeObjectURL(url);
};

export function ReportsPage() {
  const user = authService.getCurrentUser();
  const [period, setPeriod] = useState('THIS_MONTH');
  const [data, setData] = useState<ManagerReportSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    setLoading(true);
    managerAnalyticsApi.reports({ period })
      .then((res) => { if (alive) { setData(res); setError(''); } })
      .catch((err) => { if (alive) setError(err instanceof Error ? err.message : 'Không tải được báo cáo.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [period]);

  const maxRevenue = useMemo(() => maxOf((data?.revenue_series || []).map((x) => x.value)), [data]);
  const maxCheckin = useMemo(() => maxOf((data?.checkin_by_hour || []).map((x) => x.count)), [data]);
  const maxAttendance = useMemo(() => maxOf((data?.attendance_series || []).map((x) => x.valid + x.rejected)), [data]);

  if (!user) return null;

  return (
    <DashboardShell topNav={<ManagerTopNav active="reports" user={user} />}>
      <PageHeader
        title="Báo cáo vận hành"
        description="Tổng hợp dữ liệu thật từ tài chính, hội viên, check-in, lịch PT/lớp và chăm sóc hội viên."
        icon={<BarChart3 className="h-7 w-7" />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select value={period} onChange={(e) => setPeriod(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50">
              {periodOptions.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
            <button disabled={!data} onClick={() => data && downloadCsv(data)} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm disabled:opacity-50"><Download className="h-4 w-4" /> Xuất CSV</button>
          </div>
        }
      />

      {loading ? <p className="rounded-2xl bg-white p-5 text-sm font-bold text-slate-500 shadow-sm">Đang tải báo cáo...</p> : null}
      {error ? <p className="rounded-2xl border border-rose-100 bg-rose-50 p-5 text-sm font-bold text-rose-700">{error}</p> : null}

      {data ? (
        <div className="space-y-6">
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
            <StatCard label="Doanh thu" value={money(data.kpis.revenue_total)} helper={`${data.date_from} → ${data.date_to}`} icon={WalletCards} tone="blue" />
            <StatCard label="Hóa đơn đã thanh toán" value={numberText(data.kpis.paid_invoice_count)} helper={`Trung bình: ${money(data.kpis.average_invoice_value)}`} icon={TrendingUp} tone="green" />
            <StatCard label="Hội viên đang hoạt động" value={numberText(data.kpis.active_members)} helper={`Hội viên mới: ${numberText(data.kpis.new_members)}`} icon={Users} tone="purple" />
            <StatCard label="Check-in hợp lệ" value={numberText(data.kpis.valid_checkins)} helper={`Bị từ chối: ${numberText(data.kpis.rejected_checkins)}`} icon={QrCode} tone="cyan" />
            <StatCard label="Lịch PT / lớp" value={`${numberText(data.kpis.pt_sessions)}/${numberText(data.kpis.class_sessions)}`} helper={`Lấp đầy lớp TB: ${percent(data.kpis.class_average_fill_rate)}`} icon={CalendarClock} tone="amber" />
            <StatCard label="Chăm sóc thành công" value={percent(data.kpis.care_success_rate)} helper={`Phiếu đang mở: ${numberText(data.kpis.care_open)}`} icon={HeartHandshake} tone="red" />
          </section>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <SectionCard title="Doanh thu theo ngày" icon={<TrendingUp className="h-5 w-5" />} actionLabel="">
              <div className="max-h-[360px] space-y-2 overflow-y-auto pr-2">
                {data.revenue_series.map((row) => (
                  <div key={row.date} className="grid grid-cols-[74px_1fr_120px] items-center gap-3 text-sm">
                    <span className="font-bold text-slate-500">{row.date.slice(5)}</span>
                    <div className="h-3 rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-500" style={{ width: `${Math.max(row.value ? 3 : 0, row.value / maxRevenue * 100)}%` }} /></div>
                    <span className="text-right font-black text-slate-800">{money(row.value)}</span>
                  </div>
                ))}
              </div>
            </SectionCard>

            <SectionCard title="Check-in theo giờ" icon={<QrCode className="h-5 w-5" />} actionLabel="">
              <div className="flex min-h-[250px] items-end gap-2 overflow-x-auto rounded-2xl bg-slate-50 px-4 pb-5 pt-6">
                {data.checkin_by_hour.map((row) => (
                  <div key={row.hour} className="flex min-w-[38px] flex-col items-center gap-2">
                    <div className="flex h-36 w-6 items-end rounded-full bg-white shadow-inner"><div className="w-full rounded-full bg-emerald-500" style={{ height: `${Math.max(row.count ? 6 : 2, row.count / maxCheckin * 100)}%` }} /></div>
                    <span className="rotate-[-45deg] text-[10px] font-bold text-slate-500">{row.hour}</span>
                  </div>
                ))}
              </div>
            </SectionCard>
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <SectionCard title="Doanh thu theo loại gói" icon={<WalletCards className="h-5 w-5" />} actionLabel="">
              <DataTable headers={['Loại gói / dịch vụ', 'Doanh thu', 'Tỷ trọng']}>
                {data.plan_revenue.length === 0 ? <tr><td colSpan={3} className="px-4 py-8 text-center text-sm font-semibold text-slate-500">Chưa có doanh thu trong kỳ này.</td></tr> : data.plan_revenue.map((row) => (
                  <tr key={row.kind}>
                    <td className="px-4 py-3 font-extrabold text-slate-900">{row.label}</td>
                    <td className="px-4 py-3 font-black text-slate-800">{money(row.value)}</td>
                    <td className="px-4 py-3"><StatusBadge tone="blue">{data.kpis.revenue_total ? percent(row.value / data.kpis.revenue_total * 100) : '0%'}</StatusBadge></td>
                  </tr>
                ))}
              </DataTable>
            </SectionCard>

            <SectionCard title="Hiệu quả chăm sóc" icon={<HeartHandshake className="h-5 w-5" />} actionLabel="">
              <div className="max-h-[300px] overflow-auto rounded-2xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-slate-50 text-xs font-extrabold uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Lý do chăm sóc</th><th className="px-4 py-3 text-right">Số phiếu</th></tr></thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {data.care_reason_breakdown.length === 0 ? <tr><td colSpan={2} className="px-4 py-8 text-center font-semibold text-slate-500">Chưa có phiếu chăm sóc trong kỳ này.</td></tr> : data.care_reason_breakdown.map((row) => (
                      <tr key={`${row.reason}-${row.label}`}><td className="px-4 py-3 font-extrabold text-slate-900">{row.label}</td><td className="px-4 py-3 text-right font-black text-slate-800">{row.count}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[0.9fr_1.1fr]">
            <SectionCard title="Vận hành lịch PT / lớp" icon={<CalendarClock className="h-5 w-5" />} actionLabel="">
              <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
                <div className="rounded-2xl bg-blue-50 p-4"><p className="text-2xl font-black text-blue-700">{data.schedule_status.pt.total}</p><p className="text-xs font-bold text-blue-600">Buổi PT</p></div>
                <div className="rounded-2xl bg-green-50 p-4"><p className="text-2xl font-black text-green-700">{data.schedule_status.pt.completed}</p><p className="text-xs font-bold text-green-600">Đã hoàn tất</p></div>
                <div className="rounded-2xl bg-rose-50 p-4"><p className="text-2xl font-black text-rose-700">{data.schedule_status.pt.no_show}</p><p className="text-xs font-bold text-rose-600">Vắng mặt</p></div>
                <div className="rounded-2xl bg-violet-50 p-4"><p className="text-2xl font-black text-violet-700">{percent(data.schedule_status.classes.average_fill_rate)}</p><p className="text-xs font-bold text-violet-600">Lấp đầy lớp</p></div>
              </div>
            </SectionCard>

            <SectionCard title="Nhân sự thu tiền nổi bật" icon={<Users className="h-5 w-5" />} actionLabel="">
              <DataTable headers={['Nhân sự', 'Số khoản thu', 'Tổng thu']} tableClassName="min-w-[520px]">
                {data.top_staff_revenue.length === 0 ? <tr><td colSpan={3} className="px-4 py-8 text-center text-sm font-semibold text-slate-500">Chưa có khoản thu trong kỳ này.</td></tr> : data.top_staff_revenue.map((row) => (
                  <tr key={row.name}>
                    <td className="px-4 py-3 font-extrabold text-slate-900">{row.name}</td>
                    <td className="px-4 py-3">{row.count}</td>
                    <td className="px-4 py-3 font-black text-slate-800">{money(row.revenue)}</td>
                  </tr>
                ))}
              </DataTable>
            </SectionCard>
          </div>

          <SectionCard title="Check-in theo ngày" icon={<QrCode className="h-5 w-5" />} actionLabel="">
            <div className="max-h-[260px] space-y-2 overflow-y-auto pr-2">
              {data.attendance_series.map((row) => {
                const total = row.valid + row.rejected;
                return <div key={row.date} className="grid grid-cols-[82px_1fr_130px] items-center gap-3 text-sm">
                  <span className="font-bold text-slate-500">{row.date.slice(5)}</span>
                  <div className="h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-cyan-500" style={{ width: `${Math.max(total ? 3 : 0, total / maxAttendance * 100)}%` }} /></div>
                  <span className="text-right font-bold text-slate-700">{row.valid} hợp lệ · {row.rejected} từ chối</span>
                </div>;
              })}
            </div>
          </SectionCard>
        </div>
      ) : null}
    </DashboardShell>
  );
}
