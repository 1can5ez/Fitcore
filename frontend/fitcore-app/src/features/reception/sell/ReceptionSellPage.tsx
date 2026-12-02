import { useState, useCallback } from 'react';
import { QrCode, Users, ShoppingCart, Calendar, Check } from 'lucide-react';
import { AppShell, RoleTopNav, PageHeader } from '@/shared/layout';
import { Card, Button, Tabs } from '@/shared/ui';
import { StatusPill, SearchBar } from '@/shared/widgets';
import { formatCurrency } from '@/shared/lib/format';
import { benefitLabel } from '@/shared/lib/labels';
import { mockMembers } from '@/mocks/members.mock';
import { mockPlans } from '@/mocks/plans.mock';

const NAV = [
  { key: 'desk', label: 'Quầy lễ tân', icon: QrCode, route: '/reception/desk' },
  { key: 'members', label: 'Hội viên', icon: Users, route: '/reception/members' },
  { key: 'sell', label: 'Bán & Hóa đơn', icon: ShoppingCart, route: '/reception/sell' },
  { key: 'schedule', label: 'Lịch & Ca', icon: Calendar, route: '/reception/schedule' },
];

type Member = typeof mockMembers[number];
type Plan = typeof mockPlans[number];

const PAYMENT_METHODS = [
  { value: 'cash', label: 'Tiền mặt' },
  { value: 'transfer', label: 'Chuyển khoản' },
  { value: 'card', label: 'Thẻ' },
];

const fakeInvoices = [
  { id: 'HD-0241', member: 'Nguyễn Văn An', amount: 12000000, date: '15/05/2026', status: 'PAID' },
  { id: 'HD-0240', member: 'Lê Tuấn Anh', amount: 7000000, date: '14/05/2026', status: 'PAID' },
  { id: 'HD-0239', member: 'Hoàng Đức Duy', amount: 4500000, date: '12/05/2026', status: 'UNPAID' },
  { id: 'HD-0238', member: 'Mai Thị Lan', amount: 2000000, date: '10/05/2026', status: 'PAID' },
  { id: 'HD-0237', member: 'Lê Quang Huy', amount: 18000000, date: '08/05/2026', status: 'PARTIAL' },
];

function StepIndicator({ step }: { step: number }) {
  const steps = ['Chọn hội viên', 'Chọn gói', 'Xác nhận'];
  return (
    <div className="flex items-center gap-2 mb-6">
      {steps.map((s, i) => (
        <div key={s} className="flex items-center gap-2">
          <div className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${i + 1 <= step ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-500'}`}>
            {i + 1 < step ? <Check className="h-4 w-4" /> : i + 1}
          </div>
          <span className={`text-sm font-semibold ${i + 1 === step ? 'text-indigo-700' : 'text-slate-400'}`}>{s}</span>
          {i < 2 && <div className={`h-px w-8 ${i + 1 < step ? 'bg-indigo-400' : 'bg-slate-200'}`} />}
        </div>
      ))}
    </div>
  );
}

function SellTab() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [payment, setPayment] = useState('cash');
  const [toast, setToast] = useState('');
  const [q, setQ] = useState('');
  const handleSearch = useCallback((v: string) => setQ(v), []);

  const filtered = mockMembers.filter(m =>
    q !== '' && (m.name.toLowerCase().includes(q.toLowerCase()) || m.phone.includes(q))
  );

  function handleConfirm() {
    setToast('Đã kích hoạt gói. Hội viên có thể bắt đầu sử dụng ngay.');
    setStep(1); setSelectedMember(null); setSelectedPlan(null);
    setTimeout(() => setToast(''), 4000);
  }

  return (
    <Card className="p-6">
      {toast && (
        <div className="mb-4 rounded-xl bg-emerald-100 border border-emerald-200 px-4 py-3 text-emerald-800 font-semibold text-sm">
          {toast}
        </div>
      )}
      <StepIndicator step={step} />

      {step === 1 && (
        <div>
          <p className="text-sm font-semibold text-slate-600 mb-3">Tìm hội viên</p>
          <SearchBar placeholder="Tìm theo tên hoặc SĐT..." onSearch={handleSearch} />
          {filtered.length > 0 && (
            <div className="mt-3 space-y-2">
              {filtered.slice(0, 5).map(m => (
                <button key={m.id} onClick={() => { setSelectedMember(m); setStep(2); }}
                  className="w-full flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 hover:border-indigo-300 hover:bg-indigo-50 transition-colors text-left">
                  <div>
                    <p className="font-semibold text-slate-800">{m.name}</p>
                    <p className="text-xs text-slate-500">{m.phone} · {m.packageName}</p>
                  </div>
                  <StatusPill status={m.status} />
                </button>
              ))}
            </div>
          )}
          <p className="mt-4 text-xs text-slate-400">Hoặc nhấn thử với hội viên mặc định:</p>
          <Button size="sm" variant="secondary" className="mt-2" onClick={() => { setSelectedMember(mockMembers[0]); setStep(2); }}>
            {mockMembers[0].name}
          </Button>
        </div>
      )}

      {step === 2 && selectedMember && (
        <div>
          <div className="mb-4 rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 flex items-center justify-between">
            <div>
              <p className="font-bold text-slate-800">{selectedMember.name}</p>
              <p className="text-xs text-slate-500">{selectedMember.phone} · Gói hiện tại: {selectedMember.packageName}</p>
            </div>
            <StatusPill status={selectedMember.status} />
          </div>
          <p className="text-sm font-semibold text-slate-600 mb-3">Chọn gói tập</p>
          <div className="grid grid-cols-2 gap-3">
            {mockPlans.filter(p => p.status === 'ACTIVE').map(p => (
              <button key={p.id} onClick={() => setSelectedPlan(p)}
                className={`rounded-xl border p-4 text-left transition-all ${selectedPlan?.id === p.id ? 'border-indigo-500 bg-indigo-50 ring-2 ring-indigo-200' : 'border-slate-200 hover:border-indigo-300'}`}>
                <p className="font-bold text-slate-800">{p.name}</p>
                <p className="text-indigo-600 font-bold mt-1">{formatCurrency(p.price)}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {p.benefits.map(b => (
                    <span key={b.type} className="text-xs bg-slate-100 text-slate-600 rounded-md px-2 py-0.5">
                      {benefitLabel[b.type] ?? b.type}: {b.qty}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>
          <div className="flex gap-2 mt-4">
            <Button variant="ghost" onClick={() => setStep(1)}>← Quay lại</Button>
            <Button disabled={!selectedPlan} onClick={() => setStep(3)}>Tiếp theo →</Button>
          </div>
        </div>
      )}

      {step === 3 && selectedMember && selectedPlan && (
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <p className="text-xs font-semibold text-slate-500 uppercase mb-2">Hội viên</p>
            <p className="font-bold text-slate-800">{selectedMember.name} · {selectedMember.phone}</p>
          </div>
          <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-4">
            <p className="text-xs font-semibold text-slate-500 uppercase mb-2">Gói đã chọn</p>
            <p className="font-bold text-slate-800">{selectedPlan.name}</p>
            <p className="text-indigo-600 font-bold text-lg">{formatCurrency(selectedPlan.price)}</p>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-600 mb-2">Phương thức thanh toán</p>
            <div className="flex gap-3">
              {PAYMENT_METHODS.map(pm => (
                <label key={pm.value} className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" name="payment" value={pm.value} checked={payment === pm.value} onChange={() => setPayment(pm.value)} />
                  <span className="text-sm font-medium text-slate-700">{pm.label}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setStep(2)}>← Quay lại</Button>
            <Button className="flex-1" size="lg" onClick={handleConfirm}>Xác nhận & Kích hoạt</Button>
          </div>
        </div>
      )}
    </Card>
  );
}

function InvoicesTab() {
  return (
    <Card>
      <table className="w-full text-sm">
        <thead><tr className="border-b border-slate-100 text-xs text-slate-500">
          <th className="px-5 py-2.5 text-left">Mã HĐ</th>
          <th className="px-4 py-2.5 text-left">Hội viên</th>
          <th className="px-4 py-2.5 text-left">Số tiền</th>
          <th className="px-4 py-2.5 text-left">Ngày</th>
          <th className="px-4 py-2.5 text-left">Trạng thái</th>
          <th className="px-4 py-2.5 text-left"></th>
        </tr></thead>
        <tbody>
          {fakeInvoices.map(inv => (
            <tr key={inv.id} className="border-b border-slate-50 hover:bg-slate-50">
              <td className="px-5 py-3 font-semibold text-slate-700">{inv.id}</td>
              <td className="px-4 py-3 text-slate-800">{inv.member}</td>
              <td className="px-4 py-3 font-semibold text-slate-700">{formatCurrency(inv.amount)}</td>
              <td className="px-4 py-3 text-slate-500">{inv.date}</td>
              <td className="px-4 py-3"><StatusPill status={inv.status} /></td>
              <td className="px-4 py-3">
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary">Xem</Button>
                  <Button size="sm" variant="ghost">In</Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

export function ReceptionSellPage() {
  return (
    <AppShell nav={<RoleTopNav active="sell" items={NAV} />}>
      <PageHeader title="Bán & Hóa đơn" />
      <Tabs
        tabs={[
          { key: 'sell', label: 'Bán / Gia hạn gói', content: <SellTab /> },
          { key: 'invoices', label: 'Hóa đơn', content: <InvoicesTab /> },
        ]}
      />
    </AppShell>
  );
}
