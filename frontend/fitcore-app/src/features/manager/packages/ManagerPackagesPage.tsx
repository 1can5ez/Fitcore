import { useState } from 'react';
import { BarChart3, Users, Package, Settings2, Heart } from 'lucide-react';
import { AppShell } from '@/shared/layout/AppShell';
import { RoleTopNav } from '@/shared/layout/RoleTopNav';
import { PageHeader } from '@/shared/layout/PageHeader';
import { Card, Button, Tabs, Badge, Modal } from '@/shared/ui';
import { StatusPill } from '@/shared/widgets';
import { formatCurrency } from '@/shared/lib/format';
import { benefitLabel } from '@/shared/lib/labels';
import { mockPlans } from '@/mocks/plans.mock';

const NAV = [
  { key: 'overview', label: 'Tổng quan', icon: BarChart3, route: '/manager/overview' },
  { key: 'members', label: 'Hội viên', icon: Users, route: '/manager/members' },
  { key: 'packages', label: 'Gói tập & Lớp học', icon: Package, route: '/manager/packages' },
  { key: 'operations', label: 'Vận hành', icon: Settings2, route: '/manager/operations' },
  { key: 'care', label: 'Chăm sóc', icon: Heart, route: '/manager/care' },
];

type ClassSlot = { name: string; time: string; instructor: string; enrolled: number; capacity: number; waitlist: string[] };
type ScheduleMap = { [day: string]: ClassSlot[] };

const SCHEDULE: ScheduleMap = {
  'Thứ 2': [{ name: 'Yoga', time: '07:00', instructor: 'Trần Hoa', enrolled: 20, capacity: 20, waitlist: ['Lê Tuấn A.', 'Mai Thị L.', 'Phạm M.C.'] }],
  'Thứ 3': [{ name: 'Zumba', time: '18:00', instructor: 'Nguyễn Linh', enrolled: 18, capacity: 20, waitlist: [] }],
  'Thứ 4': [{ name: 'Yoga', time: '07:00', instructor: 'Trần Hoa', enrolled: 20, capacity: 20, waitlist: ['Lê Tuấn A.', 'Mai Thị L.', 'Phạm M.C.'] }],
  'Thứ 5': [{ name: 'Zumba', time: '18:00', instructor: 'Nguyễn Linh', enrolled: 18, capacity: 20, waitlist: [] }],
  'Thứ 6': [{ name: 'Yoga', time: '07:00', instructor: 'Trần Hoa', enrolled: 20, capacity: 20, waitlist: ['Lê Tuấn A.', 'Mai Thị L.', 'Phạm M.C.'] }],
  'Thứ 7': [{ name: 'Boxing', time: '08:00', instructor: 'Hoàng Minh', enrolled: 15, capacity: 20, waitlist: [] }],
  'CN': [],
};
const DAYS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'CN'];
const CLASS_COLORS: Record<string, string> = {
  Yoga: 'bg-violet-100 text-violet-700 border border-violet-200',
  Zumba: 'bg-pink-100 text-pink-700 border border-pink-200',
  Boxing: 'bg-orange-100 text-orange-700 border border-orange-200',
};

export function ManagerPackagesPage() {
  const [activeClass, setActiveClass] = useState<ClassSlot | null>(null);

  const planGrid = (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {mockPlans.map(plan => (
        <Card key={plan.id} className="p-5 flex flex-col gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-bold text-slate-900">{plan.name}</p>
              <p className="text-xl font-black text-indigo-600 mt-1">{formatCurrency(plan.price)}</p>
            </div>
            <StatusPill status={plan.status} />
          </div>
          <p className="text-xs text-slate-500">{plan.durationDays} ngày</p>
          <ul className="flex flex-col gap-1">
            {plan.benefits.map((b, i) => (
              <li key={i} className="text-sm text-slate-700 flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 shrink-0" />
                {b.qty} lần {benefitLabel[b.type] ?? b.type}
              </li>
            ))}
          </ul>
          <Badge className="bg-slate-100 text-slate-600 w-fit">{plan.activeMembers} hội viên đang dùng</Badge>
          <div className="flex gap-2 mt-auto pt-2 border-t border-slate-100">
            <Button variant="secondary" size="sm" className="flex-1">Sửa</Button>
            <Button variant="ghost" size="sm" className="flex-1">Xem hội viên</Button>
          </div>
        </Card>
      ))}
    </div>
  );

  const classGrid = (
    <div className="overflow-x-auto">
      <div className="grid min-w-[700px]" style={{ gridTemplateColumns: `repeat(${DAYS.length}, 1fr)` }}>
        {DAYS.map(day => (
          <div key={day} className="text-center text-xs font-bold text-slate-500 uppercase tracking-wide py-2 border-b border-slate-200">{day}</div>
        ))}
        {DAYS.map(day => (
          <div key={day} className="min-h-[120px] p-2 border-r last:border-r-0 border-slate-100">
            {(SCHEDULE[day] ?? []).map((cls, i) => (
              <button key={i} onClick={() => setActiveClass(cls)}
                className={`w-full rounded-lg px-2 py-1.5 text-left text-xs font-semibold mb-1 hover:opacity-80 transition ${CLASS_COLORS[cls.name] ?? 'bg-slate-100 text-slate-700'}`}>
                <p>{cls.name}</p>
                <p className="text-xs font-normal opacity-70">{cls.time}</p>
                <p className="text-xs font-normal opacity-70">{cls.enrolled}/{cls.capacity}</p>
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <AppShell nav={<RoleTopNav active="packages" items={NAV} />}>
      <PageHeader title="Gói tập & Lớp học" />
      <Tabs defaultKey="plans" tabs={[
        { key: 'plans', label: 'Gói tập', content: planGrid },
        { key: 'classes', label: 'Lớp nhóm', content: <Card className="p-4">{classGrid}</Card> },
      ]} />

      <Modal open={!!activeClass} onClose={() => setActiveClass(null)}
        title={activeClass ? `${activeClass.name} - ${activeClass.time}` : ''}
        footer={<Button onClick={() => setActiveClass(null)}>Đóng</Button>}>
        {activeClass && (
          <div className="flex flex-col gap-3 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-400">Giảng viên</p>
                <p className="font-semibold text-slate-800 mt-1">{activeClass.instructor}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-400">Sĩ số</p>
                <p className={`font-semibold mt-1 ${activeClass.enrolled >= activeClass.capacity ? 'text-red-600' : 'text-slate-800'}`}>
                  {activeClass.enrolled}/{activeClass.capacity}
                  {activeClass.enrolled >= activeClass.capacity && ' (Hết chỗ)'}
                </p>
              </div>
            </div>
            {activeClass.waitlist.length > 0 && (
              <div>
                <p className="font-semibold text-slate-700 mb-2">Danh sách chờ ({activeClass.waitlist.length} người)</p>
                {activeClass.waitlist.map((name, i) => (
                  <div key={i} className="flex items-center gap-2 py-1.5 border-b border-slate-100 last:border-0">
                    <span className="h-2 w-2 rounded-full bg-amber-400" />
                    <span className="text-slate-700">{name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
