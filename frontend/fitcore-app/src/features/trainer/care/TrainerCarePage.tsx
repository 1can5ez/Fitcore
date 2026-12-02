import { useState } from 'react';
import { CalendarDays, GraduationCap, Dumbbell, HeartHandshake } from 'lucide-react';
import { AppShell, RoleTopNav, PageHeader } from '@/shared/layout';
import { Card, Button, Modal, EmptyState } from '@/shared/ui';
import { KpiCard, StatusPill } from '@/shared/widgets';


const NAV = [
  { key: 'schedule', label: 'Lịch dạy', icon: CalendarDays, route: '/trainer/schedule' },
  { key: 'students', label: 'Học viên', icon: GraduationCap, route: '/trainer/students' },
  { key: 'classes', label: 'Lớp tôi dạy', icon: Dumbbell, route: '/trainer/classes' },
  { key: 'care', label: 'Chăm sóc', icon: HeartHandshake, route: '/trainer/care' },
];

type Ticket = {
  id: number;
  student: string;
  reason: string;
  date: string;
  status: 'NEW' | 'IN_PROGRESS';
};

const tickets: Ticket[] = [
  { id: 1, student: 'Nguyễn Văn An', reason: 'Ít đến tập trong 2 tuần', date: '20/05/2026', status: 'NEW' },
  { id: 2, student: 'Hoàng Đức Duy', reason: 'Gói sắp hết hạn', date: '19/05/2026', status: 'IN_PROGRESS' },
  { id: 3, student: 'Trần Thị Bích Ngọc', reason: 'Chưa đặt lịch buổi tập mới', date: '18/05/2026', status: 'NEW' },
  { id: 4, student: 'Nguyễn Hoàng Tuấn', reason: 'Phản hồi sau buổi tập cuối', date: '17/05/2026', status: 'IN_PROGRESS' },
];

export function TrainerCarePage() {
  const [activeTicket, setActiveTicket] = useState<Ticket | null>(null);
  const [result, setResult] = useState('');
  const [saved, setSaved] = useState<number | null>(null);

  function handleSave() {
    if (activeTicket) {
      setSaved(activeTicket.id);
      setActiveTicket(null);
      setResult('');
      setTimeout(() => setSaved(null), 2500);
    }
  }

  return (
    <AppShell nav={<RoleTopNav active="care" items={NAV} />}>
      <PageHeader title="Chăm sóc học viên" />

      <div className="grid grid-cols-3 gap-4 mb-6">
        <KpiCard label="Cần liên hệ" value={2} icon={HeartHandshake} tone="red" />
        <KpiCard label="Đang theo dõi" value={3} icon={HeartHandshake} tone="amber" />
        <KpiCard label="Hoàn thành tháng" value={5} icon={HeartHandshake} tone="green" />
      </div>

      {saved !== null && (
        <div className="mb-4 rounded-xl bg-emerald-100 border border-emerald-200 px-4 py-3 text-emerald-800 font-semibold text-sm">
          Đã cập nhật kết quả liên hệ thành công.
        </div>
      )}

      {tickets.length === 0 ? (
        <EmptyState title="Không có học viên cần chăm sóc" description="Tất cả học viên đang tập luyện đều đặn." />
      ) : (
        <Card>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs text-slate-500">
                <th className="px-5 py-2.5 text-left">Học viên</th>
                <th className="px-4 py-2.5 text-left">Lý do</th>
                <th className="px-4 py-2.5 text-left">Ngày ghi nhận</th>
                <th className="px-4 py-2.5 text-left">Trạng thái</th>
                <th className="px-4 py-2.5 text-left"></th>
              </tr>
            </thead>
            <tbody>
              {tickets.map(t => (
                <tr key={t.id} className="border-b border-slate-50 hover:bg-slate-50">
                  <td className="px-5 py-3 font-semibold text-slate-800">{t.student}</td>
                  <td className="px-4 py-3 text-slate-600">{t.reason}</td>
                  <td className="px-4 py-3 text-slate-500">{t.date}</td>
                  <td className="px-4 py-3"><StatusPill status={t.status} /></td>
                  <td className="px-4 py-3">
                    <Button size="sm" variant="secondary" onClick={() => { setActiveTicket(t); setResult(''); }}>
                      Cập nhật
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Modal
        open={!!activeTicket}
        onClose={() => setActiveTicket(null)}
        title="Cập nhật kết quả liên hệ"
        footer={
          <div className="flex gap-2 justify-end">
            <Button variant="secondary" onClick={() => setActiveTicket(null)}>Hủy</Button>
            <Button disabled={!result.trim()} onClick={handleSave}>Lưu</Button>
          </div>
        }
      >
        {activeTicket && (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 p-3 text-sm">
              <p className="font-semibold text-slate-800">{activeTicket.student}</p>
              <p className="text-slate-500 mt-1">{activeTicket.reason}</p>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 block mb-1">
                Kết quả liên hệ <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={3}
                value={result}
                onChange={e => setResult(e.target.value)}
                placeholder="Mô tả kết quả sau khi liên hệ với học viên..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20 resize-none"
              />
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
