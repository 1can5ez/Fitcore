import { useState } from 'react';
import { CalendarDays, GraduationCap, Dumbbell, HeartHandshake } from 'lucide-react';
import { AppShell, RoleTopNav, PageHeader } from '@/shared/layout';
import { Button, Modal } from '@/shared/ui';

const NAV = [
  { key: 'schedule', label: 'Lịch dạy', icon: CalendarDays, route: '/trainer/schedule' },
  { key: 'students', label: 'Học viên', icon: GraduationCap, route: '/trainer/students' },
  { key: 'classes', label: 'Lớp tôi dạy', icon: Dumbbell, route: '/trainer/classes' },
  { key: 'care', label: 'Chăm sóc', icon: HeartHandshake, route: '/trainer/care' },
];

const DAYS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
const DAY_KEYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

type ClassItem = { name: string; time: string; day: string; capacity: number; booked: number };

const myClasses: ClassItem[] = [
  { name: 'Yoga sáng', time: '07:00', day: 'Mon', capacity: 20, booked: 12 },
  { name: 'Yoga sáng', time: '07:00', day: 'Wed', capacity: 20, booked: 12 },
  { name: 'Yoga sáng', time: '07:00', day: 'Fri', capacity: 20, booked: 12 },
  { name: 'Zumba tối', time: '18:00', day: 'Tue', capacity: 20, booked: 8 },
  { name: 'Zumba tối', time: '18:00', day: 'Thu', capacity: 20, booked: 8 },
];

const attendees = [
  'Nguyễn Văn An', 'Trần Thị Bích Ngọc', 'Lê Tuấn Anh', 'Mai Thị Lan',
  'Hoàng Đức Duy', 'Nguyễn Hoàng Tuấn', 'Phạm Minh Châu', 'Võ Thanh Hà',
  'Lê Quang Huy', 'Bùi Minh Khoa', 'Ngô Thị Phương', 'Đặng Tiến Sỹ',
];

export function TrainerClassesPage() {
  const [selectedClass, setSelectedClass] = useState<ClassItem | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  function toggleCheck(name: string) {
    setChecked(prev => ({ ...prev, [name]: !prev[name] }));
  }

  return (
    <AppShell nav={<RoleTopNav active="classes" items={NAV} />}>
      <PageHeader title="Lớp tôi dạy" />

      <div className="grid grid-cols-7 gap-3">
        {DAY_KEYS.map((day, i) => {
          const dayClasses = myClasses.filter(c => c.day === day);
          return (
            <div key={day} className="min-w-0">
              <div className="mb-2 rounded-xl bg-slate-100 px-2 py-1.5 text-center">
                <p className="text-xs font-bold text-slate-600">{DAYS[i]}</p>
              </div>
              {dayClasses.length === 0 ? (
                <div className="rounded-xl border-2 border-dashed border-slate-200 p-3 text-center">
                  <p className="text-xs text-slate-300">—</p>
                </div>
              ) : (
                dayClasses.map(cls => (
                  <button key={cls.name + cls.time + day} onClick={() => setSelectedClass(cls)}
                    className="w-full rounded-xl border border-indigo-200 bg-indigo-50 p-2 text-left hover:border-indigo-400 hover:bg-indigo-100 transition-colors mb-2">
                    <p className="text-xs font-bold text-indigo-800">{cls.name}</p>
                    <p className="text-xs text-indigo-600 mt-0.5">{cls.time}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{cls.booked}/{cls.capacity}</p>
                  </button>
                ))
              )}
            </div>
          );
        })}
      </div>

      <Modal
        open={!!selectedClass}
        onClose={() => setSelectedClass(null)}
        title={selectedClass ? `${selectedClass.name} — ${selectedClass.time}` : ''}
        footer={
          <div className="flex gap-2 justify-end">
            <Button variant="secondary" onClick={() => setSelectedClass(null)}>Hủy</Button>
            <Button onClick={() => setSelectedClass(null)}>Lưu điểm danh</Button>
          </div>
        }
      >
        {selectedClass && (
          <div>
            <div className="grid grid-cols-2 gap-3 mb-4 text-sm">
              <div><span className="text-xs font-semibold text-slate-500 block">HLV phụ trách</span>Lê Quốc PT</div>
              <div><span className="text-xs font-semibold text-slate-500 block">Sĩ số</span>{selectedClass.booked}/{selectedClass.capacity} chỗ</div>
            </div>
            <p className="text-xs font-semibold text-slate-500 mb-2">Danh sách học viên</p>
            <div className="space-y-1 max-h-64 overflow-y-auto">
              {attendees.slice(0, selectedClass.booked).map(name => (
                <label key={name} className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-slate-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!checked[name]}
                    onChange={() => toggleCheck(name)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  <span className="text-sm text-slate-700">{name}</span>
                </label>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
