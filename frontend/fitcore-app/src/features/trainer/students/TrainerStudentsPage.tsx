import { useState } from 'react';
import { CalendarDays, GraduationCap, Dumbbell, HeartHandshake } from 'lucide-react';
import { AppShell, RoleTopNav, PageHeader } from '@/shared/layout';
import { Card, Button, Tabs } from '@/shared/ui';
import { StatusPill, ProgressBar } from '@/shared/widgets';
import { mockMembers } from '@/mocks/members.mock';

const NAV = [
  { key: 'schedule', label: 'Lịch dạy', icon: CalendarDays, route: '/trainer/schedule' },
  { key: 'students', label: 'Học viên', icon: GraduationCap, route: '/trainer/students' },
  { key: 'classes', label: 'Lớp tôi dạy', icon: Dumbbell, route: '/trainer/classes' },
  { key: 'care', label: 'Chăm sóc', icon: HeartHandshake, route: '/trainer/care' },
];

const myStudents = mockMembers.filter(m => m.assignedPT === 'Lê Quốc PT');

type Student = typeof myStudents[number];

const goals = [
  { label: 'Giảm mỡ bụng', progress: 65 },
  { label: 'Tăng sức bền', progress: 40 },
  { label: 'Cải thiện tư thế', progress: 80 },
];

const measurements = [
  { date: '01/05/2026', weight: 72, height: 175, fat: 20 },
  { date: '15/04/2026', weight: 73.5, height: 175, fat: 21 },
  { date: '01/04/2026', weight: 75, height: 175, fat: 22 },
];

function ProfileTab({ student }: { student: Student }) {
  return (
    <div className="space-y-3 text-sm">
      <div className="grid grid-cols-2 gap-3">
        <div><span className="text-xs font-semibold text-slate-500 block">Họ tên</span>{student.name}</div>
        <div><span className="text-xs font-semibold text-slate-500 block">Mã HV</span>{student.code}</div>
        <div><span className="text-xs font-semibold text-slate-500 block">Email</span>{student.email}</div>
        <div><span className="text-xs font-semibold text-slate-500 block">SĐT</span>{student.phone}</div>
        <div><span className="text-xs font-semibold text-slate-500 block">Ngày sinh</span>{student.dob}</div>
        <div><span className="text-xs font-semibold text-slate-500 block">Giới tính</span>{student.gender}</div>
      </div>
      <div className="pt-2 border-t border-slate-100">
        <span className="text-xs font-semibold text-slate-500 block mb-1">Mục tiêu</span>
        <p className="text-slate-700">Cải thiện thể lực tổng thể, giảm mỡ cơ thể</p>
      </div>
      {student.note && (
        <div>
          <span className="text-xs font-semibold text-slate-500 block mb-1">Ghi chú</span>
          <p className="text-slate-700 bg-slate-50 rounded-xl p-3">{student.note}</p>
        </div>
      )}
    </div>
  );
}

function ProgressTab() {
  return (
    <div className="space-y-4">
      <p className="text-sm font-semibold text-slate-600">Mục tiêu lộ trình</p>
      {goals.map(g => (
        <div key={g.label}>
          <ProgressBar used={g.progress} total={100} label={`${g.label} (${g.progress}%)`} />
        </div>
      ))}
    </div>
  );
}

function MetricsTab() {
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [fat, setFat] = useState('');
  const [saved, setSaved] = useState(false);
  function handleSave() { setSaved(true); setTimeout(() => setSaved(false), 2000); }
  return (
    <div className="space-y-4">
      {saved && <div className="rounded-xl bg-emerald-100 border border-emerald-200 px-4 py-2 text-emerald-800 font-semibold text-sm">Đã lưu chỉ số.</div>}
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="text-xs font-semibold text-slate-500 block mb-1">Cân nặng (kg)</label>
          <input type="number" value={weight} onChange={e => setWeight(e.target.value)} placeholder="72" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400" />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-500 block mb-1">Chiều cao (cm)</label>
          <input type="number" value={height} onChange={e => setHeight(e.target.value)} placeholder="175" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400" />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-500 block mb-1">% Mỡ cơ thể</label>
          <input type="number" value={fat} onChange={e => setFat(e.target.value)} placeholder="20" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400" />
        </div>
      </div>
      <Button size="sm" onClick={handleSave}>Lưu chỉ số</Button>
      <table className="w-full text-sm border-t border-slate-100 pt-3">
        <thead><tr className="text-xs text-slate-500 border-b border-slate-100">
          <th className="py-2 text-left">Ngày đo</th>
          <th className="py-2 text-left">Cân nặng</th>
          <th className="py-2 text-left">Chiều cao</th>
          <th className="py-2 text-left">% Mỡ</th>
        </tr></thead>
        <tbody>
          {measurements.map((m, i) => (
            <tr key={i} className="border-b border-slate-50">
              <td className="py-2 text-slate-600">{m.date}</td>
              <td className="py-2 text-slate-700 font-semibold">{m.weight} kg</td>
              <td className="py-2 text-slate-700">{m.height} cm</td>
              <td className="py-2 text-slate-700">{m.fat}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function TrainerStudentsPage() {
  const [selected, setSelected] = useState<Student | null>(myStudents[0] ?? null);

  return (
    <AppShell nav={<RoleTopNav active="students" items={NAV} />}>
      <PageHeader title="Học viên của tôi" />
      <div className="grid grid-cols-5 gap-6">
        {/* Student list */}
        <div className="col-span-2 space-y-3">
          {myStudents.map(s => {
            const ptSessions = s.benefits.find(b => b.type === 'PT_SESSION');
            const remaining = ptSessions ? ptSessions.total - ptSessions.used : 0;
            return (
              <button key={s.id} onClick={() => setSelected(s)}
                className={`w-full rounded-xl border p-4 text-left transition-all ${selected?.id === s.id ? 'border-indigo-400 bg-indigo-50 ring-2 ring-indigo-200' : 'border-slate-200 bg-white hover:border-indigo-300'}`}>
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 font-bold text-sm">
                    {s.name.split(' ').pop()?.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-slate-800 truncate">{s.name}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{s.packageName}</p>
                    <div className="flex items-center justify-between mt-2">
                      <StatusPill status={s.status} />
                      <span className="text-xs text-slate-500">Còn {remaining} buổi</span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Student detail */}
        <div className="col-span-3">
          {selected ? (
            <Card className="p-5">
              <div className="flex items-center gap-3 mb-5 pb-4 border-b border-slate-100">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 font-bold text-lg">
                  {selected.name.split(' ').pop()?.charAt(0)}
                </div>
                <div>
                  <p className="font-black text-slate-900 text-lg">{selected.name}</p>
                  <p className="text-sm text-slate-500">{selected.code}</p>
                </div>
              </div>
              <Tabs
                tabs={[
                  { key: 'profile', label: 'Hồ sơ', content: <ProfileTab student={selected} /> },
                  { key: 'progress', label: 'Lộ trình', content: <ProgressTab /> },
                  { key: 'metrics', label: 'Chỉ số cơ thể', content: <MetricsTab /> },
                ]}
              />
            </Card>
          ) : (
            <Card className="p-5 h-full flex items-center justify-center text-slate-400">
              Chọn học viên để xem chi tiết
            </Card>
          )}
        </div>
      </div>
    </AppShell>
  );
}
