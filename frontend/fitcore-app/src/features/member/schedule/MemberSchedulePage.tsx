import { useState } from 'react';
import { Home, QrCode, UserCircle, CalendarDays } from 'lucide-react';
import { AppShell } from '@/shared/layout/AppShell';
import { RoleTopNav } from '@/shared/layout/RoleTopNav';
import { PageHeader } from '@/shared/layout/PageHeader';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Modal } from '@/shared/ui/Modal';
import { StatusPill } from '@/shared/widgets/StatusPill';
import { ROUTES } from '@/shared/config/routes';

const NAV = [
  { key: 'home', label: 'Trang chủ', icon: Home, route: ROUTES.MEMBER_HOME },
  { key: 'qr', label: 'QR Check-in', icon: QrCode, route: ROUTES.MEMBER_QR },
  { key: 'profile', label: 'Hồ sơ của tôi', icon: UserCircle, route: ROUTES.MEMBER_PROFILE },
  { key: 'schedule', label: 'Lịch tập', icon: CalendarDays, route: ROUTES.MEMBER_SCHEDULE },
];

const WEEK = [
  { short: 'T2', date: 19, sessions: [] },
  { short: 'T3', date: 20, sessions: [] },
  { short: 'T4', date: 21, sessions: ['PT 10:00', 'Yoga 18:30'], isToday: true },
  { short: 'T5', date: 22, sessions: ['PT 10:00'] },
  { short: 'T6', date: 23, sessions: [] },
  { short: 'T7', date: 24, sessions: ['Yoga 09:00'] },
  { short: 'CN', date: 25, sessions: [] },
];

const upcoming = [
  { id: 1, date: '21/05', time: '10:00', type: 'Buổi tập với HLV', instructor: 'HLV Lê Quốc PT' },
  { id: 2, date: '21/05', time: '18:30', type: 'Buổi lớp nhóm', instructor: 'Lớp Yoga tối' },
  { id: 3, date: '22/05', time: '10:00', type: 'Buổi tập với HLV', instructor: 'HLV Lê Quốc PT' },
  { id: 4, date: '24/05', time: '09:00', type: 'Buổi lớp nhóm', instructor: 'Lớp Yoga sáng' },
  { id: 5, date: '28/05', time: '10:00', type: 'Buổi tập với HLV', instructor: 'HLV Lê Quốc PT' },
];

const checkinHistory = [
  { date: '20/05/2026', day: 'Thứ Tư', time: '06:45', type: 'Vào phòng tập', status: 'COMPLETED' },
  { date: '19/05/2026', day: 'Thứ Ba', time: '10:00', type: 'Buổi tập với HLV', status: 'COMPLETED' },
  { date: '18/05/2026', day: 'Thứ Hai', time: '18:30', type: 'Buổi lớp nhóm', status: 'COMPLETED' },
  { date: '17/05/2026', day: 'Chủ Nhật', time: '07:00', type: 'Vào phòng tập', status: 'COMPLETED' },
  { date: '16/05/2026', day: 'Thứ Bảy', time: '09:00', type: 'Buổi lớp nhóm', status: 'COMPLETED' },
  { date: '15/05/2026', day: 'Thứ Sáu', time: '10:00', type: 'Buổi tập với HLV', status: 'COMPLETED' },
  { date: '14/05/2026', day: 'Thứ Năm', time: '06:30', type: 'Vào phòng tập', status: 'COMPLETED' },
  { date: '13/05/2026', day: 'Thứ Tư', time: '10:00', type: 'Buổi tập với HLV', status: 'COMPLETED' },
  { date: '11/05/2026', day: 'Thứ Hai', time: '18:30', type: 'Buổi lớp nhóm', status: 'COMPLETED' },
  { date: '10/05/2026', day: 'Chủ Nhật', time: '07:15', type: 'Vào phòng tập', status: 'COMPLETED' },
];

const TIME_SLOTS = ['08:00', '09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00', '18:00', '18:30', '19:00'];

export function MemberSchedulePage() {
  const [bookOpen, setBookOpen] = useState(false);
  const [bookType, setBookType] = useState<'pt' | 'group'>('pt');
  const [bookDate, setBookDate] = useState('');
  const [bookTime, setBookTime] = useState('');
  const [bookNote, setBookNote] = useState('');

  return (
    <AppShell nav={<RoleTopNav active="schedule" items={NAV} />}>
      <PageHeader
        title="Lịch tập của tôi"
        actions={
          <Button variant="primary" size="md" onClick={() => setBookOpen(true)}>
            Đặt lịch mới
          </Button>
        }
      />

      {/* Week mini calendar */}
      <Card className="mb-6 p-5">
        <p className="mb-4 text-sm font-bold text-slate-800">Tuần này (19–25/05/2026)</p>
        <div className="grid grid-cols-7 gap-1">
          {WEEK.map(day => (
            <div key={day.short} className={`flex flex-col items-center rounded-xl p-2 ${day.isToday ? 'bg-indigo-600 text-white' : 'bg-slate-50'}`}>
              <span className={`text-xs font-semibold ${day.isToday ? 'text-indigo-100' : 'text-slate-500'}`}>{day.short}</span>
              <span className={`mt-0.5 text-base font-black ${day.isToday ? 'text-white' : 'text-slate-800'}`}>{day.date}</span>
              <div className="mt-1 flex flex-col gap-0.5 w-full">
                {day.sessions.map((s, i) => (
                  <span key={i} className={`text-center rounded px-0.5 text-[9px] font-semibold leading-tight ${day.isToday ? 'bg-white/20 text-white' : 'bg-indigo-100 text-indigo-700'}`}>
                    {s}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Upcoming sessions */}
      <Card className="mb-6 p-5">
        <p className="mb-4 text-sm font-bold text-slate-800">Lịch sắp tới</p>
        <div className="flex flex-col gap-3">
          {upcoming.map(s => (
            <div key={s.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-slate-800">{s.type}</p>
                <p className="text-xs text-slate-500">{s.date} lúc {s.time} · {s.instructor}</p>
              </div>
              <Button variant="ghost" size="sm" className="text-rose-600 hover:bg-rose-50 shrink-0">Hủy</Button>
            </div>
          ))}
        </div>
      </Card>

      {/* Check-in history */}
      <Card className="p-5">
        <p className="mb-4 text-sm font-bold text-slate-800">Lịch sử check-in (20 gần nhất)</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs text-slate-500">
                <th className="pb-2 text-left font-medium">Ngày</th>
                <th className="pb-2 text-left font-medium">Thứ</th>
                <th className="pb-2 text-left font-medium">Giờ vào</th>
                <th className="pb-2 text-left font-medium">Loại</th>
                <th className="pb-2 text-right font-medium">Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {checkinHistory.map((r, i) => (
                <tr key={i} className="border-b border-slate-50 last:border-0">
                  <td className="py-2 text-slate-600 whitespace-nowrap">{r.date}</td>
                  <td className="py-2 text-slate-500 whitespace-nowrap">{r.day}</td>
                  <td className="py-2 font-medium text-slate-800">{r.time}</td>
                  <td className="py-2 text-slate-700">{r.type}</td>
                  <td className="py-2 text-right"><StatusPill status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Book modal */}
      <Modal
        open={bookOpen}
        onClose={() => setBookOpen(false)}
        title="Đặt lịch mới"
        footer={
          <Button variant="primary" size="md" className="w-full" onClick={() => setBookOpen(false)}>
            Xác nhận đặt lịch
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          <div>
            <p className="mb-2 text-sm font-semibold text-slate-700">Loại buổi tập</p>
            <div className="flex gap-3">
              {(['pt', 'group'] as const).map(t => (
                <label key={t} className="flex cursor-pointer items-center gap-2 text-sm">
                  <input type="radio" name="bookType" value={t} checked={bookType === t} onChange={() => setBookType(t)} className="accent-indigo-600" />
                  <span>{t === 'pt' ? 'Buổi tập với HLV' : 'Buổi lớp nhóm'}</span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700">Ngày</label>
            <input
              type="date"
              value={bookDate}
              onChange={e => setBookDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700">Giờ</label>
            <select
              value={bookTime}
              onChange={e => setBookTime(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="">Chọn khung giờ</option>
              {TIME_SLOTS.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-700">Ghi chú</label>
            <input
              type="text"
              placeholder="VD: muốn tập phần vai và lưng..."
              value={bookNote}
              onChange={e => setBookNote(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
