import { BarChart3, Users, Package, Settings2, Heart, TrendingUp, LogIn, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '@/shared/layout/AppShell';
import { RoleTopNav } from '@/shared/layout/RoleTopNav';
import { PageHeader } from '@/shared/layout/PageHeader';
import { Card } from '@/shared/ui/Card';
import { KpiCard } from '@/shared/widgets/KpiCard';
import { Timeline } from '@/shared/widgets/Timeline';
import { formatCurrency } from '@/shared/lib/format';

const NAV = [
  { key: 'overview', label: 'Tổng quan', icon: BarChart3, route: '/manager/overview' },
  { key: 'members', label: 'Hội viên', icon: Users, route: '/manager/members' },
  { key: 'packages', label: 'Gói tập & Lớp học', icon: Package, route: '/manager/packages' },
  { key: 'operations', label: 'Vận hành', icon: Settings2, route: '/manager/operations' },
  { key: 'care', label: 'Chăm sóc', icon: Heart, route: '/manager/care' },
];

const TASKS = [
  { text: 'Duyệt đóng ca lễ tân', color: 'bg-amber-500' },
  { text: 'Hội viên sắp hết hạn: 3 người', color: 'bg-orange-500' },
  { text: 'Hội viên có công nợ: 2 người', color: 'bg-red-500' },
  { text: 'Kiểm tra lớp Yoga hết chỗ', color: 'bg-violet-500' },
  { text: 'Xem xét phiếu chăm sóc mới', color: 'bg-blue-500' },
];

const RECENT_EVENTS = [
  { id: '1', text: 'Hội viên Nguyễn Văn An check-in', time: '2 phút trước', color: 'bg-emerald-500' },
  { id: '2', text: 'Bán gói Premium cho Trần Thị B', time: '15 phút trước', color: 'bg-blue-500' },
  { id: '3', text: 'Lê Tuấn Anh đặt lịch buổi tập với HLV', time: '32 phút trước', color: 'bg-indigo-500' },
  { id: '4', text: 'Phiếu chăm sóc mới: Hoàng Đức Duy', time: '1 giờ trước', color: 'bg-amber-500' },
  { id: '5', text: 'Lễ tân Trần Thu mở Ca sáng', time: '2 giờ trước', color: 'bg-slate-400' },
  { id: '6', text: 'Mai Thị Lan tham gia lớp Yoga', time: '3 giờ trước', color: 'bg-pink-500' },
  { id: '7', text: 'Gia hạn gói Gold cho Nguyễn H.Tuấn', time: '4 giờ trước', color: 'bg-green-500' },
  { id: '8', text: 'Trần Nhật Minh check-in phòng tập', time: '5 giờ trước', color: 'bg-cyan-500' },
];

const BAR_DATA = [12.5, 18.2, 15.8, 22.1, 19.4, 25.3, 14.9];
const DAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const MAX_VAL = Math.max(...BAR_DATA);

export function ManagerOverviewPage() {
  const navigate = useNavigate();
  return (
    <AppShell nav={<RoleTopNav active="overview" items={NAV} />}>
      <PageHeader title="Tổng quan vận hành" subtitle="Hôm nay, 21/05/2026" />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 mb-6">
        <KpiCard label="Doanh thu tháng" value={formatCurrency(128500000)} icon={TrendingUp} tone="green" helper="Tháng 5/2026" />
        <KpiCard label="Hội viên hoạt động" value="144" icon={Users} tone="blue" helper="Đang có gói tập" />
        <KpiCard label="Check-in hôm nay" value="28" icon={LogIn} tone="cyan" helper="Tính đến hiện tại" />
        <KpiCard label="Việc cần xử lý" value="5" icon={AlertCircle} tone="amber" helper="Cần xử lý ngay" />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 mb-6">
        <Card className="p-5">
          <h3 className="font-bold text-slate-900 mb-4">Việc cần xử lý</h3>
          <ul className="flex flex-col gap-3">
            {TASKS.map((t, i) => (
              <li key={i} className="flex items-center gap-3 text-sm text-slate-700">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${t.color}`} />
                {t.text}
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-5">
          <h3 className="font-bold text-slate-900 mb-4">Hoạt động gần đây</h3>
          <Timeline events={RECENT_EVENTS} />
        </Card>
      </div>

      <Card className="p-5 mb-6">
        <h3 className="font-bold text-slate-900 mb-4">Doanh thu 7 ngày gần nhất (triệu đồng)</h3>
        <svg viewBox="0 0 420 140" className="w-full" style={{ height: 140 }}>
          {BAR_DATA.map((v, i) => {
            const barH = Math.round((v / MAX_VAL) * 100);
            const x = i * 60 + 10;
            const y = 110 - barH;
            return (
              <g key={i}>
                <rect x={x} y={y} width={40} height={barH} rx={4} fill="#6366f1" opacity={0.85} />
                <text x={x + 20} y={y - 4} textAnchor="middle" fontSize={10} fill="#475569">{v}</text>
                <text x={x + 20} y={130} textAnchor="middle" fontSize={10} fill="#94a3b8">{DAY_LABELS[i]}</text>
              </g>
            );
          })}
        </svg>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { label: 'Sắp hết hạn', count: 3, color: 'border-orange-400 bg-orange-50 text-orange-700' },
          { label: 'Có công nợ', count: 2, color: 'border-red-400 bg-red-50 text-red-700' },
          { label: 'Ít đến tập', count: 4, color: 'border-amber-400 bg-amber-50 text-amber-700' },
        ].map(c => (
          <button key={c.label} onClick={() => navigate('/manager/members')}
            className={`rounded-2xl border-2 p-4 text-left transition hover:shadow-md ${c.color}`}>
            <p className="text-3xl font-black">{c.count} người</p>
            <p className="text-sm font-semibold mt-1">{c.label}</p>
            <p className="text-xs mt-2 underline">Xem danh sách →</p>
          </button>
        ))}
      </div>
    </AppShell>
  );
}
