import { useState } from 'react';
import { Home, QrCode, UserCircle, CalendarDays } from 'lucide-react';
import { AppShell } from '@/shared/layout/AppShell';
import { RoleTopNav } from '@/shared/layout/RoleTopNav';
import { PageHeader } from '@/shared/layout/PageHeader';
import { Card } from '@/shared/ui/Card';
import { Button } from '@/shared/ui/Button';
import { Tabs } from '@/shared/ui/Tabs';
import { ProgressBar } from '@/shared/widgets/ProgressBar';
import { StatusPill } from '@/shared/widgets/StatusPill';
import { ROUTES } from '@/shared/config/routes';
import { benefitLabel } from '@/shared/lib/labels';
import { formatCurrency, formatDate } from '@/shared/lib/format';
import { mockMembers } from '@/mocks/members.mock';

const NAV = [
  { key: 'home', label: 'Trang chủ', icon: Home, route: ROUTES.MEMBER_HOME },
  { key: 'qr', label: 'QR Check-in', icon: QrCode, route: ROUTES.MEMBER_QR },
  { key: 'profile', label: 'Hồ sơ của tôi', icon: UserCircle, route: ROUTES.MEMBER_PROFILE },
  { key: 'schedule', label: 'Lịch tập', icon: CalendarDays, route: ROUTES.MEMBER_SCHEDULE },
];

const member = mockMembers[0];
const initials = member.name.split(' ').slice(-2).map((w: string) => w[0]).join('');

const usageRows = [
  { date: '20/05/2026', activity: 'Vào phòng tập', benefit: 'Vào phòng tập', remaining: 211 },
  { date: '19/05/2026', activity: 'Buổi tập với HLV', benefit: 'Buổi tập với HLV', remaining: 4 },
  { date: '18/05/2026', activity: 'Buổi lớp nhóm Yoga', benefit: 'Buổi lớp nhóm', remaining: 8 },
  { date: '17/05/2026', activity: 'Vào phòng tập', benefit: 'Vào phòng tập', remaining: 212 },
  { date: '16/05/2026', activity: 'Buổi đo chỉ số', benefit: 'Buổi đo chỉ số', remaining: 2 },
];

const weightData = [
  { month: 'T12', kg: 78 }, { month: 'T1', kg: 77.5 }, { month: 'T2', kg: 76.8 },
  { month: 'T3', kg: 76.5 }, { month: 'T4', kg: 75.9 }, { month: 'T5', kg: 75.2 },
];

const invoices = [
  { date: '01/12/2025', pkg: 'Premium 12 Tháng', amount: 8400000, status: 'PAID' },
  { date: '05/06/2025', pkg: 'Gia hạn PT 4 buổi', amount: 1800000, status: 'PAID' },
  { date: '10/01/2025', pkg: 'Lớp nhóm 10 buổi', amount: 1800000, status: 'PAID' },
];

const W = 280; const H = 120; const PAD = 20;
const minKg = 74; const maxKg = 79;
const points = weightData.map((d, i) => {
  const x = PAD + (i / (weightData.length - 1)) * (W - PAD * 2);
  const y = H - PAD - ((d.kg - minKg) / (maxKg - minKg)) * (H - PAD * 2);
  return `${x},${y}`;
}).join(' ');

function Toggle({ label, defaultOn = false }: { label: string; defaultOn?: boolean }) {
  const [on, setOn] = useState(defaultOn);
  return (
    <div className="flex items-center justify-between py-3 border-b border-slate-100 last:border-0">
      <span className="text-sm text-slate-700">{label}</span>
      <button
        onClick={() => setOn(v => !v)}
        className={`relative h-6 w-11 rounded-full transition-colors ${on ? 'bg-indigo-600' : 'bg-slate-300'}`}
        aria-pressed={on}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'left-[1.375rem]' : 'left-0.5'}`} />
      </button>
    </div>
  );
}

export function MemberProfilePage() {
  const tabs = [
    {
      key: 'info', label: 'Thông tin cá nhân', content: (
        <div className="flex flex-col gap-4">
          <Card className="p-5">
            <div className="flex items-center gap-4 mb-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-xl font-black text-white">{initials}</div>
              <div>
                <p className="text-lg font-bold text-slate-900">{member.name}</p>
                <p className="text-sm text-slate-500">{member.email}</p>
                <p className="text-sm text-slate-500">{member.phone}</p>
                <div className="mt-1"><StatusPill status={member.status} /></div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              {[
                ['Ngày sinh', formatDate(member.dob)],
                ['Giới tính', member.gender],
                ['Nguồn giới thiệu', member.source],
                ['HLV phụ trách', member.assignedPT ?? '—'],
                ['Ghi chú', member.note || '—'],
              ].map(([k, v]) => (
                <div key={k}>
                  <p className="text-xs text-slate-400">{k}</p>
                  <p className="font-medium text-slate-800">{v}</p>
                </div>
              ))}
            </div>
          </Card>
          <Button variant="secondary" size="md" className="self-start">Chỉnh sửa thông tin</Button>
        </div>
      ),
    },
    {
      key: 'benefits', label: 'Gói & Quyền lợi', content: (
        <div className="flex flex-col gap-4">
          <Card className="p-5">
            <p className="font-bold text-indigo-700 text-base">{member.packageName}</p>
            <p className="text-sm text-slate-500 mt-1">Hết hạn: {formatDate(member.packageExpiry)} · Còn {member.remainingDays} ngày</p>
            <div className="my-3 h-2 w-full rounded-full bg-slate-200">
              <div className="h-full rounded-full bg-indigo-500" style={{ width: `${Math.round(member.remainingDays / 365 * 100)}%` }} />
            </div>
            <p className="mt-4 text-sm font-semibold text-slate-700 mb-3">Quyền lợi của tôi</p>
            <div className="flex flex-col gap-3">
              {member.benefits.map(b => (
                <ProgressBar key={b.type} used={b.used} total={b.total} label={`${benefitLabel[b.type] ?? b.type} — Đã dùng ${b.used}/${b.total}`} />
              ))}
            </div>
          </Card>
          <Card className="p-5">
            <p className="text-sm font-bold text-slate-800 mb-3">Lịch sử sử dụng</p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs text-slate-500">
                    <th className="pb-2 text-left font-medium">Ngày</th>
                    <th className="pb-2 text-left font-medium">Hoạt động</th>
                    <th className="pb-2 text-left font-medium">Quyền lợi</th>
                    <th className="pb-2 text-right font-medium">Còn lại</th>
                  </tr>
                </thead>
                <tbody>
                  {usageRows.map((r, i) => (
                    <tr key={i} className="border-b border-slate-50 last:border-0">
                      <td className="py-2 text-slate-500 whitespace-nowrap">{r.date}</td>
                      <td className="py-2 text-slate-800">{r.activity}</td>
                      <td className="py-2 text-slate-600">{r.benefit}</td>
                      <td className="py-2 text-right text-slate-700 font-medium">{r.remaining}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      ),
    },
    {
      key: 'progress', label: 'Tiến trình', content: (
        <div className="flex flex-col gap-4">
          <Card className="p-5">
            <p className="text-sm font-bold text-slate-800 mb-3">Cân nặng (kg)</p>
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: 120 }}>
              <polyline points={points} fill="none" stroke="#6366f1" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              {weightData.map((_d, i) => {
                const [x, y] = points.split(' ')[i].split(',').map(Number);
                return <circle key={i} cx={x} cy={y} r={4} fill="#6366f1" />;
              })}
              {weightData.map((wd, i) => {
                const [x] = points.split(' ')[i].split(',').map(Number);
                return <text key={`l${i}`} x={x} y={H - 4} textAnchor="middle" fontSize={9} fill="#94a3b8">{wd.month}</text>;
              })}
            </svg>
            <p className="text-xs text-slate-400 text-center mt-1">75.2 kg hiện tại — giảm 2.8 kg trong 6 tháng</p>
          </Card>
          <Card className="p-5">
            <p className="text-sm font-bold text-slate-800 mb-3">Kế hoạch luyện tập hiện tại</p>
            <div className="flex flex-col gap-3">
              <ProgressBar used={18} total={24} label="Sức mạnh — Đã hoàn thành 18/24 buổi" />
              <ProgressBar used={10} total={12} label="Cardio — Đã hoàn thành 10/12 buổi" />
              <ProgressBar used={4} total={6} label="Linh hoạt & phục hồi — 4/6 buổi" />
            </div>
          </Card>
        </div>
      ),
    },
    {
      key: 'payment', label: 'Thanh toán', content: (
        <Card className="p-5">
          <p className="text-sm font-bold text-slate-800 mb-3">Lịch sử thanh toán</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs text-slate-500">
                  <th className="pb-2 text-left font-medium">Ngày</th>
                  <th className="pb-2 text-left font-medium">Gói / Dịch vụ</th>
                  <th className="pb-2 text-right font-medium">Số tiền</th>
                  <th className="pb-2 text-right font-medium">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((r, i) => (
                  <tr key={i} className="border-b border-slate-50 last:border-0">
                    <td className="py-2 text-slate-500 whitespace-nowrap">{r.date}</td>
                    <td className="py-2 text-slate-800">{r.pkg}</td>
                    <td className="py-2 text-right font-medium text-slate-800">{formatCurrency(r.amount)}</td>
                    <td className="py-2 text-right"><StatusPill status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 border-t border-slate-100 pt-3 flex justify-between text-sm">
            <span className="text-slate-500">Tổng đã thanh toán năm nay</span>
            <span className="font-bold text-slate-900">{formatCurrency(12000000)}</span>
          </div>
        </Card>
      ),
    },
    {
      key: 'settings', label: 'Cài đặt', content: (
        <Card className="p-5">
          <p className="text-sm font-bold text-slate-800 mb-2">Thông báo</p>
          <Toggle label="Nhận thông báo lịch tập" defaultOn={true} />
          <Toggle label="Nhắc nhở trước 30 phút" defaultOn={true} />
          <Toggle label="Thông báo gói sắp hết hạn" defaultOn={false} />
          <div className="mt-4">
            <Button variant="secondary" size="md">Đổi mật khẩu</Button>
          </div>
        </Card>
      ),
    },
  ];

  return (
    <AppShell nav={<RoleTopNav active="profile" items={NAV} />}>
      <PageHeader title="Hồ sơ của tôi" />
      <Tabs tabs={tabs} defaultKey="info" />
    </AppShell>
  );
}
