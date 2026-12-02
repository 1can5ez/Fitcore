import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AlertTriangle, BadgeCheck, Banknote, CheckCircle2, CircleDollarSign, CreditCard, FileText, Package, ReceiptText, Search, Trash2, UserCheck, WalletCards } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { SectionCard, StatCard, StatusBadge } from '../../shared/components/business';
import { DashboardShell, PageHeader } from '../../shared/components/layout';
import { ReceptionistTopNav } from '../../components/receptionist/ReceptionistTopNav';
import { authService } from '../../services/authService';
import { sellPackageApi } from '../../api/adapters/sellPackageApi';
import { shiftApi } from '../../api/adapters/shiftApi';
import { invoiceApi } from '../../api/adapters/invoiceApi';
import type { SellMember, SellPlan } from '../../api/types/sellPackage';
import type { ReceptionistInvoiceListItem } from '../../api/types/invoice';

type PaymentMethod = 'CASH' | 'TRANSFER' | 'CARD';
type SaleMode = 'FULL' | 'PARTIAL' | 'DEBT';
type LineItem = { id: string; planId: number; name: string; planKind: SellPlan['plan_kind']; unitPrice: number; qty: number; benefits: SellPlan['benefits'] };
type MemberOption = SellMember & { debt_amount: number };

const formatVnd = (value: number) => `${Math.max(0, value || 0).toLocaleString('vi-VN')}đ`;
const planKindLabel: Record<SellPlan['plan_kind'], string> = { MEMBERSHIP: 'Gói hội viên', PT_PACKAGE: 'Gói PT', GROUP_CLASS_PACKAGE: 'Gói lớp nhóm', ADDON: 'Dịch vụ bổ sung' };
const methodLabel: Record<PaymentMethod, string> = { CASH: 'Tiền mặt', TRANSFER: 'Chuyển khoản', CARD: 'Thẻ' };
const methodHelper: Record<PaymentMethod, string> = { CASH: 'Ghi vào ca tiền mặt đang mở.', TRANSFER: 'Không tính vào tiền mặt cuối ca.', CARD: 'Không tính vào tiền mặt cuối ca.' };
const modeLabel: Record<SaleMode, string> = { FULL: 'Thanh toán đủ', PARTIAL: 'Thu một phần', DEBT: 'Ghi công nợ' };
const modeHelper: Record<SaleMode, string> = {
  FULL: 'Kích hoạt gói và cấp quyền lợi ngay sau khi xác nhận.',
  PARTIAL: 'Ghi nhận khoản đã thu, phần còn lại chuyển công nợ.',
  DEBT: 'Tạo hóa đơn cần thu sau, chưa cấp quyền lợi.',
};
const benefitIconKey = (type: string) => ({ GYM_ACCESS: '🏋️', PT_SESSION: '👤', GROUP_CLASS: '👥', BODY_METRICS: '📈' }[type] || '✓');

function MoneyLine({ label, value, tone = 'slate' }: { label: string; value: number; tone?: 'slate' | 'green' | 'rose' | 'blue' }) {
  const color = tone === 'green' ? 'text-emerald-700' : tone === 'rose' ? 'text-rose-600' : tone === 'blue' ? 'text-blue-700' : 'text-slate-900';
  return <div className="flex items-center justify-between gap-3"><span className="text-slate-500">{label}</span><b className={color}>{formatVnd(value)}</b></div>;
}

function PaymentChoice({ active, title, helper, icon, onClick }: { active: boolean; title: string; helper: string; icon: ReactNode; onClick: () => void }) {
  return <button type="button" onClick={onClick} className={`rounded-2xl border p-4 text-left transition ${active ? 'border-blue-400 bg-blue-50 shadow-sm shadow-blue-100' : 'border-slate-200 bg-white hover:border-blue-200 hover:bg-slate-50'}`}>
    <div className="flex items-start justify-between gap-3">
      <span className={`rounded-xl p-2 ${active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`}>{icon}</span>
      {active ? <CheckCircle2 className="h-5 w-5 text-blue-600" /> : null}
    </div>
    <p className="mt-3 font-black text-slate-900">{title}</p>
    <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">{helper}</p>
  </button>;
}

export function SellPackagePage() {
  const navigate = useNavigate();
  const user = authService.getCurrentUser();
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [plans, setPlans] = useState<SellPlan[]>([]);
  const [selectedMember, setSelectedMember] = useState<MemberOption | null>(null);
  const [query, setQuery] = useState('');
  const [lineItems, setLineItems] = useState<LineItem[]>([]);
  const [planFilter, setPlanFilter] = useState<SellPlan['plan_kind'] | 'ALL'>('ALL');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [saleMode, setSaleMode] = useState<SaleMode>('FULL');
  const [partialAmount, setPartialAmount] = useState<number>(0);
  const [recentInvoices, setRecentInvoices] = useState<ReceptionistInvoiceListItem[]>([]);
  const [hasOpenShift, setHasOpenShift] = useState(false);
  const [currentShiftName, setCurrentShiftName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [created, setCreated] = useState<{ invoice_code?: string; payment_code?: string; invoice_status_label: string; balance_amount: number; entitlements: string[] } | null>(null);

  const total = useMemo(() => lineItems.reduce((sum, item) => sum + item.unitPrice * item.qty, 0), [lineItems]);
  const paidAmount = saleMode === 'FULL' ? total : saleMode === 'DEBT' ? 0 : Math.max(0, Math.min(partialAmount || 0, total));
  const balanceAmount = Math.max(total - paidAmount, 0);
  const hasExistingDebt = Number(selectedMember?.debt_amount || 0) > 0;

  const benefitPreview = useMemo(() => {
    const map = new Map<string, { label: string; quantity: number; unit: string }>();
    lineItems.forEach((item) => item.benefits.forEach((b) => {
      const prev = map.get(b.benefit_type) || { label: b.display_label, quantity: 0, unit: b.unit };
      prev.quantity += Number(b.quantity || 0);
      prev.unit = b.unit || prev.unit;
      map.set(b.benefit_type, prev);
    }));
    return Array.from(map.entries()).map(([type, row]) => ({ type, ...row }));
  }, [lineItems]);

  const filteredMembers = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return members.slice(0, 8);
    return members.filter((m) => `${m.full_name} ${m.member_code} ${m.phone}`.toLowerCase().includes(text)).slice(0, 12);
  }, [members, query]);

  const filteredPlans = useMemo(() => plans.filter((p) => planFilter === 'ALL' || p.plan_kind === planFilter), [plans, planFilter]);
  const needsCashShift = paidAmount > 0 && paymentMethod === 'CASH';
  const amountOk = saleMode === 'FULL' ? paidAmount === total : saleMode === 'PARTIAL' ? paidAmount > 0 && paidAmount < total : paidAmount === 0;
  const canSubmit = !!selectedMember && lineItems.length > 0 && total > 0 && amountOk && !submitting && !hasExistingDebt && (!needsCashShift || hasOpenShift);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        setError('');
        const [memberRows, planRows] = await Promise.all([sellPackageApi.getMembers(), sellPackageApi.getPlans()]);
        const normalizedMembers = memberRows.map((m) => ({ ...m, debt_amount: Number(m.debt_amount || 0) }));
        setMembers(normalizedMembers);
        setPlans(planRows.filter((p) => p.status !== 'ARCHIVED'));
        const firstOk = normalizedMembers.find((m) => Number(m.debt_amount || 0) === 0) || normalizedMembers[0] || null;
        setSelectedMember(firstOk);
        const firstPlan = planRows.find((p) => p.plan_kind === 'MEMBERSHIP') || planRows[0];
        if (firstPlan) setLineItems([toLineItem(firstPlan)]);
        try {
          const shift = await shiftApi.getCurrent();
          const isOpen = shift.shift.status_label === 'Đang mở' || shift.shift.status === 'OPEN';
          setHasOpenShift(isOpen);
          setCurrentShiftName(shift.shift.name);
        } catch {
          setHasOpenShift(false);
          setCurrentShiftName(null);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Không tải được dữ liệu bán gói.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      if (!selectedMember?.member_code) return;
      try {
        const invoices = await invoiceApi.list({ q: selectedMember.member_code });
        setRecentInvoices(invoices.filter((i) => i.member_code === selectedMember.member_code).slice(0, 6));
      } catch {
        setRecentInvoices([]);
      }
    })();
  }, [selectedMember?.member_code]);

  useEffect(() => {
    if (saleMode === 'PARTIAL' && (partialAmount <= 0 || partialAmount >= total)) {
      setPartialAmount(Math.max(Math.floor(total / 2), 0));
    }
  }, [saleMode, total]);

  if (!user) return null;

  function toLineItem(plan: SellPlan): LineItem {
    return { id: `plan-${plan.id}-${Date.now()}`, planId: plan.id, name: plan.name, planKind: plan.plan_kind, unitPrice: Number(plan.price), qty: 1, benefits: plan.benefits || [] };
  }

  function addPlan(plan: SellPlan) {
    setMessage('');
    setCreated(null);
    if (lineItems.some((x) => x.planId === plan.id)) {
      setError('Gói này đã có trong hóa đơn hiện tại.');
      return;
    }
    setError('');
    setLineItems((prev) => [...prev, toLineItem(plan)]);
  }

  async function submitSale() {
    if (!selectedMember) return;
    try {
      setSubmitting(true);
      setError('');
      setMessage('');
      setCreated(null);
      const res = await sellPackageApi.create({
        member_code: selectedMember.member_code,
        line_items: lineItems.map((item) => ({ plan_id: item.planId, quantity: 1 })),
        paid_amount: paidAmount,
        payment_method: paymentMethod,
        sale_mode: saleMode,
      });
      const balance = Number(res.balance_amount || 0);
      setMessage(balance > 0 ? `${res.invoice_status_label}. Còn công nợ ${formatVnd(balance)}. Quyền lợi sẽ cấp sau khi thanh toán đủ.` : `${res.invoice_status_label}. ${res.member_package_status_label}. ${res.ledger_note || ''}`);
      setCreated({ invoice_code: res.invoice_code, payment_code: res.payment_code, invoice_status_label: res.invoice_status_label, balance_amount: balance, entitlements: (res.entitlements || []).map((e) => `${e.display_label}${e.quantity ? ` ${e.quantity} ${e.unit || ''}` : ''}`) });
      setLineItems([]);
      setPartialAmount(0);
      const invoices = await invoiceApi.list({ q: selectedMember.member_code });
      setRecentInvoices(invoices.filter((i) => i.member_code === selectedMember.member_code).slice(0, 6));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tạo được hóa đơn. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <DashboardShell topNav={<ReceptionistTopNav active="sell-package" user={user} />}>
      <PageHeader
        title="Bán gói / Tạo hóa đơn"
        description="Lễ tân chọn hội viên, lập hóa đơn, thu tiền hoặc ghi công nợ. Quyền lợi chỉ cấp khi hóa đơn đã thu đủ."
        actions={<button onClick={() => navigate('/receptionist/invoices')} className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 shadow-sm hover:bg-slate-50"><ReceiptText className="mr-2 h-4 w-4" />Hóa đơn & thu nợ</button>}
      />

      <section className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Hội viên" value={selectedMember ? 'Đã chọn' : 'Chưa chọn'} helper={selectedMember?.full_name || 'Chọn hội viên để lập hóa đơn'} icon={UserCheck} tone="blue" />
        <StatCard label="Tổng hóa đơn" value={formatVnd(total)} helper={`${lineItems.length} dòng dịch vụ`} icon={Package} tone="purple" />
        <StatCard label="Đã thu" value={formatVnd(paidAmount)} helper={balanceAmount > 0 ? `Còn nợ ${formatVnd(balanceAmount)}` : 'Thu đủ'} icon={CircleDollarSign} tone={balanceAmount > 0 ? 'amber' : 'green'} />
        <StatCard label="Ca tiền mặt" value={needsCashShift ? (hasOpenShift ? 'Đang mở' : 'Chưa mở') : 'Không cần'} helper={currentShiftName || methodHelper[paymentMethod]} icon={Banknote} tone={needsCashShift && !hasOpenShift ? 'amber' : 'cyan'} />
      </section>

      {loading && <div className="mb-4 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-700">Đang tải dữ liệu bán gói...</div>}
      {message && <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{message}</div>}
      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">{error}</div>}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_390px]">
        <div className="space-y-6">
          <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-2"><Search className="h-5 w-5 text-slate-400" /><h2 className="text-xl font-black text-slate-900">1. Chọn hội viên</h2></div>
            <div className="relative mb-4">
              <Search className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm theo tên, mã hội viên hoặc SĐT..." className="h-11 w-full rounded-full border border-slate-200 pl-10 pr-3 text-sm font-semibold outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
            </div>
            <div className="grid max-h-[300px] gap-3 overflow-y-auto pr-1 md:grid-cols-2">
              {filteredMembers.map((m) => {
                const selected = selectedMember?.id === m.id;
                return <button key={m.id} onClick={() => { setSelectedMember(m); setCreated(null); setError(''); }} className={`rounded-2xl border p-4 text-left transition-all ${selected ? 'border-blue-500 bg-blue-50/50 ring-1 ring-blue-500 shadow-sm' : 'border-slate-100 bg-white hover:bg-slate-50'}`}>
                  <div className="flex items-start justify-between gap-3"><div><p className="font-bold text-slate-900">{m.full_name}</p><p className="text-xs text-slate-500">{m.member_code} · {m.phone}</p></div><StatusBadge tone={m.debt_amount > 0 ? 'red' : 'green'}>{m.debt_amount > 0 ? 'Có công nợ' : 'Có thể bán'}</StatusBadge></div>
                  {m.debt_amount > 0 && <p className="mt-2 text-xs font-semibold text-rose-600">Còn nợ {formatVnd(m.debt_amount)}. Nên thu nợ trước.</p>}
                </button>;
              })}
            </div>
            {filteredMembers.length === 0 && <p className="text-sm text-slate-500 italic">Không tìm thấy hội viên phù hợp.</p>}
          </div>

          <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-2"><Package className="h-5 w-5 text-slate-400" /><h2 className="text-xl font-black text-slate-900">2. Chọn gói / dịch vụ</h2></div>
            <div className="mb-4 flex flex-wrap gap-2">
              {(['ALL', 'MEMBERSHIP', 'PT_PACKAGE', 'GROUP_CLASS_PACKAGE', 'ADDON'] as const).map((key) => <button key={key} onClick={() => setPlanFilter(key)} className={`rounded-full px-4 py-2 text-xs font-bold transition-all ${planFilter === key ? 'bg-blue-600 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>{key === 'ALL' ? 'Tất cả' : planKindLabel[key]}</button>)}
            </div>
            <div className="grid max-h-[420px] gap-3 overflow-y-auto pr-1 md:grid-cols-2">
              {filteredPlans.map((plan) => <button key={plan.id} onClick={() => addPlan(plan)} className="rounded-2xl border border-slate-100 bg-white p-4 text-left shadow-sm transition-all hover:border-blue-200 hover:bg-blue-50">
                <div className="flex items-start justify-between gap-3"><div><p className="font-bold text-slate-900">{plan.name}</p><p className="text-xs text-slate-500">{planKindLabel[plan.plan_kind]} · {plan.duration_days} ngày</p></div><p className="font-extrabold text-blue-700">{formatVnd(Number(plan.price))}</p></div>
                <p className="mt-2 line-clamp-2 text-xs text-slate-500">{(plan.benefits || []).map((b) => `${b.display_label} ${b.quantity} ${b.unit}`).join(' · ') || plan.description || 'Chưa cấu hình quyền lợi'}</p>
              </button>)}
            </div>
          </div>

          <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-2"><FileText className="h-5 w-5 text-slate-400" /><h2 className="text-xl font-black text-slate-900">3. Dịch vụ trong hóa đơn</h2></div>
            {lineItems.length === 0 ? <p className="text-sm text-slate-500 italic">Chưa có gói/dịch vụ nào trong hóa đơn.</p> : <div className="overflow-x-auto rounded-2xl border border-slate-100"><table className="w-full min-w-[700px] text-sm"><thead className="bg-slate-50 text-xs font-black uppercase tracking-wider text-slate-500"><tr><th className="px-4 py-4 text-left">Dịch vụ</th><th className="px-4 py-4 text-left">Loại</th><th className="px-4 py-4 text-right">Đơn giá</th><th className="px-4 py-4 text-center">SL</th><th className="px-4 py-4 text-right">Thành tiền</th><th className="px-4 py-4" /></tr></thead><tbody className="divide-y divide-slate-100">{lineItems.map((item) => <tr key={item.id}><td className="px-4 py-4 font-semibold text-slate-900">{item.name}</td><td className="px-4 py-4 text-slate-600">{planKindLabel[item.planKind]}</td><td className="px-4 py-4 text-right">{formatVnd(item.unitPrice)}</td><td className="px-4 py-4 text-center">1</td><td className="px-4 py-4 text-right font-bold">{formatVnd(item.unitPrice)}</td><td className="px-4 py-4 text-right"><button onClick={() => setLineItems((prev) => prev.filter((x) => x.id !== item.id))} className="rounded-full p-2 text-slate-400 transition-all hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button></td></tr>)}</tbody><tfoot className="bg-slate-50"><tr><td colSpan={4} className="px-4 py-4 text-right font-black">Tạm tính</td><td className="px-4 py-4 text-right text-lg font-extrabold text-blue-700">{formatVnd(total)}</td><td /></tr></tfoot></table></div>}
          </div>

          <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-2"><CreditCard className="h-5 w-5 text-slate-400" /><h2 className="text-xl font-black text-slate-900">4. Thu tiền</h2></div>
            <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
              <div>
                <p className="mb-3 text-xs font-black uppercase tracking-wider text-slate-500">Phương thức thu</p>
                <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
                  {(['CASH', 'TRANSFER', 'CARD'] as PaymentMethod[]).map((m) => <div key={m}><PaymentChoice active={saleMode !== 'DEBT' && paymentMethod === m} title={methodLabel[m]} helper={methodHelper[m]} icon={m === 'CASH' ? <Banknote className="h-5 w-5" /> : m === 'TRANSFER' ? <WalletCards className="h-5 w-5" /> : <CreditCard className="h-5 w-5" />} onClick={() => { setPaymentMethod(m); if (saleMode === 'DEBT') setSaleMode('FULL'); setCreated(null); }} /></div>)}
                </div>
                {needsCashShift && !hasOpenShift && <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold text-amber-800"><AlertTriangle className="mr-2 inline h-4 w-4" />Cần mở ca trước khi nhận tiền mặt.</div>}
              </div>

              <div>
                <p className="mb-3 text-xs font-black uppercase tracking-wider text-slate-500">Trạng thái thanh toán</p>
                <div className="space-y-3">
                  {(['FULL', 'PARTIAL', 'DEBT'] as SaleMode[]).map((mode) => <button key={mode} onClick={() => { setSaleMode(mode); setCreated(null); }} className={`w-full rounded-2xl border px-5 py-4 text-left transition-all ${saleMode === mode ? 'border-blue-500 bg-blue-50/50 ring-1 ring-blue-500 shadow-sm' : 'border-slate-100 bg-white hover:bg-slate-50'}`}><div className="flex items-center justify-between"><span className="font-black text-slate-900">{modeLabel[mode]}</span>{saleMode === mode && <CheckCircle2 className="h-5 w-5 text-blue-600" />}</div><p className="mt-1 text-xs font-semibold text-slate-500">{modeHelper[mode]}</p></button>)}
                </div>
                {saleMode === 'PARTIAL' && <label className="mt-4 block text-sm font-bold text-slate-700">Số tiền thu trước<div className="relative mt-2"><Banknote className="absolute left-3 top-3 h-5 w-5 text-slate-400" /><input type="number" min={0} max={total} value={partialAmount} onChange={(e) => setPartialAmount(Number(e.target.value))} className="h-11 w-full rounded-2xl border border-slate-200 pl-10 pr-3 text-sm font-semibold outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" /></div></label>}
              </div>
            </div>
            {hasExistingDebt && <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-bold text-rose-800"><AlertTriangle className="mr-2 inline h-4 w-4" />Hội viên còn công nợ cũ. Nên thu nợ trước khi bán/gia hạn gói mới.</div>}
            <div className="mt-5 grid gap-4 rounded-2xl bg-slate-50 p-5 text-sm sm:grid-cols-3">
              <MoneyLine label="Tổng hóa đơn" value={total} tone="blue" />
              <MoneyLine label="Đã thu" value={paidAmount} tone="green" />
              <MoneyLine label="Còn công nợ" value={balanceAmount} tone={balanceAmount > 0 ? 'rose' : 'slate'} />
            </div>
          </div>
        </div>

        <aside className="space-y-6 xl:sticky xl:top-24 xl:self-start">
          <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-2"><ReceiptText className="h-5 w-5 text-slate-400" /><h2 className="text-xl font-black text-slate-900">Xem trước hóa đơn</h2></div>
            <div className="rounded-[1.5rem] bg-slate-950 p-5 text-white shadow-lg">
              <p className="text-xs font-bold text-slate-300">Hội viên</p>
              <p className="mt-1 text-2xl font-black">{selectedMember?.full_name || 'Chưa chọn'}</p>
              <p className="text-sm text-slate-300">{selectedMember?.member_code || '—'} · {selectedMember?.phone || '—'}</p>
            </div>
            <div className="mt-5 space-y-4 text-sm">
              <div className="flex items-center justify-between"><span className="font-semibold text-slate-500">Phương thức</span><b className="text-slate-900">{saleMode === 'DEBT' ? 'Ghi công nợ' : methodLabel[paymentMethod]}</b></div>
              <div className="flex items-center justify-between"><span className="font-semibold text-slate-500">Trạng thái</span><StatusBadge tone={balanceAmount > 0 ? 'amber' : 'green'}>{balanceAmount > 0 ? 'Còn công nợ' : 'Thu đủ'}</StatusBadge></div>
              <div className="max-h-[220px] space-y-2 overflow-y-auto rounded-2xl border border-slate-100 p-3">
                {lineItems.length === 0 ? <p className="px-2 py-3 text-slate-500 italic">Chưa có dịch vụ.</p> : lineItems.map((item) => <div key={item.id} className="rounded-xl bg-slate-50 px-3 py-2"><div className="flex justify-between gap-3"><span className="font-bold text-slate-900">{item.name}</span><span className="font-black text-slate-900">{formatVnd(item.unitPrice)}</span></div><p className="mt-0.5 text-xs text-slate-500">{planKindLabel[item.planKind]} × 1</p></div>)}
              </div>
              <div className="rounded-2xl bg-slate-50 p-4 space-y-2">
                <MoneyLine label="Tổng cộng" value={total} tone="blue" />
                <MoneyLine label="Đã thu" value={paidAmount} tone="green" />
                <MoneyLine label="Còn lại" value={balanceAmount} tone={balanceAmount > 0 ? 'rose' : 'slate'} />
              </div>
            </div>
            <button onClick={submitSale} disabled={!canSubmit} className="mt-5 w-full rounded-full bg-blue-600 px-5 py-4 font-black text-white shadow-lg shadow-blue-100 transition-all hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 disabled:grayscale">{submitting ? 'Đang xử lý...' : saleMode === 'FULL' ? 'Xác nhận hóa đơn' : 'Tạo hóa đơn công nợ'}</button>
            <p className="mt-3 text-xs font-semibold leading-relaxed text-slate-500">Công nợ phát sinh từ hóa đơn chưa thu đủ. Khi thu hết, hệ thống tự kích hoạt gói và cấp quyền lợi.</p>
          </div>

          <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-2"><BadgeCheck className="h-5 w-5 text-slate-400" /><h2 className="text-xl font-black text-slate-900">Quyền lợi dự kiến</h2></div>
            {benefitPreview.length === 0 ? <p className="text-sm text-slate-500 italic">Chọn gói để xem quyền lợi dự kiến.</p> : <div className="space-y-3">{benefitPreview.map((b) => <div key={b.type} className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3"><div><p className="font-bold text-slate-900">{benefitIconKey(b.type)} {b.label}</p><p className="mt-1 text-xs text-slate-500">{balanceAmount > 0 ? 'Cấp sau khi tất toán hóa đơn' : 'Cấp sau khi xác nhận'}</p></div><p className="text-lg font-black text-blue-700">{b.quantity} <span className="text-sm font-semibold">{b.unit}</span></p></div>)}</div>}
          </div>

          {created && <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-emerald-500" /><h2 className="text-xl font-black text-slate-900">Kết quả giao dịch</h2></div>
            <div className="space-y-3 text-sm"><p><b className="text-slate-900">Hóa đơn:</b> {created.invoice_code || 'Đã tạo'} · {created.invoice_status_label}</p><p><b className="text-slate-900">Khoản thu:</b> {created.payment_code || 'Chưa thu tiền'}</p><p><b className="text-slate-900">Còn công nợ:</b> <span className="font-bold text-rose-600">{formatVnd(created.balance_amount)}</span></p>{created.entitlements.length > 0 ? <><p><b className="text-slate-900">Quyền lợi đã cấp:</b></p><ul className="list-disc pl-5 text-slate-600">{created.entitlements.map((x, idx) => <li key={`${x}-${idx}`}>{x}</li>)}</ul></> : <p className="text-slate-500 italic">Chưa cấp quyền lợi vì hóa đơn chưa thanh toán đủ.</p>}</div>
          </div>}
        </aside>
      </div>

      <div className="mt-6 rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-2"><FileText className="h-5 w-5 text-slate-400" /><h2 className="text-xl font-black text-slate-900">Hóa đơn gần đây của hội viên</h2></div>
        {recentInvoices.length === 0 ? <p className="text-sm text-slate-500 italic">Chưa có hóa đơn gần đây.</p> : <div className="max-h-[320px] overflow-auto rounded-2xl border border-slate-100"><table className="w-full min-w-[720px] text-sm"><thead className="sticky top-0 bg-slate-50 text-xs font-black uppercase tracking-wider text-slate-500"><tr><th className="px-4 py-4 text-left">Mã HĐ</th><th className="px-4 py-4 text-left">Ngày</th><th className="px-4 py-4 text-right">Tổng tiền</th><th className="px-4 py-4 text-left">Trạng thái</th><th className="px-4 py-4 text-right">Còn lại</th></tr></thead><tbody className="divide-y divide-slate-100">{recentInvoices.map((inv) => <tr key={inv.id}><td className="px-4 py-4 font-bold">{inv.invoice_code}</td><td className="px-4 py-4">{new Date(inv.created_at).toLocaleDateString('vi-VN')}</td><td className="px-4 py-4 text-right font-semibold">{formatVnd(Number(inv.total_amount))}</td><td className="px-4 py-4"><StatusBadge tone={inv.status_label === 'Thanh toán hoàn tất' || inv.status_label === 'Đã thanh toán' ? 'green' : Number(inv.remaining_amount || 0) > 0 ? 'amber' : 'slate'}>{inv.status_label}</StatusBadge></td><td className="px-4 py-4 text-right font-bold text-rose-600">{formatVnd(Number(inv.remaining_amount || 0))}</td></tr>)}</tbody></table></div>}
      </div>
    </DashboardShell>
  );
}
