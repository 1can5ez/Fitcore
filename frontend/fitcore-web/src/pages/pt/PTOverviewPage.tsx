import { useEffect, useState } from 'react';
import { Activity, Calendar, CheckCircle2, ClipboardList, HeartHandshake, LineChart, RefreshCw, Users } from 'lucide-react';
import { ptPortalApi, type PTOverview, type PTScheduleItem } from '../../api/adapters/ptPortalApi';
import { PTTopNav } from '../../components/trainer/PTTopNav';
import { authService } from '../../services/authService';
import { DashboardShell } from '../../shared/components/layout';
import { Alert, EmptyState, StatCard, StatusBadge } from '../../shared/components/business';
import { Button, Card } from '../../shared/components/ui';

const formatDate = (value?: string | null) => value ? new Date(value).toLocaleDateString('vi-VN') : '--';
const statusTone = (status: string) => status === 'COMPLETED' || status === 'SUCCESSFUL' ? 'green' : status === 'OVERDUE' || status === 'NO_SHOW' ? 'red' : status === 'PENDING' || status === 'SCHEDULED' || status === 'NEW' ? 'amber' : 'blue';
const itemTitle = (item: PTScheduleItem) => item.memberName || item.memberOrClass || item.title || 'Lịch tập';

export function PTOverviewPage() {
  const user = authService.getCurrentUser()!;
  const [data, setData] = useState<PTOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await ptPortalApi.overview();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải tổng quan PT.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  return (
    <DashboardShell topNav={<PTTopNav active="overview" user={user} />}>
      {error ? <Alert variant="error" title="Không tải được dữ liệu PT">{error}</Alert> : null}
      {loading ? <Alert title="Đang tải dữ liệu">Hệ thống đang lấy lịch và học viên được phân công.</Alert> : null}

      <Card className="relative overflow-hidden border-0 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 p-8 text-white shadow-lg mb-6 rounded-[2rem]">
        <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-20 left-20 h-64 w-64 rounded-full bg-black/10 blur-3xl" />
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-5">
          <div>
            <div className="mb-2 flex items-center gap-2 opacity-90">
               <span className="text-xs font-bold tracking-widest uppercase">FitCore System</span>
            </div>
            <p className="text-sm font-semibold text-white/80">Xin chào,</p>
            <h2 className="mt-1 text-3xl font-black tracking-tight">{data?.profile.fullName || user.username}</h2>
            <p className="mt-3 max-w-2xl text-sm font-medium leading-relaxed text-white/90">{data?.profile.title || 'Huấn luyện viên'} · {data?.profile.branchName || 'FitCore'} · theo dõi học viên và ghi nhận kết quả tập luyện mỗi ngày.</p>
          </div>
          <div className="flex flex-col items-end gap-3">
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full bg-white/20 px-4 py-1.5 text-xs font-bold backdrop-blur shadow-sm">{data?.profile.code || 'PT'}</span>
              <span className="rounded-full bg-emerald-400/20 px-4 py-1.5 text-xs font-bold text-emerald-100 backdrop-blur shadow-sm">{data?.profile.statusLabel || 'Đang hoạt động'}</span>
            </div>
            <Button variant="secondary" onClick={load} className="mt-2 border-0 bg-white text-slate-800 hover:bg-slate-50"><RefreshCw className="mr-2 h-4 w-4" />Tải lại</Button>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <StatCard label="Lịch hôm nay" value={`${data?.kpi.todaySessions ?? 0}`} helper="buổi/lớp" icon={Calendar} tone="blue" />
        <StatCard label="Học viên" value={`${data?.kpi.assignedMembers ?? 0}`} helper="được phân công" icon={Users} tone="purple" />
        <StatCard label="Lịch tuần" value={`${data?.kpi.weekSessions ?? 0}`} helper="buổi/lớp" icon={Calendar} tone="green" />
        <StatCard label="Cần cập nhật lộ trình" value={`${data?.kpi.plansNeedUpdate ?? 0}`} helper="học viên" icon={ClipboardList} tone="amber" />
        <StatCard label="Chỉ số tuần này" value={`${data?.kpi.metricsUpdated ?? 0}`} helper="lần đo" icon={LineChart} tone="cyan" />
        <StatCard label="Phiếu chăm sóc" value={`${data?.kpi.careTicketsPending ?? 0}`} helper="cần theo dõi" icon={HeartHandshake} tone="red" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(420px,0.9fr)]">
        <Card className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <div className="mb-6 flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-3 text-xl font-black text-slate-900"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50"><Calendar className="h-5 w-5 text-blue-600" /></div> Lịch dạy hôm nay</h2>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">{data?.todaySchedule.length || 0} lịch</span>
          </div>
          <div className="max-h-[500px] space-y-4 overflow-y-auto pr-2">
            {!data || data.todaySchedule.length === 0 ? (
              <EmptyState title="Không có lịch hôm nay" description="Khi có buổi PT hoặc lớp nhóm được phân công, lịch sẽ hiện tại đây." />
            ) : data.todaySchedule.map((item) => (
              <article key={item.id} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition-all hover:shadow-md">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="flex h-14 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-slate-50 text-base font-black text-blue-700">{item.startLabel || item.time}</div>
                    <div>
                      <p className="font-bold text-slate-900">{itemTitle(item)}</p>
                      <p className="mt-1 flex items-center gap-1 text-xs font-medium text-slate-500">
                        <Users className="h-3 w-3" /> {item.type === 'PT' ? 'PT 1-1' : 'Lớp nhóm'} <span className="mx-1 text-slate-300">•</span> {item.room}
                      </p>
                    </div>
                  </div>
                  <StatusBadge tone={statusTone(item.status)}>{item.statusLabel || item.status}</StatusBadge>
                </div>
              </article>
            ))}
          </div>
        </Card>

        <Card className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <h2 className="mb-6 flex items-center gap-3 text-xl font-black text-slate-900"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-50"><LineChart className="h-5 w-5 text-cyan-600" /></div> Chỉ số cơ thể gần đây</h2>
          {!data || data.recentBodyMetrics.length === 0 ? <EmptyState title="Chưa có chỉ số" description="Khi PT nhập chỉ số mới, dữ liệu sẽ hiển thị ở đây." /> : (
            <div className="max-h-[500px] space-y-3 overflow-y-auto pr-2">
              {data.recentBodyMetrics.map((metric) => (
                <article key={metric.id} className="flex flex-col gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between transition-all hover:shadow-md">
                  <div>
                    <p className="font-bold text-slate-900">{metric.memberName}</p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-slate-500">
                      <Calendar className="h-3 w-3" /> {formatDate(metric.date)} <span className="mx-1 text-slate-300">•</span> {metric.memberCode}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs font-bold">
                    <span className="rounded-full bg-blue-50 px-2.5 py-1 text-blue-700">{metric.weight ?? '--'}kg</span>
                    <span className="rounded-full bg-violet-50 px-2.5 py-1 text-violet-700">{metric.bodyFat ?? '--'}% mỡ</span>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">BMI {metric.bmi ?? '--'}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="mt-6">
        <Card className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <h2 className="mb-6 flex items-center gap-3 text-xl font-black text-slate-900"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50"><Users className="h-5 w-5 text-violet-600" /></div> Học viên cần cập nhật lộ trình</h2>
          {!data || data.plansNeedUpdate.length === 0 ? (
            <EmptyState title="Không có học viên cần cập nhật" description="Các lộ trình hiện đang ổn hoặc chưa đủ dữ liệu cảnh báo." />
          ) : (
            <div className="max-h-[360px] overflow-y-auto rounded-2xl border border-slate-100">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="sticky top-0 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500"><tr><th className="px-5 py-4 font-bold">Học viên</th><th className="px-5 py-4 font-bold">Lộ trình hiện tại</th><th className="px-5 py-4 font-bold">Lý do</th></tr></thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {data.plansNeedUpdate.map((item) => (
                    <tr key={item.memberId} className="transition-colors hover:bg-slate-50/50">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">{item.memberName.charAt(0)}</div>
                          <span className="font-bold text-slate-900">{item.memberName}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-slate-600 font-medium">{item.planName}</td>
                      <td className="px-5 py-4 text-slate-500">{item.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>


    </DashboardShell>
  );
}
