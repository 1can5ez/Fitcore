import { useState } from 'react';
import { CalendarDays, GraduationCap, Dumbbell, HeartHandshake } from 'lucide-react';
import { AppShell, RoleTopNav, PageHeader } from '@/shared/layout';
import { Card, Button, EmptyState } from '@/shared/ui';
import { StatusPill } from '@/shared/widgets';

const NAV = [
  { key: 'schedule', label: 'Lịch dạy', icon: CalendarDays, route: '/trainer/schedule' },
  { key: 'students', label: 'Học viên', icon: GraduationCap, route: '/trainer/students' },
  { key: 'classes', label: 'Lớp tôi dạy', icon: Dumbbell, route: '/trainer/classes' },
  { key: 'care', label: 'Chăm sóc', icon: HeartHandshake, route: '/trainer/care' },
];

const sessions = [
  { id: '1', time: '07:00', type: 'Buổi tập với HLV', student: 'Nguyễn Văn An', status: 'COMPLETED' },
  { id: '2', time: '08:30', type: 'Buổi lớp nhóm', student: 'Lớp Yoga Sáng (12 người)', status: 'COMPLETED' },
  { id: '3', time: '10:00', type: 'Buổi tập với HLV', student: 'Nguyễn Hoàng Tuấn', status: 'BOOKED' },
  { id: '4', time: '15:00', type: 'Buổi tập với HLV', student: 'Trần Thị Bích Ngọc', status: 'BOOKED' },
  { id: '5', time: '18:30', type: 'Buổi lớp nhóm', student: 'Lớp Zumba Tối (8 người)', status: 'BOOKED' },
];

const todos = [
  'Gửi kế hoạch tập tuần tới cho Nguyễn Văn An trước 17:00',
  'Kiểm tra chỉ số cơ thể của Trần Thị Bích Ngọc sau buổi 15:00',
  'Xác nhận lịch đặt lại cho Nguyễn Hoàng Tuấn vào thứ Sáu',
];

type Session = typeof sessions[number];

const miniStats = [
  { label: 'Buổi PT hôm nay', value: 3, color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { label: 'Lớp nhóm', value: 2, color: 'bg-purple-50 text-purple-700 border-purple-200' },
  { label: 'Học viên đang dạy', value: 8, color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { label: 'Buổi tuần này', value: 12, color: 'bg-blue-50 text-blue-700 border-blue-200' },
  { label: 'Đã hoàn thành', value: 2, color: 'bg-amber-50 text-amber-700 border-amber-200' },
];

export function TrainerSchedulePage() {
  const [selected, setSelected] = useState<Session | null>(null);
  const [content, setContent] = useState('');
  const [note, setNote] = useState('');
  const [savedId, setSavedId] = useState<string | null>(null);

  function handleSave() {
    if (selected) {
      setSavedId(selected.id);
      setTimeout(() => setSavedId(null), 2500);
    }
  }

  return (
    <AppShell nav={<RoleTopNav active="schedule" items={NAV} />}>
      <PageHeader title="Lịch dạy hôm nay — Thứ Tư, 21/05/2026" />

      <div className="flex gap-3 mb-6 flex-wrap">
        {miniStats.map(s => (
          <div key={s.label} className={`rounded-xl border px-4 py-3 text-center ${s.color}`}>
            <p className="text-xl font-black">{s.value}</p>
            <p className="text-xs font-semibold mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-5 gap-6 mb-6">
        {/* Session list */}
        <div className="col-span-2 space-y-3">
          {sessions.map(s => (
            <button key={s.id} onClick={() => setSelected(s)}
              className={`w-full rounded-xl border p-4 text-left transition-all ${selected?.id === s.id ? 'border-indigo-400 bg-indigo-50 ring-2 ring-indigo-200' : 'border-slate-200 bg-white hover:border-indigo-300'}`}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-lg font-black text-slate-800">{s.time}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{s.type}</p>
                  <p className="text-sm font-semibold text-slate-700 mt-1">{s.student}</p>
                </div>
                <StatusPill status={s.status} />
              </div>
            </button>
          ))}
        </div>

        {/* Session detail */}
        <div className="col-span-3">
          <Card className="p-5 h-full">
            {!selected ? (
              <EmptyState title="Chọn buổi để ghi nhận" description="Nhấn vào một buổi tập bên trái để xem chi tiết và ghi lại kết quả." />
            ) : (
              <div>
                {savedId === selected.id && (
                  <div className="mb-3 rounded-xl bg-emerald-100 border border-emerald-200 px-4 py-2 text-emerald-800 font-semibold text-sm">
                    Đã lưu ghi nhận thành công.
                  </div>
                )}
                <div className="mb-5 pb-4 border-b border-slate-100">
                  <p className="text-2xl font-black text-slate-800">{selected.time}</p>
                  <p className="text-sm text-slate-500">{selected.type} · {selected.student}</p>
                  <div className="mt-2"><StatusPill status={selected.status} /></div>
                </div>
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Nội dung buổi tập</label>
                    <textarea rows={3} value={content} onChange={e => setContent(e.target.value)}
                      placeholder="Mô tả nội dung và bài tập đã thực hiện..."
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20 resize-none" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Ghi chú về học viên</label>
                    <textarea rows={2} value={note} onChange={e => setNote(e.target.value)}
                      placeholder="Nhận xét về thể lực, tiến độ, cần chú ý..."
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20 resize-none" />
                  </div>
                  <Button className="w-full" onClick={handleSave}>Lưu ghi nhận</Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>

      <Card className="p-5">
        <h3 className="font-bold text-slate-800 mb-3">Việc cần làm hôm nay</h3>
        <ul className="space-y-2">
          {todos.map((t, i) => (
            <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">{i + 1}</span>
              {t}
            </li>
          ))}
        </ul>
      </Card>
    </AppShell>
  );
}
