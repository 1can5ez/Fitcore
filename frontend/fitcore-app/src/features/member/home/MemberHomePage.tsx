import { useNavigate } from 'react-router-dom';
import { Home, QrCode, UserCircle, CalendarDays } from 'lucide-react';
import { AppShell } from '@/shared/layout/AppShell';
import { RoleTopNav } from '@/shared/layout/RoleTopNav';
import { PageHeader } from '@/shared/layout/PageHeader';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { ProgressBar } from '@/shared/widgets/ProgressBar';
import { Timeline } from '@/shared/widgets/Timeline';
import { ROUTES } from '@/shared/config/routes';
import { benefitLabel } from '@/shared/lib/labels';
import { formatDate } from '@/shared/lib/format';
import { mockMembers } from '@/mocks/members.mock';

const NAV = [
  { key: 'home', label: 'Trang chủ', icon: Home, route: ROUTES.MEMBER_HOME },
  { key: 'qr', label: 'QR Check-in', icon: QrCode, route: ROUTES.MEMBER_QR },
  { key: 'profile', label: 'Hồ sơ của tôi', icon: UserCircle, route: ROUTES.MEMBER_PROFILE },
  { key: 'schedule', label: 'Lịch tập', icon: CalendarDays, route: ROUTES.MEMBER_SCHEDULE },
];

const member = mockMembers[0];
const displayBenefits = member.benefits.filter(b => b.type !== 'GYM_ACCESS').slice(0, 3);

const recentActivity = [
  { id: '1', time: '20/05/2026 — 06:45', text: 'Vào phòng tập buổi sáng', color: 'bg-emerald-500' },
  { id: '2', time: '19/05/2026 — 10:00', text: 'Buổi tập với HLV Lê Quốc PT', color: 'bg-indigo-500' },
  { id: '3', time: '18/05/2026 — 18:30', text: 'Buổi lớp nhóm Yoga', color: 'bg-violet-500' },
  { id: '4', time: '17/05/2026 — 07:00', text: 'Vào phòng tập buổi sáng', color: 'bg-emerald-500' },
  { id: '5', time: '16/05/2026 — 10:00', text: 'Buổi tập với HLV Lê Quốc PT', color: 'bg-indigo-500' },
];

export function MemberHomePage() {
  const navigate = useNavigate();
  const packagePct = Math.round((member.remainingDays / 365) * 100);

  return (
    <AppShell nav={<RoleTopNav active="home" items={NAV} />}>
      <PageHeader title="Xin chào, Nguyễn Văn An 👋" subtitle="Thứ Tư, 21/05/2026" />

      {/* Hero card */}
      <div className="mb-6 rounded-2xl bg-gradient-to-r from-indigo-500 to-purple-600 p-6 text-white shadow-lg">
        <p className="text-lg font-bold">Hôm nay bạn có 2 lịch tập</p>
        <p className="mt-1 text-sm text-white/80">Buổi tập với HLV — 10:00 · HLV Lê Quốc PT</p>
        <Button
          variant="secondary"
          size="sm"
          className="mt-4 text-slate-800"
          onClick={() => navigate(ROUTES.MEMBER_SCHEDULE)}
        >
          Xem lịch
        </Button>
      </div>

      {/* 2-col grid */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card className="p-5">
          <p className="mb-3 text-sm font-bold text-slate-800">Mã check-in QR</p>
          <div className="mb-3 flex justify-center">
            <div className="flex h-[120px] w-[120px] items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-xs text-slate-400">
              QR CODE
            </div>
          </div>
          <p className="mb-3 text-center text-xs text-slate-500">Mã làm mới sau 00:42</p>
          <Button variant="outline" size="sm" className="w-full" onClick={() => navigate(ROUTES.MEMBER_QR)}>
            Mở QR đầy đủ
          </Button>
        </Card>

        <Card className="p-5">
          <p className="mb-3 text-sm font-bold text-slate-800">Gói của tôi</p>
          <p className="font-bold text-indigo-700">{member.packageName}</p>
          <p className="mt-1 text-sm text-slate-600">Còn {member.remainingDays} ngày</p>
          <div className="my-2 h-2 w-full rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-indigo-500 transition-all"
              style={{ width: `${packagePct}%` }}
            />
          </div>
          <p className="text-xs text-slate-400">Hết hạn: {formatDate(member.packageExpiry)}</p>
        </Card>
      </div>

      {/* Benefits */}
      <Card className="mb-6 p-5">
        <p className="mb-4 text-sm font-bold text-slate-800">Quyền lợi của tôi</p>
        <div className="flex flex-col gap-4">
          {displayBenefits.map(b => (
            <ProgressBar
              key={b.type}
              used={b.used}
              total={b.total}
              label={`${benefitLabel[b.type] ?? b.type} — Đã dùng ${b.used}/${b.total}`}
            />
          ))}
        </div>
      </Card>

      {/* Reminder */}
      <Card className="mb-6 p-5">
        <p className="mb-2 text-sm font-bold text-slate-800">Nhắc nhở</p>
        <p className="text-sm text-slate-700">Bạn đã tập được 154 buổi — tiếp tục phát huy! 🎯</p>
        <p className="mt-1 text-sm text-slate-500">Buổi tập với HLV tiếp theo: Thứ Năm 22/05 lúc 10:00</p>
      </Card>

      {/* Recent activity */}
      <Card className="p-5">
        <p className="mb-4 text-sm font-bold text-slate-800">Hoạt động gần đây</p>
        <Timeline events={recentActivity} />
      </Card>
    </AppShell>
  );
}
