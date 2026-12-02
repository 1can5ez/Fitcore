import { useEffect, useMemo, useState } from 'react';
import { Activity, HeartPulse, LineChart, Plus, Scale, Search } from 'lucide-react';
import { ptPortalApi, type PTMetricItem, type PTStudent } from '../../api/adapters/ptPortalApi';
import { PTTopNav } from '../../components/trainer/PTTopNav';
import { authService } from '../../services/authService';
import { DashboardShell, PageHeader } from '../../shared/components/layout';
import { Alert, EmptyState, StatCard } from '../../shared/components/business';
import { Button, Card, Input, Select, Textarea } from '../../shared/components/ui';

const formatDate = (value?: string | null) => value ? new Date(value).toLocaleDateString('vi-VN') : '--';
const fmt = (value?: number | null, suffix = '') => typeof value === 'number' ? `${value}${suffix}` : '--';
const studentName = (student: PTStudent) => student.fullName || student.name || '--';
const memberCode = (student: PTStudent) => student.memberCode || student.code || '';

type FormState = { memberCode: string; weight: string; height: string; bodyFat: string; waist: string; chest: string; hip: string; note: string };

export function PTBodyMetricsPage() {
  const user = authService.getCurrentUser()!;
  const [metrics, setMetrics] = useState<PTMetricItem[]>([]);
  const [students, setStudents] = useState<PTStudent[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<FormState>({ memberCode: '', weight: '', height: '', bodyFat: '', waist: '', chest: '', hip: '', note: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = () => Promise.all([ptPortalApi.bodyMetrics(), ptPortalApi.students()]).then(([metricsRes, studentsRes]) => {
    setMetrics(metricsRes.items);
    setStudents(studentsRes.items);
    setSelectedId((prev) => (prev && metricsRes.items.some((metric) => metric.id === prev) ? prev : metricsRes.items[0]?.id ?? null));
    if (!form.memberCode && studentsRes.items[0]) setForm((prev) => ({ ...prev, memberCode: memberCode(studentsRes.items[0]) }));
  });

  useEffect(() => {
    let mounted = true;
    loadData()
      .catch((err: Error) => mounted && setError(err.message || 'Không thể tải chỉ số cơ thể.'))
      .finally(() => mounted && setLoading(false));
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return metrics;
    return metrics.filter((metric) => `${metric.memberName} ${metric.memberCode} ${metric.note || ''}`.toLowerCase().includes(keyword));
  }, [metrics, query]);

  const selected = filtered.find((metric) => metric.id === selectedId) || filtered[0] || null;

  const handleCreate = async () => {
    if (!form.memberCode || !form.weight) {
      setError('Vui lòng chọn học viên và nhập cân nặng.');
      return;
    }
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await ptPortalApi.createBodyMetric(form.memberCode, {
        weight: form.weight ? Number(form.weight) : undefined,
        height: form.height ? Number(form.height) : undefined,
        body_fat: form.bodyFat ? Number(form.bodyFat) : undefined,
        waist: form.waist ? Number(form.waist) : undefined,
        chest: form.chest ? Number(form.chest) : undefined,
        hip: form.hip ? Number(form.hip) : undefined,
        note: form.note,
      });
      setMessage('Đã lưu chỉ số cơ thể mới.');
      setForm((prev) => ({ ...prev, weight: '', height: '', bodyFat: '', waist: '', chest: '', hip: '', note: '' }));
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu chỉ số.');
    } finally {
      setSaving(false);
    }
  };

  const latestWeight = metrics[0]?.weight;
  const bmiValues = metrics.map((item) => item.bmi).filter((value): value is number => typeof value === 'number');
  const avgBmi = bmiValues.length ? bmiValues.reduce((sum, value) => sum + value, 0) / bmiValues.length : 0;
  const measuredMembers = new Set(metrics.map((metric) => metric.memberCode)).size;

  return (
    <DashboardShell topNav={<PTTopNav active="body-metrics" user={user} />}>
      <PageHeader title="Chỉ số cơ thể" icon={<LineChart className="h-7 w-7" />} description="Nhập và theo dõi cân nặng, BMI, body fat và số đo cho học viên được phân công." />
      {error ? <Alert variant="error" title="Có lỗi xảy ra">{error}</Alert> : null}
      {message ? <Alert variant="success" title="Thành công">{message}</Alert> : null}
      {loading ? <Alert title="Đang tải dữ liệu">Hệ thống đang lấy lịch sử đo chỉ số từ máy chủ.</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Tổng lần đo" value={`${metrics.length}`} helper="bản ghi chỉ số" icon={LineChart} tone="blue" />
        <StatCard label="Học viên đã đo" value={`${measuredMembers}`} helper="trong danh sách phụ trách" icon={Activity} tone="cyan" />
        <StatCard label="Cân nặng mới nhất" value={fmt(latestWeight, 'kg')} helper="bản ghi gần nhất" icon={Scale} tone="green" />
        <StatCard label="BMI trung bình" value={avgBmi ? avgBmi.toFixed(1) : '--'} helper="theo dữ liệu hiện có" icon={HeartPulse} tone="purple" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[420px_minmax(0,1fr)]">
        <Card className="p-5 xl:sticky xl:top-24 xl:max-h-[760px] xl:overflow-y-auto">
          <h2 className="mb-1 flex items-center gap-2 text-lg font-black text-slate-900"><Plus className="h-5 w-5 text-blue-600" /> Nhập chỉ số mới</h2>
          <p className="mb-5 text-sm font-semibold text-slate-500">Số đo dùng để PT theo dõi tiến trình, không thay thế tư vấn y tế.</p>
          <div className="space-y-4">
            <Select label="Học viên" value={form.memberCode} onChange={(event) => setForm((prev) => ({ ...prev, memberCode: event.target.value }))}>
              {students.map((student) => <option key={student.id} value={memberCode(student)}>{studentName(student)} · {memberCode(student)}</option>)}
            </Select>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Cân nặng (kg)" type="number" value={form.weight} onChange={(event) => setForm((prev) => ({ ...prev, weight: event.target.value }))} />
              <Input label="Chiều cao (cm)" type="number" value={form.height} onChange={(event) => setForm((prev) => ({ ...prev, height: event.target.value }))} />
              <Input label="Body fat (%)" type="number" value={form.bodyFat} onChange={(event) => setForm((prev) => ({ ...prev, bodyFat: event.target.value }))} />
              <Input label="Vòng eo (cm)" type="number" value={form.waist} onChange={(event) => setForm((prev) => ({ ...prev, waist: event.target.value }))} />
              <Input label="Vòng ngực (cm)" type="number" value={form.chest} onChange={(event) => setForm((prev) => ({ ...prev, chest: event.target.value }))} />
              <Input label="Vòng hông (cm)" type="number" value={form.hip} onChange={(event) => setForm((prev) => ({ ...prev, hip: event.target.value }))} />
            </div>
            <Textarea label="Ghi chú" value={form.note} onChange={(event) => setForm((prev) => ({ ...prev, note: event.target.value }))} rows={3} placeholder="Ví dụ: đo sau buổi tập, cần theo dõi body fat..." />
            <Button onClick={handleCreate} disabled={saving || students.length === 0} className="w-full">{saving ? 'Đang lưu...' : 'Lưu chỉ số'}</Button>
          </div>
        </Card>

        <div className="space-y-5">
          <Card className="p-4">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm font-semibold outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm học viên, mã hội viên hoặc ghi chú..." />
            </div>
          </Card>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
            <Card className="p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-lg font-black text-slate-900">Lịch sử đo chỉ số</h2>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-600">{filtered.length} bản ghi</span>
              </div>
              <div className="max-h-[640px] overflow-auto rounded-2xl border border-slate-100">
                {filtered.length === 0 ? <EmptyState title="Chưa có chỉ số cơ thể" description="Khi PT nhập chỉ số mới, dữ liệu sẽ hiển thị tại đây." /> : (
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-black uppercase tracking-wide text-slate-500">
                      <tr><th className="px-4 py-3">Ngày</th><th className="px-4 py-3">Học viên</th><th className="px-4 py-3">Cân nặng</th><th className="px-4 py-3">BMI</th><th className="px-4 py-3">Body fat</th><th className="px-4 py-3">Vòng eo</th><th className="px-4 py-3">Ghi chú</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {filtered.map((metric) => (
                        <tr key={metric.id} onClick={() => setSelectedId(metric.id)} className={`cursor-pointer hover:bg-blue-50 ${selected?.id === metric.id ? 'bg-blue-50' : ''}`}>
                          <td className="px-4 py-3 text-slate-600">{formatDate(metric.measuredAt || metric.date)}</td>
                          <td className="px-4 py-3"><p className="font-black text-slate-900">{metric.memberName}</p><p className="text-xs font-semibold text-slate-400">{metric.memberCode}</p></td>
                          <td className="px-4 py-3 font-bold text-slate-800">{fmt(metric.weight, 'kg')}</td>
                          <td className="px-4 py-3 font-bold text-slate-800">{fmt(metric.bmi)}</td>
                          <td className="px-4 py-3 text-slate-600">{fmt(metric.bodyFat, '%')}</td>
                          <td className="px-4 py-3 text-slate-600">{fmt(metric.waist, 'cm')}</td>
                          <td className="px-4 py-3 text-slate-600">{metric.note || '--'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </Card>

            <Card className="p-5 xl:sticky xl:top-24 xl:max-h-[700px] xl:overflow-y-auto">
              {!selected ? <EmptyState title="Chọn bản ghi" description="Chi tiết chỉ số sẽ hiển thị tại đây." /> : (
                <div className="space-y-4">
                  <div className="rounded-[1.5rem] bg-gradient-to-br from-slate-950 via-cyan-950 to-blue-900 p-5 text-white">
                    <p className="text-xs font-bold uppercase tracking-wide text-white/55">{selected.memberCode}</p>
                    <h2 className="mt-2 text-2xl font-black">{selected.memberName}</h2>
                    <p className="mt-2 text-sm font-semibold text-white/75">Ngày đo: {formatDate(selected.measuredAt || selected.date)}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Metric label="Cân nặng" value={fmt(selected.weight, 'kg')} />
                    <Metric label="BMI" value={fmt(selected.bmi)} />
                    <Metric label="Body fat" value={fmt(selected.bodyFat, '%')} />
                    <Metric label="Vòng eo" value={fmt(selected.waist, 'cm')} />
                    <Metric label="Vòng ngực" value={fmt(selected.chest, 'cm')} />
                    <Metric label="Vòng hông" value={fmt(selected.hip, 'cm')} />
                  </div>
                  <div className="rounded-2xl bg-amber-50 p-4 text-sm font-semibold leading-6 text-amber-800">{selected.note || 'Chưa có ghi chú cho lần đo này.'}</div>
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-2 text-lg font-black text-slate-900">{value}</p>
    </div>
  );
}
