import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ClipboardList, Dumbbell, Target } from 'lucide-react';
import { memberPortalApi, type MemberWorkoutPlan } from '../../api/adapters/memberPortalApi';
import { MemberTopNav } from '../../components/member/MemberTopNav';
import { authService } from '../../services/authService';
import { Alert, EmptyState, SectionCard, StatCard, StatusBadge } from '../../shared/components/business';
import { DashboardShell, PageHeader } from '../../shared/components/layout';

const formatDate = (value?: string | null) => value ? new Date(value).toLocaleDateString('vi-VN') : '--';
const statusTone = (status: string): 'green' | 'amber' | 'blue' | 'slate' => status === 'ACTIVE' ? 'green' : status === 'PAUSED' ? 'amber' : status === 'COMPLETED' ? 'blue' : 'slate';

export function MemberWorkoutPlansPage() {
  const user = authService.getCurrentUser()!;
  const [items, setItems] = useState<MemberWorkoutPlan[]>([]);
  const [summary, setSummary] = useState({ total: 0, active: 0, completed: 0, exerciseCount: 0 });
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    memberPortalApi.workoutPlans()
      .then((res) => {
        if (!mounted) return;
        setItems(res.items);
        setSummary(res.summary);
        setSelectedId(res.items[0]?.id ?? null);
      })
      .catch((err: Error) => mounted && setError(err.message || 'Không thể tải lộ trình tập.'))
      .finally(() => mounted && setLoading(false));
    return () => { mounted = false; };
  }, []);

  const selected = useMemo(() => items.find((item) => item.id === selectedId) ?? items[0], [items, selectedId]);
  const days = useMemo(() => {
    const grouped = new Map<number, MemberWorkoutPlan['exercises']>();
    selected?.exercises.forEach((exercise) => grouped.set(exercise.dayIndex, [...(grouped.get(exercise.dayIndex) || []), exercise]));
    return Array.from(grouped.entries()).sort(([a], [b]) => a - b);
  }, [selected]);

  return (
    <DashboardShell topNav={<MemberTopNav active="workouts" user={user} />}>
      <PageHeader title="Lộ trình tập" icon={<ClipboardList className="h-7 w-7" />} description="Xem giáo án PT đã tạo cho bạn, mục tiêu từng giai đoạn và danh sách bài tập chính." />
      {error ? <Alert variant="error" title="Không tải được lộ trình">{error}</Alert> : null}
      {loading ? <Alert title="Đang tải dữ liệu">Hệ thống đang lấy lộ trình tập được PT cập nhật.</Alert> : null}

      <div className="grid gap-6 sm:grid-cols-4">
        <StatCard label="Tổng lộ trình" value={`${summary.total}`} helper="đã được tạo" icon={ClipboardList} tone="blue" />
        <StatCard label="Đang theo dõi" value={`${summary.active}`} helper="lộ trình hiệu lực" icon={Target} tone="green" />
        <StatCard label="Bài tập" value={`${summary.exerciseCount}`} helper="trong các lộ trình" icon={Dumbbell} tone="purple" />
        <StatCard label="Hoàn thành" value={`${summary.completed}`} helper="lộ trình đã xong" icon={CalendarDays} tone="amber" />
      </div>

      {items.length === 0 ? (
        <EmptyState title="Chưa có lộ trình tập" description="Khi PT tạo lộ trình, bạn sẽ xem được nội dung tại đây." />
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[0.9fr_1.4fr]">
          <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
            <h2 className="mb-6 flex items-center gap-3 text-xl font-black text-slate-900"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50"><ClipboardList className="h-5 w-5 text-blue-600" /></div> Danh sách lộ trình</h2>
            <div className="max-h-[620px] space-y-4 overflow-y-auto pr-2">
              {items.map((item) => (
                <button key={item.id} onClick={() => setSelectedId(item.id)} className={`w-full rounded-2xl border p-5 text-left transition-all hover:shadow-md ${selected?.id === item.id ? 'border-blue-200 bg-blue-50/50 shadow-sm' : 'border-slate-100 bg-white hover:bg-slate-50'}`}>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="font-bold text-slate-900">{item.title}</h3>
                      <p className="mt-1 line-clamp-2 text-sm font-medium text-slate-500">{item.goal || 'Chưa ghi mục tiêu'}</p>
                    </div>
                    <StatusBadge tone={statusTone(item.status)}>{item.statusLabel}</StatusBadge>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-bold text-slate-400">
                    <span className="text-slate-600">HLV: {item.trainer || '--'}</span>
                    <span className="text-slate-300">•</span>
                    <span><CalendarDays className="inline h-3 w-3 mr-1" />{formatDate(item.startDate)} → {formatDate(item.endDate)}</span>
                    <span className="text-slate-300">•</span>
                    <span>{item.exerciseCount} bài</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
            <h2 className="mb-6 flex items-center gap-3 text-xl font-black text-slate-900"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50"><Dumbbell className="h-5 w-5 text-purple-600" /></div> Chi tiết lộ trình</h2>
            {selected ? (
              <div className="space-y-6">
                <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-violet-900 to-blue-900 p-8 text-white shadow-lg">
                  <p className="text-xs font-bold uppercase tracking-wider text-violet-200">{selected.statusLabel}</p>
                  <h2 className="mt-2 text-3xl font-black">{selected.title}</h2>
                  <p className="mt-3 text-sm font-medium leading-relaxed text-white/80">{selected.goal || 'PT chưa ghi mục tiêu cụ thể.'}</p>
                </div>
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Thời gian</p><p className="mt-2 font-black text-slate-900">{formatDate(selected.startDate)} → {formatDate(selected.endDate)}</p></div>
                  <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">HLV</p><p className="mt-2 font-black text-slate-900">{selected.trainer || '--'}</p></div>
                  <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Cập nhật</p><p className="mt-2 font-black text-slate-900">{formatDate(selected.updatedAt)}</p></div>
                </div>
                {selected.note ? <Alert title="Ghi chú từ PT">{selected.note}</Alert> : null}
                {selected.planText ? <pre className="max-h-[260px] overflow-y-auto whitespace-pre-wrap rounded-2xl bg-slate-950 p-6 text-sm font-medium leading-relaxed text-slate-300">{selected.planText}</pre> : null}
                <div className="max-h-[520px] space-y-4 overflow-y-auto pr-2">
                  {days.map(([day, exercises]) => (
                    <div key={day} className="rounded-2xl border border-slate-100 bg-slate-50 p-5">
                      <h3 className="mb-4 font-black text-slate-900">Ngày / buổi {day}</h3>
                      <div className="space-y-3">
                        {exercises.map((exercise) => (
                          <div key={exercise.id} className="rounded-xl border border-slate-100 bg-white p-4 shadow-sm transition-all hover:shadow-md">
                            <div className="flex flex-wrap items-start justify-between gap-4"><p className="font-bold text-slate-900">{exercise.exerciseName}</p><p className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">{exercise.sets} hiệp <span className="mx-1 text-blue-200">•</span> {exercise.reps}</p></div>
                            <p className="mt-2 text-xs font-medium text-slate-500">Nghỉ {exercise.restSeconds}s{exercise.weight ? ` · Mức tạ ${exercise.weight}` : ''}</p>
                            {exercise.note ? <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">{exercise.note}</p> : null}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
