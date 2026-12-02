import { useState } from 'react';
import { BarChart3, Users, Package, Settings2, Heart, LogIn, XCircle, BookOpen, Dumbbell } from 'lucide-react';
import { AppShell } from '@/shared/layout/AppShell';
import { RoleTopNav } from '@/shared/layout/RoleTopNav';
import { PageHeader } from '@/shared/layout/PageHeader';
import { Card, Button, Tabs } from '@/shared/ui';
import { KpiCard, StatusPill, DetailDrawer, Timeline } from '@/shared/widgets';
import { formatCurrency } from '@/shared/lib/format';

const NAV = [
  { key: 'overview', label: 'Tổng quan', icon: BarChart3, route: '/manager/overview' },
  { key: 'members', label: 'Hội viên', icon: Users, route: '/manager/members' },
  { key: 'packages', label: 'Gói tập & Lớp học', icon: Package, route: '/manager/packages' },
  { key: 'operations', label: 'Vận hành', icon: Settings2, route: '/manager/operations' },
  { key: 'care', label: 'Chăm sóc', icon: Heart, route: '/manager/care' },
];

const CHECKINS = [
  { name: 'Nguyễn Văn An', time: '07:15', type: 'Vào phòng tập', status: 'COMPLETED' },
  { name: 'Lê Tuấn Anh', time: '07:30', type: 'Buổi tập với HLV', status: 'COMPLETED' },
  { name: 'Trần Nhật Minh', time: '07:45', type: 'Vào phòng tập', status: 'REJECTED' },
  { name: 'Mai Thị Lan', time: '08:00', type: 'Buổi lớp nhóm', status: 'COMPLETED' },
  { name: 'Hoàng Đức Duy', time: '08:10', type: 'Vào phòng tập', status: 'REJECTED' },
  { name: 'Nguyễn Hoàng Tuấn', time: '08:25', type: 'Buổi tập với HLV', status: 'COMPLETED' },
  { name: 'Võ Thanh Hà', time: '09:00', type: 'Buổi lớp nhóm', status: 'COMPLETED' },
  { name: 'Trần Thị Bích Ngọc', time: '09:15', type: 'Vào phòng tập', status: 'COMPLETED' },
  { name: 'Lê Quang Huy', time: '09:40', type: 'Buổi tập với HLV', status: 'COMPLETED' },
  { name: 'Phạm Minh Châu', time: '10:00', type: 'Buổi lớp nhóm', status: 'REJECTED' },
];

type Shift = { id: string; name: string; receptionist: string; open: string; close: string; expected: number; actual: number; status: string };
const SHIFTS: Shift[] = [
  { id: 'S1', name: 'Ca A - Sáng', receptionist: 'Trần Thu', open: '06:00', close: '14:02', expected: 3500000, actual: 3500000, status: 'APPROVED' },
  { id: 'S2', name: 'Ca B - Chiều', receptionist: 'Lê Minh', open: '14:00', close: '21:05', expected: 4200000, actual: 4000000, status: 'PENDING' },
  { id: 'S3', name: 'Ca C - Tối', receptionist: 'Hoàng Anh', open: '18:00', close: null as unknown as string, expected: 2800000, actual: 2800000, status: 'PENDING' },
];

const LOG_EVENTS = [
  { id: '1', text: 'Lễ tân Trần Thu đóng Ca A - Sáng', time: '14:02', color: 'bg-slate-400' },
  { id: '2', text: 'Duyệt đóng ca thành công', time: '14:05', color: 'bg-emerald-500' },
  { id: '3', text: 'Hội viên Lê Tuấn Anh check-in phòng tập', time: '13:47', color: 'bg-blue-500' },
  { id: '4', text: 'Bán gói Gold 6 Tháng cho Trần Thị B.', time: '13:30', color: 'bg-green-500' },
  { id: '5', text: 'Từ chối check-in: Trần Nhật Minh (gói ít hoạt động)', time: '13:12', color: 'bg-red-500' },
  { id: '6', text: 'Lễ tân Lê Minh mở Ca B - Chiều', time: '13:55', color: 'bg-indigo-500' },
  { id: '7', text: 'Hội viên Mai Thị Lan tham gia lớp Yoga', time: '12:00', color: 'bg-pink-500' },
  { id: '8', text: 'Gia hạn gói Silver cho Nguyễn Hoàng Tuấn', time: '11:30', color: 'bg-violet-500' },
  { id: '9', text: 'Cập nhật thông tin hội viên Hoàng Đức Duy', time: '10:45', color: 'bg-amber-500' },
  { id: '10', text: 'Lễ tân Trần Thu mở Ca A - Sáng', time: '06:00', color: 'bg-slate-400' },
];

export function ManagerOperationsPage() {
  const [shiftDrawer, setShiftDrawer] = useState(false);
  const [selectedShift, setSelectedShift] = useState<Shift | null>(null);

  const attendanceTab = (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard label="Check-in hôm nay" value="28" icon={LogIn} tone="cyan" />
        <KpiCard label="Từ chối vào" value="3" icon={XCircle} tone="red" />
        <KpiCard label="Lớp học diễn ra" value="5" icon={BookOpen} tone="blue" />
        <KpiCard label="Buổi tập với HLV" value="8" icon={Dumbbell} tone="green" />
      </div>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[600px] text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-bold text-slate-400 uppercase tracking-wide">
              {['Hội viên', 'Giờ vào', 'Loại', 'Trạng thái'].map(h => (
                <th key={h} className="px-4 py-3 text-left">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {CHECKINS.map((c, i) => (
              <tr key={i} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                <td className="px-4 py-3 font-semibold text-slate-900">{c.name}</td>
                <td className="px-4 py-3 text-slate-600">{c.time}</td>
                <td className="px-4 py-3 text-slate-700">{c.type}</td>
                <td className="px-4 py-3"><StatusPill status={c.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );

  const shiftsTab = (
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[700px] text-sm">
        <thead>
          <tr className="border-b border-slate-100 text-xs font-bold text-slate-400 uppercase tracking-wide">
            {['Ca', 'Lễ tân', 'Mở / Đóng', 'Dự kiến', 'Thực tế', 'Chênh lệch', 'Trạng thái', ''].map(h => (
              <th key={h} className="px-4 py-3 text-left whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {SHIFTS.map(s => {
            const diff = s.actual - s.expected;
            return (
              <tr key={s.id} className="border-b border-slate-50 hover:bg-slate-50 transition-colors cursor-pointer"
                onClick={() => { setSelectedShift(s); setShiftDrawer(true); }}>
                <td className="px-4 py-3 font-semibold text-slate-900">{s.name}</td>
                <td className="px-4 py-3 text-slate-700">{s.receptionist}</td>
                <td className="px-4 py-3 text-slate-600">{s.open} / {s.close ?? '—'}</td>
                <td className="px-4 py-3">{formatCurrency(s.expected)}</td>
                <td className="px-4 py-3">{formatCurrency(s.actual)}</td>
                <td className={`px-4 py-3 font-semibold ${diff < 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                  {diff === 0 ? '—' : (diff > 0 ? '+' : '') + formatCurrency(diff)}
                </td>
                <td className="px-4 py-3"><StatusPill status={s.status} /></td>
                <td className="px-4 py-3"><Button variant="secondary" size="sm">Xem</Button></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );

  return (
    <AppShell nav={<RoleTopNav active="operations" items={NAV} />}>
      <PageHeader title="Vận hành" />
      <Tabs defaultKey="attendance" tabs={[
        { key: 'attendance', label: 'Điểm danh hôm nay', content: attendanceTab },
        { key: 'shifts', label: 'Đối soát ca', content: shiftsTab },
        { key: 'log', label: 'Nhật ký hoạt động', content: <Card className="p-5"><Timeline events={LOG_EVENTS} /></Card> },
      ]} />

      <DetailDrawer open={shiftDrawer} onClose={() => setShiftDrawer(false)} title="Duyệt ca"
        footer={
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => setShiftDrawer(false)}>Duyệt</Button>
            <Button variant="danger" className="flex-1" onClick={() => setShiftDrawer(false)}>Từ chối</Button>
          </div>
        }>
        {selectedShift && (
          <div className="flex flex-col gap-4 text-sm">
            <p className="font-bold text-slate-900">{selectedShift.name}</p>
            {[
              { label: 'Lễ tân', value: selectedShift.receptionist },
              { label: 'Giờ mở ca', value: selectedShift.open },
              { label: 'Giờ đóng ca', value: selectedShift.close ?? '—' },
              { label: 'Tiền dự kiến', value: formatCurrency(selectedShift.expected) },
              { label: 'Tiền thực tế', value: formatCurrency(selectedShift.actual) },
            ].map(r => (
              <div key={r.label} className="flex justify-between items-center border-b border-slate-100 pb-2">
                <span className="text-slate-500">{r.label}</span>
                <span className="font-semibold text-slate-800">{r.value}</span>
              </div>
            ))}
            <div className="flex justify-between items-center">
              <span className="text-slate-500">Trạng thái</span>
              <StatusPill status={selectedShift.status} />
            </div>
          </div>
        )}
      </DetailDrawer>
    </AppShell>
  );
}
