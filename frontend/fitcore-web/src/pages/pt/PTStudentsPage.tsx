import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Dumbbell, HeartPulse, Phone, Search, TrendingUp, Users } from 'lucide-react';
import { ptPortalApi, type PTStudent } from '../../api/adapters/ptPortalApi';
import { PTTopNav } from '../../components/trainer/PTTopNav';
import { authService } from '../../services/authService';
import { DashboardShell, PageHeader } from '../../shared/components/layout';
import { Alert, EmptyState, StatCard, StatusBadge } from '../../shared/components/business';
import { Button, Card } from '../../shared/components/ui';

const formatDate = (value?: string | null) => value ? new Date(value).toLocaleDateString('vi-VN') : '--';
const studentName = (student: PTStudent) => student.fullName || student.name || '--';
const memberCode = (student: PTStudent) => student.memberCode || student.code || '--';
const initials = (name: string) => name.split(' ').filter(Boolean).slice(-2).map((part) => part[0]).join('').toUpperCase() || 'HV';
const money = (value?: number) => `${Math.round(value || 0).toLocaleString('vi-VN')}đ`;

const alertTone = (student: PTStudent) => {
  if (student.alertTone === 'blue') return 'blue';
  if (student.alertTone === 'amber') return 'amber';
  if (student.alert) return 'amber';
  return 'green';
};

export function PTStudentsPage() {
  const user = authService.getCurrentUser()!;
  const [students, setStudents] = useState<PTStudent[]>([]);
  const [selectedCode, setSelectedCode] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    ptPortalApi.students()
      .then((res) => {
        if (!mounted) return;
        setStudents(res.items);
        setSelectedCode(res.items[0] ? memberCode(res.items[0]) : '');
      })
      .catch((err: Error) => mounted && setError(err.message || 'Không thể tải học viên.'))
      .finally(() => mounted && setLoading(false));
    return () => { mounted = false; };
  }, []);

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return students.filter((student) => {
      const matchesKeyword = !keyword || `${studentName(student)} ${memberCode(student)} ${student.phone} ${student.package}`.toLowerCase().includes(keyword);
      const matchesStatus = statusFilter === 'ALL'
        || (statusFilter === 'ATTENTION' && student.alert)
        || (statusFilter === 'LOW_PT' && (student.ptSessionsLeft || 0) <= 1)
        || (statusFilter === 'OK' && !student.alert);
      return matchesKeyword && matchesStatus;
    });
  }, [query, statusFilter, students]);

  const selected = filtered.find((student) => memberCode(student) === selectedCode) || filtered[0] || null;
  const needAttention = students.filter((student) => student.alert).length;
  const ptLeft = students.reduce((sum, student) => sum + (student.ptSessionsLeft || 0), 0);
  const planned = students.filter((student) => student.workoutPlan).length;

  return (
    <DashboardShell topNav={<PTTopNav active="members" user={user} />}>
      <PageHeader
        title="Học viên của tôi"
        icon={<Users className="h-7 w-7" />}
        description="Theo dõi học viên được phân công, buổi PT còn lại, lịch sắp tới, chỉ số và tín hiệu cần chăm sóc."
      />
      {error ? <Alert variant="error" title="Không tải được học viên">{error}</Alert> : null}
      {loading ? <Alert title="Đang tải dữ liệu">Hệ thống đang lấy danh sách học viên của PT.</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Học viên phụ trách" value={`${students.length}`} helper="được phân công" icon={Users} tone="blue" />
        <StatCard label="Cần chú ý" value={`${needAttention}`} helper="ít đến phòng / PT gần hết" icon={HeartPulse} tone={needAttention > 0 ? 'amber' : 'green'} />
        <StatCard label="Buổi PT còn lại" value={`${ptLeft}`} helper="tổng quyền lợi PT" icon={Dumbbell} tone="purple" />
        <StatCard label="Đã có lộ trình" value={`${planned}/${students.length || 0}`} helper="học viên có plan" icon={TrendingUp} tone="cyan" />
      </div>

      <Card className="p-4">
        <div className="grid gap-3 lg:grid-cols-[1fr_220px_120px]">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm font-semibold outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm tên, mã hội viên, SĐT hoặc gói tập..." />
          </div>
          <select className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="ALL">Tất cả học viên</option>
            <option value="ATTENTION">Cần chú ý</option>
            <option value="LOW_PT">PT gần hết</option>
            <option value="OK">Ổn định</option>
          </select>
          <Button variant="secondary" onClick={() => { setQuery(''); setStatusFilter('ALL'); }}>Đặt lại</Button>
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[390px_minmax(0,1fr)]">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900">Danh sách học viên</h2>
              <p className="text-sm font-semibold text-slate-500">{filtered.length} học viên theo bộ lọc</p>
            </div>
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-black text-blue-700">Trang 1</span>
          </div>
          <div className="max-h-[680px] space-y-3 overflow-y-auto pr-2">
            {filtered.length === 0 ? <EmptyState title="Không có học viên phù hợp" description="Thử đổi từ khóa hoặc bộ lọc." /> : filtered.map((student) => {
              const code = memberCode(student);
              return (
                <button key={student.id} onClick={() => setSelectedCode(code)} className={`w-full rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-lg ${selected && memberCode(selected) === code ? 'border-blue-400 bg-blue-50 shadow-md shadow-blue-100' : 'border-slate-100 bg-white'}`}>
                  <div className="flex items-start gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-950 text-sm font-black text-white">{initials(studentName(student))}</div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="truncate font-black text-slate-900">{studentName(student)}</p>
                          <p className="text-xs font-semibold text-slate-500">{code} · {student.phone}</p>
                        </div>
                        <StatusBadge tone={alertTone(student)}>{student.alert || 'Ổn định'}</StatusBadge>
                      </div>
                      <p className="mt-3 text-sm font-bold text-slate-800">{student.package || 'Chưa có gói'}</p>
                      <div className="mt-2 flex flex-wrap gap-2 text-xs font-bold">
                        <span className="rounded-full bg-blue-50 px-2.5 py-1 text-blue-700">PT: {student.ptSessionsLeft || 0} buổi</span>
                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">Lớp: {student.groupClassesLeft || 0}</span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="p-5 xl:sticky xl:top-24 xl:max-h-[760px] xl:overflow-y-auto">
          {!selected ? (
            <EmptyState title="Chưa chọn học viên" description="Chọn một học viên bên trái để xem hồ sơ nhanh." />
          ) : (
            <div className="space-y-5">
              <div className="rounded-[1.75rem] bg-gradient-to-br from-slate-950 via-blue-950 to-teal-900 p-6 text-white shadow-xl shadow-slate-300/70">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-white/55">{memberCode(selected)}</p>
                    <h2 className="mt-2 text-3xl font-black">{studentName(selected)}</h2>
                    <p className="mt-2 flex flex-wrap items-center gap-3 text-sm font-semibold text-white/75"><Phone className="h-4 w-4" /> {selected.phone} {selected.email ? `· ${selected.email}` : ''}</p>
                  </div>
                  <StatusBadge tone={alertTone(selected)}>{selected.alert || 'Ổn định'}</StatusBadge>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <InfoTile label="Gói hiện tại" value={selected.package || 'Chưa có'} helper={selected.packageStatusLabel || selected.packageStatus || '--'} />
                <InfoTile label="PT còn lại" value={`${selected.ptSessionsLeft || 0} buổi`} helper="quyền lợi PT" />
                <InfoTile label="Check-in gần nhất" value={formatDate(selected.lastCheckin)} helper="lần vào phòng" />
                <InfoTile label="Công nợ" value={money(selected.debtAmount)} helper="cần nhắc nếu có" />
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                  <h3 className="mb-3 font-black text-slate-900">Lộ trình tập</h3>
                  <p className="text-lg font-black text-slate-900">{selected.workoutPlan?.name || 'Chưa có lộ trình'}</p>
                  <p className="mt-2 text-sm font-semibold text-slate-600">{selected.workoutPlan?.goal || 'Cần tạo lộ trình để theo dõi tiến độ.'}</p>
                  {selected.workoutPlan ? <p className="mt-3 text-xs font-bold text-slate-400">{formatDate(selected.workoutPlan.startDate)} → {formatDate(selected.workoutPlan.endDate)} · {selected.workoutPlan.exerciseCount || 0} bài</p> : null}
                </div>
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                  <h3 className="mb-3 font-black text-slate-900">Chỉ số gần nhất</h3>
                  {selected.bodyMetrics ? (
                    <div className="grid grid-cols-3 gap-3 text-center">
                      <Metric label="Cân nặng" value={selected.bodyMetrics.weight ? `${selected.bodyMetrics.weight}kg` : '--'} />
                      <Metric label="Body fat" value={selected.bodyMetrics.bodyFat ? `${selected.bodyMetrics.bodyFat}%` : '--'} />
                      <Metric label="BMI" value={selected.bodyMetrics.bmi ? `${selected.bodyMetrics.bmi}` : '--'} />
                    </div>
                  ) : <p className="text-sm font-semibold text-slate-500">Chưa có lần đo chỉ số.</p>}
                </div>
              </div>

              <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4">
                <h3 className="mb-2 flex items-center gap-2 font-black text-blue-900"><CalendarDays className="h-4 w-4" /> Lịch PT sắp tới</h3>
                {selected.upcomingPt ? <p className="font-bold text-blue-800">{formatDate(selected.upcomingPt.date)} · {selected.upcomingPt.time} · {selected.upcomingPt.room}</p> : <p className="text-sm font-semibold text-blue-700">Chưa có lịch PT sắp tới.</p>}
              </div>

              <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4">
                <h3 className="mb-2 font-black text-amber-900">Ghi chú sức khỏe / chăm sóc</h3>
                <p className="text-sm font-semibold leading-6 text-amber-800">{selected.healthNote || selected.recentNote || 'Không có ghi chú đặc biệt.'}</p>
              </div>
            </div>
          )}
        </Card>
      </div>
    </DashboardShell>
  );
}

function InfoTile({ label, value, helper }: { label: string; value: string; helper: string }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-2 text-lg font-black text-slate-900">{value}</p>
      <p className="mt-1 text-xs font-semibold text-slate-500">{helper}</p>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white p-3">
      <p className="text-xs font-bold text-slate-400">{label}</p>
      <p className="mt-1 font-black text-slate-900">{value}</p>
    </div>
  );
}
