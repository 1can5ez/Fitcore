import {
  AlertTriangle,
  Banknote,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Coins,
  DoorOpen,
  FileText,
  Receipt,
  RefreshCw,
  ShieldCheck,
  WalletCards,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ReceptionistTopNav } from '../../components/receptionist/ReceptionistTopNav';
import { HttpError } from '../../api/httpClient';
import { shiftApi } from '../../api/adapters/shiftApi';
import type { CashPaymentDto, CurrentShiftResponse, ShiftCloseSummaryDto } from '../../api/types/shift';
import { Alert, EmptyState } from '../../shared/components/business';
import { DashboardShell, PageHeader } from '../../shared/components/layout';
import { Button, Card, Input, Textarea } from '../../shared/components/ui';
import { authService } from '../../services/authService';

function formatCurrency(amount: number | string): string {
  return `${Number(amount || 0).toLocaleString('vi-VN')}đ`;
}

function formatDateTime(value?: string): string {
  if (!value) return '—';
  return new Date(value).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function formatTime(value?: string | null): string {
  if (!value) return '—';
  return value.slice(0, 5);
}

const quickShiftOptions = [
  { name: 'Ca sáng', start: '06:00', end: '14:00' },
  { name: 'Ca chiều', start: '14:00', end: '22:00' },
  { name: 'Ca tối', start: '16:00', end: '23:00' },
];

export function ShiftClosePage() {
  const user = authService.getCurrentUser()!;
  const [data, setData] = useState<CurrentShiftResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [apiMessage, setApiMessage] = useState('');
  const [openingCashAmount, setOpeningCashAmount] = useState('0');
  const [shiftName, setShiftName] = useState('Ca sáng');
  const [scheduledStart, setScheduledStart] = useState('06:00');
  const [scheduledEnd, setScheduledEnd] = useState('14:00');
  const [countedCashAmount, setCountedCashAmount] = useState('0');
  const [varianceReason, setVarianceReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [closeSummary, setCloseSummary] = useState<ShiftCloseSummaryDto | null>(null);

  const loadShift = async () => {
    setLoading(true);
    setLoadError(false);
    setApiMessage('');
    try {
      const response = await shiftApi.getCurrent();
      setData(response);
      setCountedCashAmount(String(response.expected_cash_amount ?? '0'));
    } catch (error) {
      if (error instanceof HttpError && error.status === 404) {
        setData(null);
        setLoadError(false);
        setApiMessage('');
        return;
      }
      const message = error instanceof Error ? error.message : 'Không tải được dữ liệu.';
      setApiMessage(message);
      setData(null);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadShift();
  }, []);

  const expected = Number(data?.expected_cash_amount ?? 0);
  const counted = Number(countedCashAmount || 0);
  const variance = useMemo(() => counted - expected, [counted, expected]);
  const needsReason = Boolean(data) && variance !== 0 && !varianceReason.trim();
  const varianceStatus = variance === 0 ? 'Khớp tiền' : variance > 0 ? 'Thừa tiền' : 'Thiếu tiền';
  const varianceTone = variance === 0 ? 'emerald' : variance > 0 ? 'blue' : 'rose';

  const handleOpenShift = async () => {
    setSubmitting(true);
    setApiMessage('');
    try {
      await shiftApi.open({
        name: shiftName,
        opening_cash_amount: Number(openingCashAmount || 0),
        scheduled_start_time: scheduledStart,
        scheduled_end_time: scheduledEnd,
      });
      setCloseSummary(null);
      await loadShift();
    } catch (error) {
      setApiMessage(error instanceof Error ? error.message : 'Không thể mở ca.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseShift = async () => {
    if (!data) return;
    setSubmitting(true);
    setApiMessage('');
    try {
      const response = await shiftApi.close({
        shift_id: data.shift.id,
        counted_cash_amount: counted,
        variance_reason: varianceReason,
      });
      setCloseSummary(response.close_summary);
      setVarianceReason('');
      await loadShift();
    } catch (error) {
      setApiMessage(error instanceof Error ? error.message : 'Không thể đóng ca.');
    } finally {
      setSubmitting(false);
    }
  };

  const metrics = [
    { label: 'Ca hiện tại', value: data?.shift?.name ?? 'Chưa mở ca', hint: data?.shift?.code ?? 'Bắt đầu ca trước khi thu tiền mặt', icon: DoorOpen, gradient: 'from-sky-500 to-blue-600' },
    { label: 'Tiền đầu ca', value: formatCurrency(data?.shift?.opening_cash_amount ?? 0), hint: 'Quỹ tiền mặt ban đầu', icon: WalletCards, gradient: 'from-indigo-500 to-violet-600' },
    { label: 'Tiền mặt dự kiến', value: formatCurrency(expected), hint: 'Tiền đầu ca + thu tiền mặt', icon: ShieldCheck, gradient: 'from-emerald-500 to-green-600' },
    { label: 'Giao dịch tiền mặt', value: String(data?.cash_payment_count ?? 0), hint: 'Khoản thu trong ca', icon: Receipt, gradient: 'from-amber-500 to-orange-500' },
    { label: 'Trạng thái', value: data?.shift?.status_label ?? 'Chưa có ca', hint: 'Cập nhật theo dữ liệu ca', icon: Clock3, gradient: 'from-rose-500 to-pink-500' },
  ];

  return (
    <DashboardShell topNav={<ReceptionistTopNav active="shift-close" user={user} />}>
      <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <PageHeader
          title="Đóng ca"
          description="Mở ca, theo dõi giao dịch tiền mặt và đối soát số tiền thực đếm cuối ca."
          icon={<DoorOpen className="h-7 w-7" />}
        />
        <button className="inline-flex items-center rounded-full border border-slate-200 bg-white px-5 py-3 text-sm font-black text-slate-700 shadow-sm transition-all hover:bg-slate-50" onClick={() => void loadShift()}><RefreshCw className="mr-2 h-4 w-4" /> Tải lại</button>
      </div>

      <div className="space-y-5">
        {loadError ? (
          <Alert variant="error" title="Không tải được dữ liệu. Vui lòng kiểm tra kết nối máy chủ.">
            <button className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm" onClick={() => void loadShift()}>Thử lại</button>
          </Alert>
        ) : null}
        {apiMessage && !loadError ? <Alert variant="error" title={apiMessage} /> : null}

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {metrics.map((metric) => {
            const Icon = metric.icon;
            return (
              <div key={metric.label} className={`relative min-h-[140px] overflow-hidden rounded-[2rem] bg-gradient-to-br ${metric.gradient} p-6 text-white shadow-lg`}>
                <div className="absolute right-5 top-5 rounded-full bg-white/20 p-4 ring-1 ring-white/30"><Icon className="h-6 w-6" /></div>
                <p className="max-w-[150px] text-sm font-bold opacity-90">{metric.label}</p>
                <p className="mt-6 text-3xl font-black">{metric.value}</p>
                <p className="mt-2 text-xs font-semibold opacity-80">{metric.hint}</p>
              </div>
            );
          })}
        </section>

        {loading ? <div className="rounded-[2rem] border border-slate-100 bg-white p-6 text-sm font-bold text-slate-500 shadow-sm">Đang tải dữ liệu ca...</div> : null}

        {!loading && !data ? (
          <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
            <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
              <div>
                <div className="flex items-center gap-2"><CalendarClock className="h-5 w-5 text-indigo-600" /><h2 className="text-xl font-black text-slate-900">Mở ca làm việc</h2></div>
                <p className="mt-2 text-sm font-semibold text-slate-500">Lễ tân cần mở ca trước khi ghi nhận tiền mặt. Chuyển khoản và thẻ không tính vào tiền mặt cuối ca.</p>

                <div className="mt-6 grid gap-4 sm:grid-cols-3">
                  {quickShiftOptions.map((option) => (
                    <button
                      key={option.name}
                      type="button"
                      onClick={() => { setShiftName(option.name); setScheduledStart(option.start); setScheduledEnd(option.end); }}
                      className={`rounded-2xl border p-4 text-left transition-all ${shiftName === option.name ? 'border-indigo-500 bg-indigo-50 shadow-sm ring-1 ring-indigo-500' : 'border-slate-100 bg-slate-50 hover:bg-white'}`}
                    >
                      <b className="text-slate-900">{option.name}</b>
                      <p className="mt-1 text-xs font-bold text-slate-500">{option.start} - {option.end}</p>
                    </button>
                  ))}
                </div>

                <div className="mt-6 grid gap-5 md:grid-cols-2">
                  <label className="block text-sm font-bold text-slate-700">Tên ca<input className="mt-2 h-12 w-full rounded-full border border-slate-200 px-4 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" value={shiftName} onChange={(e) => setShiftName(e.target.value)} /></label>
                  <label className="block text-sm font-bold text-slate-700">Tiền đầu ca<div className="relative mt-2"><Banknote className="absolute left-4 top-3.5 h-5 w-5 text-slate-400" /><input type="number" className="h-12 w-full rounded-full border border-slate-200 pl-11 pr-4 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" value={openingCashAmount} onChange={(e) => setOpeningCashAmount(e.target.value)} /></div></label>
                  <label className="block text-sm font-bold text-slate-700">Giờ bắt đầu dự kiến<div className="relative mt-2"><Clock3 className="absolute left-4 top-3.5 h-5 w-5 text-slate-400" /><input type="time" className="h-12 w-full rounded-full border border-slate-200 pl-11 pr-4 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" value={scheduledStart} onChange={(e) => setScheduledStart(e.target.value)} /></div></label>
                  <label className="block text-sm font-bold text-slate-700">Giờ kết thúc dự kiến<div className="relative mt-2"><Clock3 className="absolute left-4 top-3.5 h-5 w-5 text-slate-400" /><input type="time" className="h-12 w-full rounded-full border border-slate-200 pl-11 pr-4 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" value={scheduledEnd} onChange={(e) => setScheduledEnd(e.target.value)} /></div></label>
                </div>
                <button className="mt-6 w-full rounded-full bg-blue-600 px-6 py-4 font-black text-white shadow-sm transition-all hover:bg-blue-700 disabled:opacity-50 disabled:grayscale md:w-auto" disabled={submitting} onClick={() => void handleOpenShift()}>{submitting ? 'Đang mở ca...' : 'Mở ca'}</button>
              </div>

              <div className="rounded-[1.5rem] bg-slate-950 p-6 text-white shadow-lg">
                <div className="flex items-center gap-2"><Coins className="h-6 w-6 text-emerald-300" /><h3 className="text-lg font-black">Sổ ca tại quầy</h3></div>
                <div className="mt-6 space-y-4 text-sm font-semibold text-slate-200">
                  <p className="rounded-2xl bg-white/10 p-4">Tiền mặt chỉ gồm các khoản thu bằng tiền mặt trong ca đang mở.</p>
                  <p className="rounded-2xl bg-white/10 p-4">Khi đóng ca, nếu lệch tiền thì cần nhập lý do để quản lý duyệt.</p>
                  <p className="rounded-2xl bg-white/10 p-4">Sau khi đóng ca, ca mới sẽ được mở ở màn Quầy lễ tân hoặc màn này.</p>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {!loading && data ? (
          <section className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
            <div className="space-y-6">
              <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2"><DoorOpen className="h-5 w-5 text-indigo-600" /><h2 className="text-xl font-black text-slate-900">Ca đang mở</h2></div>
                    <p className="mt-2 text-sm font-semibold text-slate-500">Toàn bộ khoản thu tiền mặt sẽ được gắn vào ca này.</p>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-4 py-2 text-xs font-black uppercase tracking-wider text-emerald-700">{data.shift.status_label}</span>
                </div>
                <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <InfoBox label="Lễ tân" value={data.shift.opened_by_name || user.fullName || '—'} />
                  <InfoBox label="Mã ca" value={data.shift.code} />
                  <InfoBox label="Giờ mở" value={formatDateTime(data.shift.opened_at)} />
                  <InfoBox label="Khung giờ dự kiến" value={`${formatTime(data.shift.scheduled_start_time)} - ${formatTime(data.shift.scheduled_end_time)}`} />
                  <InfoBox label="Tiền đầu ca" value={formatCurrency(data.shift.opening_cash_amount)} />
                  <InfoBox label="Tiền mặt đã thu" value={formatCurrency(data.cash_payment_total ?? 0)} tone="emerald" />
                  <InfoBox label="Tiền mặt dự kiến" value={formatCurrency(expected)} tone="blue" />
                  <InfoBox label="Số giao dịch" value={`${data.cash_payment_count} khoản`} />
                </div>
              </div>

              <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-2"><Receipt className="h-5 w-5 text-indigo-600" /><h2 className="text-xl font-black text-slate-900">Giao dịch tiền mặt trong ca</h2></div>
                <p className="mt-2 text-sm font-semibold text-slate-500">Dùng để đối chiếu trước khi nhập số tiền thực đếm.</p>
                <div className="mt-5 max-h-[360px] overflow-y-auto rounded-2xl border border-slate-100">
                  {data.cash_payments.length === 0 ? <EmptyState title="Chưa có giao dịch tiền mặt trong ca." description="Giao dịch sẽ hiển thị ngay khi phát sinh." /> : <CashPaymentsTable payments={data.cash_payments} />}
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="sticky top-24 rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-2"><Banknote className="h-5 w-5 text-emerald-600" /><h2 className="text-xl font-black text-slate-900">Đếm tiền cuối ca</h2></div>
                <p className="mt-2 text-sm font-semibold text-slate-500">Nhập số tiền mặt thực tế trong ngăn kéo sau khi kết thúc ca.</p>
                <div className="mt-6 space-y-5">
                  <label className="block text-sm font-bold text-slate-700">Tiền thực đếm<div className="relative mt-2"><Banknote className="absolute left-4 top-3.5 h-5 w-5 text-slate-400" /><input type="number" className="h-12 w-full rounded-full border border-slate-200 pl-11 pr-4 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" value={countedCashAmount} onChange={(e) => setCountedCashAmount(e.target.value)} /></div></label>
                  <button type="button" className="w-full rounded-full border border-slate-200 bg-white px-5 py-3 font-bold text-slate-700 transition-all hover:bg-slate-50" onClick={() => setCountedCashAmount(String(expected))}>Điền bằng tiền dự kiến</button>

                  {variance !== 0 ? (
                    <label className="block text-sm font-bold text-slate-700">Lý do chênh lệch<textarea className="mt-2 w-full rounded-2xl border border-slate-200 p-4 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" value={varianceReason} onChange={(e) => setVarianceReason(e.target.value)} placeholder="Ví dụ: thừa tiền đầu ca, thu nhầm phương thức, thiếu tiền cần quản lý kiểm tra..." rows={3} /></label>
                  ) : null}

                  <div className={`rounded-2xl border p-5 ${varianceTone === 'emerald' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : varianceTone === 'blue' ? 'border-blue-200 bg-blue-50 text-blue-800' : 'border-rose-200 bg-rose-50 text-rose-800'}`}>
                    <div className="flex items-center gap-2"><CheckCircle2 className={`h-6 w-6 ${varianceTone === 'emerald' ? 'text-emerald-500' : varianceTone === 'blue' ? 'text-blue-500' : 'text-rose-500'}`} /><p className="text-lg font-black">{varianceStatus}</p></div>
                    <div className="mt-4 grid gap-3 text-sm">
                      <p>Tiền mặt dự kiến: <strong className="font-black">{formatCurrency(expected)}</strong></p>
                      <p>Tiền thực đếm: <strong className="font-black">{formatCurrency(counted)}</strong></p>
                      <p>Chênh lệch: <strong className="font-black">{formatCurrency(variance)}</strong></p>
                    </div>
                    {needsReason ? <p className="mt-4 flex items-center gap-2 text-xs font-black text-rose-700"><AlertTriangle className="h-5 w-5" /> Nhập lý do chênh lệch trước khi đóng ca.</p> : null}
                  </div>

                  <button disabled={submitting || needsReason} onClick={() => void handleCloseShift()} className="w-full rounded-full bg-emerald-600 px-6 py-4 font-black text-white shadow-sm transition-all hover:bg-emerald-700 disabled:opacity-50 disabled:grayscale">{submitting ? 'Đang đóng ca...' : 'Xác nhận đóng ca'}</button>
                </div>
              </div>

              {closeSummary ? (
                <div className="rounded-[2rem] border border-emerald-200 bg-emerald-50 p-6 text-sm shadow-sm">
                  <div className="mb-4 flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-emerald-600" /><p className="text-lg font-black text-emerald-900">Đã ghi nhận đóng ca</p></div>
                  <div className="space-y-3 font-semibold text-emerald-800">
                    <p>Trạng thái: <strong className="font-black text-emerald-900">{closeSummary.status_label}</strong></p>
                    <p>Tiền dự kiến: <strong className="font-black text-emerald-900">{formatCurrency(closeSummary.expected_cash_amount)}</strong></p>
                    <p>Tiền thực đếm: <strong className="font-black text-emerald-900">{formatCurrency(closeSummary.counted_cash_amount)}</strong></p>
                    <p>Chênh lệch: <strong className="font-black text-emerald-900">{formatCurrency(closeSummary.variance_amount)}</strong></p>
                    {closeSummary.status_label === 'Chờ quản lý duyệt' ? <p className="mt-4 text-xs font-black uppercase tracking-wider text-emerald-700">Quản lý sẽ kiểm tra và xác nhận chênh lệch.</p> : null}
                  </div>
                </div>
              ) : null}
            </div>
          </section>
        ) : null}
      </div>
    </DashboardShell>
  );
}

function InfoBox({ label, value, tone = 'slate' }: { label: string; value: string; tone?: 'slate' | 'emerald' | 'blue' }) {
  const toneClass = tone === 'emerald' ? 'bg-emerald-50 border border-emerald-100 text-emerald-800' : tone === 'blue' ? 'bg-blue-50 border border-blue-100 text-blue-800' : 'bg-slate-50 border border-slate-100 text-slate-900';
  return <div className={`rounded-2xl p-4 shadow-sm ${toneClass}`}><p className="text-xs font-black uppercase tracking-wider text-slate-500">{label}</p><p className="mt-1 text-sm font-black">{value}</p></div>;
}

function CashPaymentsTable({ payments }: { payments: CashPaymentDto[] }) {
  return (
    <table className="min-w-full text-sm">
      <thead className="sticky top-0 bg-slate-50 text-left text-xs font-black uppercase tracking-wider text-slate-500">
        <tr><th className="px-4 py-4">Thời gian</th><th className="px-4 py-4">Hóa đơn</th><th className="px-4 py-4">Hội viên</th><th className="px-4 py-4 text-right">Số tiền</th></tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {payments.map((payment) => (
          <tr key={payment.id} className="transition-all hover:bg-slate-50/50">
            <td className="px-4 py-4">{formatDateTime(payment.paid_at)}</td>
            <td className="px-4 py-4 font-black text-slate-900">{payment.invoice_code || `HĐ #${payment.invoice_id}`}</td>
            <td className="px-4 py-4 font-semibold text-slate-600">{payment.member_name || payment.member_code || '—'}</td>
            <td className="px-4 py-4 text-right font-black text-emerald-700">{formatCurrency(payment.amount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
