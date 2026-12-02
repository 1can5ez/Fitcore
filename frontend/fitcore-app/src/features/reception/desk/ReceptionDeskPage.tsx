import { useState } from 'react';
import { QrCode, Users, ShoppingCart, Calendar, UserPlus, PackagePlus, ReceiptText, CalendarClock, Eye, DoorClosed, Clock, CheckCircle2 } from 'lucide-react';
import { AppShell, RoleTopNav, PageHeader } from '@/shared/layout';
import { Card, Button, Badge } from '@/shared/ui';
import { KpiCard, StatusPill, ProgressBar } from '@/shared/widgets';
import { formatCurrency } from '@/shared/lib/format';
import { demoCheckInCases } from '@/mocks/checkins.mock';

const NAV = [
  { key: 'desk', label: 'Quầy lễ tân', icon: QrCode, route: '/reception/desk' },
  { key: 'members', label: 'Hội viên', icon: Users, route: '/reception/members' },
  { key: 'sell', label: 'Bán & Hóa đơn', icon: ShoppingCart, route: '/reception/sell' },
  { key: 'schedule', label: 'Lịch & Ca', icon: Calendar, route: '/reception/schedule' },
];

type CheckInCase = typeof demoCheckInCases[keyof typeof demoCheckInCases];

const recentRows = [
  { name: 'Nguyễn Văn An', code: 'FC-000123', time: '08:12', status: 'COMPLETED' },
  { name: 'Mai Thị Lan', code: 'FC-000056', time: '08:05', status: 'COMPLETED' },
  { name: 'Lê Tuấn Anh', code: 'FC-000231', time: '07:55', status: 'COMPLETED' },
  { name: 'Nguyễn Hoàng Tuấn', code: 'FC-000093', time: '07:42', status: 'COMPLETED' },
  { name: 'Trần Thị Bích Ngọc', code: 'FC-000201', time: '07:30', status: 'COMPLETED' },
];

const quickActions = [
  { label: 'Tạo hội viên mới', icon: UserPlus },
  { label: 'Bán gói tập', icon: PackagePlus },
  { label: 'Tạo hóa đơn', icon: ReceiptText },
  { label: 'Đặt lịch HLV', icon: CalendarClock },
  { label: 'Lịch hôm nay', icon: Eye },
  { label: 'Đóng ca', icon: DoorClosed },
];

function ResultCard({ result, onConfirm }: { result: CheckInCase; onConfirm(): void }) {
  if (result.status === 'VALID') {
    const v = result as typeof demoCheckInCases.VALID;
    return (
      <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
        <div className="flex items-center gap-3 mb-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 text-white font-bold text-sm">
            {v.name.split(' ').pop()?.charAt(0)}
          </div>
          <div className="flex-1">
            <p className="font-bold text-slate-900">{v.name}</p>
            <p className="text-xs text-slate-500">{v.code}</p>
          </div>
          <StatusPill status="ACTIVE" />
        </div>
        <p className="text-emerald-700 font-bold text-lg mb-3 flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5" /> Được vào phòng tập
        </p>
        <div className="grid grid-cols-3 gap-2 mb-4 text-xs text-slate-600">
          <div><span className="font-semibold block">Gói</span>{v.packageName}</div>
          <div><span className="font-semibold block">Hết hạn</span>{v.expiry}</div>
          <div><span className="font-semibold block">HLV</span>{v.assignedPT ?? '—'}</div>
        </div>
        <div className="space-y-2 mb-4">
          {v.benefits.map(b => (
            <ProgressBar key={b.type} used={b.used} total={b.total} label={`${b.label} (${b.used}/${b.total})`} />
          ))}
        </div>
        <Button className="w-full" size="lg" onClick={onConfirm}>Xác nhận check-in</Button>
      </div>
    );
  }
  const r = result as typeof demoCheckInCases.EXPIRED;
  return (
    <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-5">
      <div className="flex items-center gap-3 mb-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-500 text-white font-bold text-sm">
          {r.name.split(' ').pop()?.charAt(0)}
        </div>
        <div className="flex-1">
          <p className="font-bold text-slate-900">{r.name}</p>
          <p className="text-xs text-slate-500">{r.code}</p>
        </div>
      </div>
      <p className="text-red-700 font-bold text-lg mb-2">✗ Không thể check-in</p>
      <p className="text-red-600 text-sm mb-4 bg-red-100 rounded-xl p-3">{r.rejectMessage}</p>
      <div className="flex flex-wrap gap-2">
        {r.suggestions?.map((s: string) => (
          <Button key={s} variant="secondary" size="sm">{s}</Button>
        ))}
      </div>
    </div>
  );
}

export function ReceptionDeskPage() {
  const [input, setInput] = useState('');
  const [result, setResult] = useState<CheckInCase | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');

  const chips: { label: string; key: keyof typeof demoCheckInCases; color: string }[] = [
    { label: '✓ Hợp lệ', key: 'VALID', color: 'bg-emerald-100 text-emerald-800' },
    { label: 'Hết hạn', key: 'EXPIRED', color: 'bg-orange-100 text-orange-800' },
    { label: 'Đóng băng', key: 'FROZEN', color: 'bg-blue-100 text-blue-800' },
    { label: 'Công nợ', key: 'DEBT', color: 'bg-red-100 text-red-800' },
    { label: 'QR hết hạn', key: 'QR_EXPIRED', color: 'bg-amber-100 text-amber-800' },
    { label: 'Đã check-in', key: 'DUPLICATE', color: 'bg-slate-100 text-slate-700' },
  ];

  function simulate(key: keyof typeof demoCheckInCases) {
    setLoading(true);
    setResult(null);
    setTimeout(() => { setResult(demoCheckInCases[key]); setLoading(false); }, 300);
  }

  function handleCheck() {
    simulate('VALID');
  }

  function handleConfirm() {
    setToast('Check-in thành công');
    setResult(null);
    setInput('');
    setTimeout(() => setToast(''), 3000);
  }

  return (
    <AppShell nav={<RoleTopNav active="desk" items={NAV} />}>
      <PageHeader
        title="Quầy lễ tân"
        actions={<Badge className="bg-emerald-100 text-emerald-800">Ca A · 06:00–14:00 · Đang mở</Badge>}
      />
      {toast && (
        <div className="fixed top-4 right-4 z-50 rounded-xl bg-emerald-600 px-5 py-3 text-white font-semibold shadow-xl">
          {toast}
        </div>
      )}
      <div className="grid grid-cols-2 gap-4 mb-6 sm:grid-cols-4">
        <KpiCard label="Ca đang mở" value="Ca A" icon={Clock} tone="green" helper="06:00 – 14:00" />
        <KpiCard label="Check-in hôm nay" value="28" icon={CheckCircle2} tone="blue" />
        <KpiCard label="Từ chối" value="3" icon={QrCode} tone="red" />
        <KpiCard label="Doanh thu ca" value={formatCurrency(4500000)} icon={ReceiptText} tone="cyan" />
      </div>

      <div className="grid grid-cols-5 gap-6 mb-6">
        {/* Left: check-in panel */}
        <div className="col-span-3">
          <Card className="p-5">
            <h2 className="font-bold text-slate-800 mb-4">Kiểm tra thẻ / QR</h2>
            <div className="flex gap-2 mb-3">
              <input
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder="Quét QR hoặc nhập mã hội viên / SĐT"
                className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20"
              />
              <Button onClick={handleCheck} loading={loading}>Kiểm tra</Button>
              <Button variant="ghost" onClick={() => { setInput(''); setResult(null); }}>Xóa</Button>
            </div>
            <div className="flex flex-wrap gap-2 mb-2">
              {chips.map(c => (
                <button
                  key={c.key}
                  onClick={() => simulate(c.key)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold ${c.color} hover:opacity-80 transition-opacity`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            {result && <ResultCard result={result} onConfirm={handleConfirm} />}
          </Card>
        </div>

        {/* Right: quick actions */}
        <div className="col-span-2">
          <Card className="p-5">
            <h2 className="font-bold text-slate-800 mb-4">Thao tác nhanh</h2>
            <div className="grid grid-cols-2 gap-3">
              {quickActions.map(a => {
                const Icon = a.icon;
                return (
                  <button key={a.label} className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 p-3 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 transition-colors">
                    <Icon className="h-5 w-5 text-indigo-500" />
                    {a.label}
                  </button>
                );
              })}
            </div>
          </Card>
        </div>
      </div>

      <Card>
        <div className="px-5 py-4 border-b border-slate-100 font-bold text-slate-800">Check-in trong ca</div>
        <table className="w-full text-sm">
          <thead><tr className="border-b border-slate-100 text-xs text-slate-500">
            <th className="px-5 py-2.5 text-left">Hội viên</th>
            <th className="px-4 py-2.5 text-left">Mã</th>
            <th className="px-4 py-2.5 text-left">Giờ vào</th>
            <th className="px-4 py-2.5 text-left">Loại</th>
            <th className="px-4 py-2.5 text-left">Trạng thái</th>
          </tr></thead>
          <tbody>
            {recentRows.map(r => (
              <tr key={r.code} className="border-b border-slate-50 hover:bg-slate-50">
                <td className="px-5 py-3 font-semibold text-slate-800">{r.name}</td>
                <td className="px-4 py-3 text-slate-500">{r.code}</td>
                <td className="px-4 py-3 text-slate-600">{r.time}</td>
                <td className="px-4 py-3 text-slate-600">Vào phòng tập</td>
                <td className="px-4 py-3"><StatusPill status={r.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </AppShell>
  );
}
