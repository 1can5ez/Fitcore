import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  CalendarDays,
  ClipboardList,
  Dumbbell,
  Eye,
  FileText,
  Filter,
  HeartPulse,
  Plus,
  Search,
  Trash2,
  Utensils,
  Users,
  X,
} from 'lucide-react';
import { ptPortalApi, type PTStudent, type PTWorkoutPlanItem } from '../../api/adapters/ptPortalApi';
import { PTTopNav } from '../../components/trainer/PTTopNav';
import { authService } from '../../services/authService';
import { DashboardShell, PageHeader } from '../../shared/components/layout';
import { Alert, EmptyState, StatCard, StatusBadge } from '../../shared/components/business';
import { Button, Card, Input, Select, Textarea } from '../../shared/components/ui';

const formatDate = (value?: string | null) => value ? new Date(value).toLocaleDateString('vi-VN') : '--';
const isoToday = () => new Date().toISOString().slice(0, 10);
const studentName = (student: PTStudent) => student.fullName || student.name || '--';
const memberCode = (student: PTStudent) => student.memberCode || student.code || '';

const DEFAULT_PLAN_TEMPLATE = `Mục tiêu: tăng sức bền, cải thiện kỹ thuật và duy trì thói quen tập luyện.

Ngày 1 — Sức mạnh thân trên
- Bench Press: 4 hiệp x 8-10 lần
- Seated Row: 4 hiệp x 10-12 lần
- Shoulder Press: 3 hiệp x 10 lần

Ngày 2 — Chân và core
- Squat: 4 hiệp x 8-10 lần
- Romanian Deadlift: 3 hiệp x 10 lần
- Plank: 3 hiệp x 45 giây

Dinh dưỡng / phục hồi
- Uống đủ nước trước và sau buổi tập.
- Ưu tiên protein trong mỗi bữa chính.
- Ngủ đủ và báo PT nếu có đau bất thường.`;

type FormState = {
  memberCode: string;
  title: string;
  goal: string;
  startDate: string;
  endDate: string;
  planType: 'WORKOUT' | 'DIET' | 'COMBO';
  planText: string;
  note: string;
};

export function PTTrainingPlansPage() {
  const user = authService.getCurrentUser()!;
  const [plans, setPlans] = useState<PTWorkoutPlanItem[]>([]);
  const [students, setStudents] = useState<PTStudent[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [memberFilter, setMemberFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const [form, setForm] = useState<FormState>({
    memberCode: '',
    title: '',
    goal: '',
    startDate: isoToday(),
    endDate: '',
    planType: 'COMBO',
    planText: DEFAULT_PLAN_TEMPLATE,
    note: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = () => Promise.all([ptPortalApi.workoutPlans(), ptPortalApi.students()]).then(([plansRes, studentsRes]) => {
    setPlans(plansRes.items);
    setStudents(studentsRes.items);
    setSelectedId((prev) => (prev && plansRes.items.some((plan) => plan.id === prev) ? prev : plansRes.items[0]?.id ?? null));
    if (!form.memberCode && studentsRes.items[0]) setForm((prev) => ({ ...prev, memberCode: memberCode(studentsRes.items[0]) }));
  });

  useEffect(() => {
    let mounted = true;
    loadData()
      .catch((err: Error) => mounted && setError(err.message || 'Không thể tải lộ trình tập.'))
      .finally(() => mounted && setLoading(false));
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredPlans = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return plans.filter((plan) => {
      const memberMatched = memberFilter === 'ALL' || plan.memberCode === memberFilter;
      const keywordMatched = !keyword || `${plan.memberName} ${plan.memberCode} ${plan.title} ${plan.goal} ${plan.previewText || ''}`.toLowerCase().includes(keyword);
      return memberMatched && keywordMatched;
    });
  }, [plans, query, memberFilter]);

  const selected = filteredPlans.find((plan) => plan.id === selectedId) || filteredPlans[0] || null;
  const studentsWithPlan = new Set(plans.map((plan) => plan.memberCode)).size;
  const totalExercises = plans.reduce((sum, plan) => sum + (plan.exercises?.length ?? plan.exerciseCount ?? 0), 0);

  const handleCreate = async () => {
    if (!form.memberCode || !form.title.trim()) {
      setError('Vui lòng chọn học viên và nhập tên lộ trình.');
      return;
    }
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const created = await ptPortalApi.createWorkoutPlan(form.memberCode, {
        title: form.title.trim(),
        goal: form.goal.trim(),
        startDate: form.startDate,
        endDate: form.endDate || undefined,
        planType: form.planType,
        planText: form.planText,
        note: form.note,
      });
      setMessage('Đã tạo lộ trình tập mới.');
      setShowCreate(false);
      setForm((prev) => ({ ...prev, title: '', goal: '', endDate: '', planType: 'COMBO', planText: DEFAULT_PLAN_TEMPLATE, note: '' }));
      await loadData();
      setSelectedId(created.id);
      setShowDetail(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo lộ trình tập.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (plan: PTWorkoutPlanItem) => {
    const confirmed = window.confirm(`Xóa lộ trình “${plan.title}” của ${plan.memberName}?`);
    if (!confirmed) return;
    setDeletingId(plan.id);
    setError(null);
    setMessage(null);
    try {
      await ptPortalApi.deleteWorkoutPlan(plan.id);
      setMessage('Đã xóa lộ trình tập.');
      setShowDetail(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa lộ trình tập.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <DashboardShell topNav={<PTTopNav active="workout-plans" user={user} />}>
      <PageHeader
        title="Lộ trình tập"
        icon={<ClipboardList className="h-7 w-7" />}
        description="Tạo giáo án tập luyện, dinh dưỡng và theo dõi lộ trình cá nhân cho học viên được phân công."
        actions={<Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4" /> Tạo lộ trình</Button>}
      />
      {error ? <Alert variant="error" title="Có lỗi xảy ra">{error}</Alert> : null}
      {message ? <Alert variant="success" title="Thành công">{message}</Alert> : null}
      {loading ? <Alert title="Đang tải dữ liệu">Hệ thống đang lấy lộ trình tập từ máy chủ.</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Tổng lộ trình" value={`${plans.length}`} helper="đang theo dõi" icon={ClipboardList} tone="blue" />
        <StatCard label="Học viên có lộ trình" value={`${studentsWithPlan}`} helper="đã được cá nhân hóa" icon={Users} tone="green" />
        <StatCard label="Bài tập đã cấu hình" value={`${totalExercises}`} helper="từ các lộ trình đang lưu" icon={Dumbbell} tone="purple" />
        <StatCard label="Có thể tạo mới" value={`${Math.max(students.length - studentsWithPlan, 0)}`} helper="học viên chưa có lộ trình" icon={HeartPulse} tone="amber" />
      </div>

      <Card className="p-5">
        <div className="mb-4 flex items-center gap-2 text-lg font-black text-slate-900">
          <Filter className="h-5 w-5 text-blue-600" /> Bộ lọc lộ trình
        </div>
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(240px,0.8fr)_160px]">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-11 pr-4 text-sm font-semibold outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Tìm tên học viên, mã hội viên, tên lộ trình hoặc mục tiêu..."
            />
          </div>
          <select
            className="h-12 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
            value={memberFilter}
            onChange={(event) => setMemberFilter(event.target.value)}
          >
            <option value="ALL">Tất cả học viên</option>
            {students.map((student) => <option key={student.id} value={memberCode(student)}>{studentName(student)} · {memberCode(student)}</option>)}
          </select>
          <Button variant="secondary" onClick={() => { setQuery(''); setMemberFilter('ALL'); }}>Đặt lại</Button>
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-black text-slate-900">Danh sách lộ trình</h2>
              <p className="mt-1 text-sm font-semibold text-slate-500">Hiển thị dạng thẻ để PT xem nhanh mục tiêu và nội dung chính.</p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-600">{filteredPlans.length} lộ trình</span>
          </div>

          <div className="max-h-[760px] overflow-y-auto pr-2">
            {filteredPlans.length === 0 ? <EmptyState title="Chưa có lộ trình tập" description="Tạo lộ trình đầu tiên cho học viên được phân công." /> : (
              <div className="grid gap-4 2xl:grid-cols-2">
                {filteredPlans.map((plan) => (
                  <div key={plan.id}>
                    <PlanPreviewCard
                      plan={plan}
                      selected={selected?.id === plan.id}
                      deleting={deletingId === plan.id}
                      onSelect={() => setSelectedId(plan.id)}
                      onView={() => { setSelectedId(plan.id); setShowDetail(true); }}
                      onDelete={() => handleDelete(plan)}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        <Card className="p-5 xl:sticky xl:top-24 xl:max-h-[760px] xl:overflow-y-auto">
          {!selected ? <EmptyState title="Chọn lộ trình" description="Chi tiết lộ trình sẽ hiển thị tại đây." /> : (
            <PlanDetailPanel plan={selected} onViewFull={() => setShowDetail(true)} onDelete={() => handleDelete(selected)} deleting={deletingId === selected.id} />
          )}
        </Card>
      </div>

      {showCreate ? (
        <CreatePlanModal
          form={form}
          students={students}
          saving={saving}
          onChange={setForm}
          onClose={() => setShowCreate(false)}
          onSubmit={handleCreate}
        />
      ) : null}

      {showDetail && selected ? <PlanFullModal plan={selected} deleting={deletingId === selected.id} onClose={() => setShowDetail(false)} onDelete={() => handleDelete(selected)} /> : null}
    </DashboardShell>
  );
}

function PlanPreviewCard({ plan, selected, deleting, onSelect, onView, onDelete }: { plan: PTWorkoutPlanItem; selected: boolean; deleting: boolean; onSelect: () => void; onView: () => void; onDelete: () => void }) {
  const previewExercises = (plan.exercises || []).slice(0, 3);
  return (
    <article className={`overflow-hidden rounded-3xl border bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-xl ${selected ? 'border-blue-300 ring-4 ring-blue-100' : 'border-slate-100'}`} onClick={onSelect}>
      <div className="bg-slate-950 px-4 py-3 text-white">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-base font-black">{plan.title || plan.name}</h3>
            <div className="mt-1 flex flex-wrap gap-2 text-xs font-semibold text-white/75">
              <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" /> {formatDate(plan.startDate)}</span>
              <span className="inline-flex items-center gap-1"><Dumbbell className="h-3.5 w-3.5" /> {plan.exercises?.length ?? plan.exerciseCount ?? 0} bài tập</span>
            </div>
          </div>
          <span className="shrink-0 rounded-xl bg-white px-2.5 py-1 text-xs font-black text-slate-950">{plan.memberName}</span>
        </div>
      </div>
      <div className="space-y-4 p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Nội dung xem nhanh</p>
          <StatusBadge tone={plan.status === 'ACTIVE' ? 'green' : plan.status === 'PAUSED' ? 'amber' : 'slate'}>{plan.statusLabel || plan.status}</StatusBadge>
        </div>
        <p className="line-clamp-2 min-h-[44px] text-sm font-semibold leading-6 text-slate-700">Mục tiêu: {plan.goal || 'Chưa cập nhật mục tiêu'}</p>
        <div className="min-h-[88px] rounded-2xl bg-slate-50 p-3">
          {previewExercises.length === 0 ? (
            <p className="text-sm font-semibold text-slate-500">Chưa có bài tập chi tiết.</p>
          ) : (
            <ul className="space-y-1.5 text-sm font-semibold text-slate-700">
              {previewExercises.map((exercise) => <li key={exercise.id}>• Ngày {exercise.dayIndex}: {exercise.exerciseName} — {exercise.sets} hiệp x {exercise.reps}</li>)}
            </ul>
          )}
        </div>
        <div className="flex items-center justify-between gap-3">
          <Button variant="secondary" onClick={(event) => { event.stopPropagation(); onView(); }} className="px-3 py-2"><Eye className="h-4 w-4" /> Xem đầy đủ</Button>
          <Button variant="secondary" onClick={(event) => { event.stopPropagation(); onDelete(); }} disabled={deleting} className="px-3 py-2 text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /> {deleting ? 'Đang xóa' : 'Xóa'}</Button>
        </div>
      </div>
    </article>
  );
}

function PlanDetailPanel({ plan, deleting, onViewFull, onDelete }: { plan: PTWorkoutPlanItem; deleting: boolean; onViewFull: () => void; onDelete: () => void }) {
  return (
    <div className="space-y-5">
      <div className="rounded-[1.5rem] bg-gradient-to-br from-slate-950 via-violet-950 to-blue-900 p-5 text-white">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-white/55">{plan.memberCode}</p>
            <h2 className="mt-2 text-2xl font-black">{plan.memberName}</h2>
            <p className="mt-2 text-sm font-semibold text-white/75">{plan.title || plan.name}</p>
          </div>
          <ClipboardList className="h-8 w-8 text-white/60" />
        </div>
      </div>
      <Info label="Mục tiêu" value={plan.goal || '--'} icon={<TargetIcon />} />
      <Info label="Thời gian" value={`${formatDate(plan.startDate)} → ${formatDate(plan.endDate)}`} icon={<CalendarDays className="h-4 w-4 text-blue-600" />} />
      <Info label="Ghi chú" value={plan.note || 'Chưa có ghi chú.'} icon={<FileText className="h-4 w-4 text-slate-500" />} />
      <div>
        <h3 className="mb-3 flex items-center gap-2 font-black text-slate-900"><Dumbbell className="h-5 w-5 text-violet-600" /> Bài tập trong lộ trình</h3>
        <div className="max-h-[260px] space-y-2 overflow-y-auto pr-1">
          {(plan.exercises || []).length === 0 ? <p className="text-sm font-semibold text-slate-500">Chưa có bài tập chi tiết.</p> : plan.exercises?.map((exercise) => (
            <div key={exercise.id} className="rounded-2xl bg-slate-50 p-3">
              <p className="font-black text-slate-900">Ngày {exercise.dayIndex}: {exercise.exerciseName}</p>
              <p className="mt-1 text-xs font-semibold text-slate-500">{exercise.sets} hiệp · {exercise.reps} · nghỉ {exercise.restSeconds}s {exercise.weight ? `· ${exercise.weight}` : ''}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
        <Button onClick={onViewFull}><Eye className="h-4 w-4" /> Xem đầy đủ</Button>
        <Button variant="secondary" onClick={onDelete} disabled={deleting} className="text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /> {deleting ? 'Đang xóa' : 'Xóa lộ trình'}</Button>
      </div>
    </div>
  );
}

function CreatePlanModal({ form, students, saving, onChange, onClose, onSubmit }: { form: FormState; students: PTStudent[]; saving: boolean; onChange: (next: FormState) => void; onClose: () => void; onSubmit: () => void }) {
  const selectedStudent = students.find((student) => memberCode(student) === form.memberCode);
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/55 p-4 backdrop-blur-sm">
      <div className="my-8 w-full max-w-6xl overflow-hidden rounded-[2rem] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-6">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-black text-slate-950"><Dumbbell className="h-6 w-6" /> Tạo lộ trình / giáo án</h2>
            <p className="mt-1 text-sm font-semibold text-slate-500">Tạo hướng dẫn tập luyện và dinh dưỡng cá nhân cho học viên.</p>
          </div>
          <button onClick={onClose} className="rounded-2xl border border-slate-200 p-3 text-slate-500 transition hover:bg-slate-50"><X className="h-5 w-5" /></button>
        </div>
        <div className="grid max-h-[78vh] gap-6 overflow-y-auto p-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <Select label="Học viên *" value={form.memberCode} onChange={(event) => onChange({ ...form, memberCode: event.target.value })}>
                {students.map((student) => <option key={student.id} value={memberCode(student)}>{studentName(student)} · {memberCode(student)}</option>)}
              </Select>
              <Input label="Tên lộ trình *" value={form.title} onChange={(event) => onChange({ ...form, title: event.target.value })} placeholder="VD: Giảm mỡ 12 tuần, Tăng cơ giai đoạn 2..." />
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              <Select label="Loại hướng dẫn" value={form.planType} onChange={(event) => onChange({ ...form, planType: event.target.value as FormState['planType'] })}>
                <option value="COMBO">Tập luyện + dinh dưỡng</option>
                <option value="WORKOUT">Chỉ tập luyện</option>
                <option value="DIET">Chỉ dinh dưỡng</option>
              </Select>
              <Input label="Ngày bắt đầu" type="date" value={form.startDate} onChange={(event) => onChange({ ...form, startDate: event.target.value })} />
              <Input label="Ngày kết thúc" type="date" value={form.endDate} onChange={(event) => onChange({ ...form, endDate: event.target.value })} />
            </div>
            <Input label="Mục tiêu chính" value={form.goal} onChange={(event) => onChange({ ...form, goal: event.target.value })} placeholder="VD: giảm mỡ, tăng cơ, cải thiện mobility, phục hồi sau chấn thương nhẹ..." />
            <Textarea
              label="Chi tiết lộ trình / giáo án"
              value={form.planText}
              onChange={(event) => onChange({ ...form, planText: event.target.value })}
              rows={14}
              placeholder="Nhập theo ngày/tuần để học viên và PT dễ theo dõi. Ví dụ: Ngày 1 — Ngực + Tay sau..."
              className="font-medium leading-7"
            />
            <Textarea label="Ghi chú nội bộ cho PT" value={form.note} onChange={(event) => onChange({ ...form, note: event.target.value })} rows={3} placeholder="Lưu ý kỹ thuật, chấn thương, cường độ dự kiến..." />
          </div>
          <aside className="space-y-4">
            <div className="rounded-3xl bg-slate-950 p-5 text-white">
              <p className="text-xs font-bold uppercase tracking-wide text-white/55">Học viên</p>
              <h3 className="mt-2 text-xl font-black">{selectedStudent ? studentName(selectedStudent) : 'Chưa chọn'}</h3>
              <p className="mt-1 text-sm font-semibold text-white/70">{selectedStudent ? `${memberCode(selectedStudent)} · ${selectedStudent.phone}` : 'Chọn học viên để tạo lộ trình.'}</p>
            </div>
            <div className="rounded-3xl border border-blue-100 bg-blue-50 p-5">
              <h3 className="flex items-center gap-2 font-black text-blue-900"><FileText className="h-5 w-5" /> Cách nhập nhanh</h3>
              <ul className="mt-3 space-y-2 text-sm font-semibold leading-6 text-blue-800">
                <li>• Mỗi dòng bắt đầu bằng “Ngày” hoặc “Tuần” sẽ được xem là một mốc tập.</li>
                <li>• Các dòng bắt đầu bằng dấu “-” sẽ được tạo thành bài tập chi tiết.</li>
                <li>• Phần dinh dưỡng/phục hồi được lưu vào ghi chú để PT xem lại.</li>
              </ul>
            </div>
            <div className="rounded-3xl border border-emerald-100 bg-emerald-50 p-5">
              <h3 className="flex items-center gap-2 font-black text-emerald-900"><Utensils className="h-5 w-5" /> Phù hợp vận hành</h3>
              <p className="mt-2 text-sm font-semibold leading-6 text-emerald-800">Lộ trình chỉ tạo cho học viên thuộc PT đang đăng nhập. Dữ liệu được lưu vào hồ sơ học viên, trang tổng quan PT và nhật ký vận hành.</p>
            </div>
          </aside>
        </div>
        <div className="flex justify-end gap-3 border-t border-slate-100 p-6">
          <Button variant="secondary" onClick={onClose}>Hủy</Button>
          <Button onClick={onSubmit} disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu lộ trình'}</Button>
        </div>
      </div>
    </div>
  );
}

function PlanFullModal({ plan, deleting, onClose, onDelete }: { plan: PTWorkoutPlanItem; deleting: boolean; onClose: () => void; onDelete: () => void }) {
  const grouped = groupExercises(plan);
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/55 p-4 backdrop-blur-sm">
      <div className="my-8 w-full max-w-4xl overflow-hidden rounded-[2rem] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-6">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-black text-slate-950"><Dumbbell className="h-6 w-6" /> {plan.title || plan.name}</h2>
            <p className="mt-2 text-sm font-semibold text-slate-500">{plan.memberName} · {plan.memberCode} · {formatDate(plan.startDate)} → {formatDate(plan.endDate)}</p>
          </div>
          <button onClick={onClose} className="rounded-2xl border border-slate-200 p-3 text-slate-500 transition hover:bg-slate-50"><X className="h-5 w-5" /></button>
        </div>
        <div className="max-h-[72vh] space-y-5 overflow-y-auto p-6">
          <Info label="Mục tiêu" value={plan.goal || 'Chưa cập nhật mục tiêu.'} icon={<TargetIcon />} />
          {plan.planText ? (
            <div className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm">
              <p className="mb-3 flex items-center gap-2 text-sm font-black uppercase tracking-wide text-slate-500"><FileText className="h-4 w-4" /> Nội dung lộ trình</p>
              <pre className="whitespace-pre-wrap font-sans text-sm font-semibold leading-7 text-slate-700">{plan.planText}</pre>
            </div>
          ) : null}
          <div className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm">
            <p className="mb-4 flex items-center gap-2 text-sm font-black uppercase tracking-wide text-slate-500"><Dumbbell className="h-4 w-4" /> Bài tập chi tiết</p>
            {grouped.length === 0 ? <p className="text-sm font-semibold text-slate-500">Chưa có bài tập chi tiết.</p> : (
              <div className="space-y-4">
                {grouped.map((group) => (
                  <section key={group.dayIndex} className="rounded-2xl bg-slate-50 p-4">
                    <h3 className="font-black text-slate-900">Ngày {group.dayIndex}</h3>
                    <div className="mt-3 space-y-2">
                      {group.items.map((exercise) => (
                        <div key={exercise.id} className="rounded-xl bg-white p-3 text-sm font-semibold text-slate-700 shadow-sm">
                          <p className="font-black text-slate-900">{exercise.exerciseName}</p>
                          <p className="mt-1 text-xs text-slate-500">{exercise.sets} hiệp · {exercise.reps} · nghỉ {exercise.restSeconds}s {exercise.weight ? `· ${exercise.weight}` : ''}</p>
                          {exercise.note ? <p className="mt-2 text-xs text-slate-500">{exercise.note}</p> : null}
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </div>
          <Info label="Ghi chú PT" value={plan.note || 'Chưa có ghi chú.'} icon={<FileText className="h-4 w-4 text-slate-500" />} />
        </div>
        <div className="flex justify-end gap-3 border-t border-slate-100 p-6">
          <Button variant="secondary" onClick={onClose}>Đóng</Button>
          <Button variant="danger" onClick={onDelete} disabled={deleting}><Trash2 className="h-4 w-4" /> {deleting ? 'Đang xóa...' : 'Xóa lộ trình'}</Button>
        </div>
      </div>
    </div>
  );
}

function groupExercises(plan: PTWorkoutPlanItem) {
  const groups = new Map<number, NonNullable<PTWorkoutPlanItem['exercises']>>();
  (plan.exercises || []).forEach((exercise) => {
    const items = groups.get(exercise.dayIndex) || [];
    items.push(exercise);
    groups.set(exercise.dayIndex, items);
  });
  return Array.from(groups.entries()).map(([dayIndex, items]) => ({ dayIndex, items }));
}

function Info({ label, value, icon }: { label: string; value: string; icon?: ReactNode }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-400">{icon} {label}</p>
      <p className="mt-2 whitespace-pre-wrap text-sm font-bold leading-6 text-slate-800">{value}</p>
    </div>
  );
}

function TargetIcon() {
  return <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-black text-emerald-700">✓</span>;
}
