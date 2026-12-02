import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  FileCheck2,
  Filter,
  ReceiptText,
  RefreshCw,
  Search,
  ShieldCheck,
  UserRound,
  WalletCards,
  XCircle,
} from 'lucide-react';
import { managerShiftApi } from '../../api/adapters/managerShiftApi';
import type { ShiftApprovalDetailResponse, ShiftHistoryItem, ShiftOverviewResponse } from '../../api/types/managerShift';
import { authService } from '../../services/authService';
import { DashboardShell, ManagerTopNav, PageHeader } from '../../shared/components/layout';

type TabKey = 'pending' | 'history';

type Tone = 'blue' | 'emerald' | 'amber' | 'rose';

const toneClasses: Record<Tone, string> = {
  blue: 'from-blue-500 to-sky-600 shadow-blue-500/20',
  emerald: 'from-emerald-500 to-green-600 shadow-emerald-500/20',
  amber: 'from-amber-400 to-orange-500 shadow-amber-500/20',
  rose: 'from-rose-500 to-orange-500 shadow-rose-500/20',
};

const fmt = (value: string | number | null | undefined) => new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
}).format(Number(value || 0));

const fmtDateTime = (value?: string | null) => value ? new Date(value).toLocaleString('vi-VN') : '—';

const varianceText = (value: string | number | null | undefined) => {
  const amount = Number(value || 0);
  if (amount > 0) return `Thừa ${fmt(amount)}`;
  if (amount < 0) return `Thiếu ${fmt(Math.abs(amount))}`;
  return 'Khớp tiền';
};

const statusTone = (status: string) => {
  if (status === 'APPROVED' || status === 'BALANCED') return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  if (status === 'REJECTED') return 'border-rose-200 bg-rose-50 text-rose-700';
  return 'border-amber-200 bg-amber-50 text-amber-700';
};

function ReconciliationKpi({ label, value, hint, icon, tone }: { label: string; value: string; hint: string; icon: ReactNode; tone: Tone }) {
  return (
    <article className={`relative flex min-h-[150px] overflow-hidden rounded-2xl bg-gradient-to-br p-5 text-white shadow-xl ${toneClasses[tone]}`}>
      <div className="absolute right-0 top-0 h-24 w-24 -translate-y-8 translate-x-8 rounded-full bg-white/15" />
      <div className="relative z-10 flex w-full flex-col justify-between gap-4">
        <div className="flex items-start justify-between gap-4">
          <p className="max-w-[150px] text-sm font-bold leading-5 text-white/90">{label}</p>
          <div className="rounded-2xl bg-white/18 p-3 backdrop-blur-sm">{icon}</div>
        </div>
        <div>
          <p className="text-2xl font-black leading-tight lg:text-3xl">{value}</p>
          <p className="mt-2 text-xs font-semibold text-white/85">{hint}</p>
        </div>
      </div>
    </article>
  );
}

export function ShiftReconciliationPage() {
  const user = authService.getCurrentUser()!;
  const [tab, setTab] = useState<TabKey>('pending');
  const [overview, setOverview] = useState<ShiftOverviewResponse | null>(null);
  const [history, setHistory] = useState<ShiftHistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [selected, setSelected] = useState<ShiftHistoryItem | null>(null);
  const [detail, setDetail] = useState<ShiftApprovalDetailResponse | null>(null);
  const [note, setNote] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = async (nextPage = page) => {
    setLoading(true);
    setError('');
    try {
      const params = {
        q,
        status: tab === 'pending' ? 'PENDING_APPROVAL' : status,
        date_from: dateFrom,
        date_to: dateTo,
        page: String(nextPage),
        page_size: String(pageSize),
      };
      const [overviewResp, historyResp] = await Promise.all([
        managerShiftApi.getOverview({ date_from: dateFrom, date_to: dateTo }),
        managerShiftApi.getHistory(params),
      ]);
      setOverview(overviewResp);
      setHistory(historyResp.items || []);
      setTotal(historyResp.count || 0);
      setPage(historyResp.page || nextPage);
      setSelected((current) => {
        if (!historyResp.items.length) return null;
        if (current) {
          const matched = historyResp.items.find((item) => item.id === current.id);
          if (matched) return matched;
        }
        return historyResp.items[0];
      });
    } catch {
      setError('Không tải được dữ liệu đối soát ca. Vui lòng kiểm tra kết nối máy chủ.');
      setHistory([]);
      setTotal(0);
      setSelected(null);
      setDetail(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { setPage(1); void load(1); }, [tab]);

  useEffect(() => {
    if (!selected) {
      setDetail(null);
      return;
    }
    managerShiftApi.getApprovalDetail(selected.shift_id).then(setDetail).catch(() => setDetail(null));
  }, [selected]);

  const kpi = useMemo(() => {
    const pending = Number(overview?.pending_approvals || 0);
    const variance = Number(overview?.total_variance || 0);
    return {
      pending,
      open: Number(overview?.open_shifts || 0),
      variance,
      cashToday: Number(overview?.cash_today || 0),
      balanced: Number(overview?.balanced_closes || 0),
      approved: Number(overview?.approved_closes || 0),
    };
  }, [overview]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  const handleFilter = () => {
    setPage(1);
    void load(1);
  };

  const handleReset = () => {
    setQ('');
    setStatus('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
    setTimeout(() => void load(1), 0);
  };

  const handleApprove = async () => {
    if (!detail) return;
    try {
      setError('');
      const resp = await managerShiftApi.approve(detail.close_summary.id, note);
      setSuccess(resp.message);
      setNote('');
      await load(page);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không duyệt được biên bản.');
    }
  };

  const handleReject = async () => {
    if (!detail) return;
    if (!note.trim()) {
      setError('Vui lòng nhập ghi chú trước khi từ chối.');
      return;
    }
    try {
      setError('');
      const resp = await managerShiftApi.reject(detail.close_summary.id, note);
      setSuccess(resp.message);
      setNote('');
      await load(page);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không từ chối được biên bản.');
    }
  };

  const currentStatus = detail?.close_summary.status || '';
  const canApproveReject = currentStatus === 'PENDING_APPROVAL';

  return (
    <DashboardShell topNav={<ManagerTopNav active="shifts" user={user} />}>
      <div className="space-y-6 pt-1">
        <PageHeader
          title="Đối soát ca"
          description="Kiểm tra tiền mặt theo ca lễ tân, xử lý chênh lệch và lưu vết duyệt ca."
          icon={<ClipboardCheck className="h-7 w-7" />}
        />

        {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">{error}</div> : null}
        {success ? <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">{success}</div> : null}

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <ReconciliationKpi label="Ca đang mở" value={String(kpi.open)} hint="Ca lễ tân đang vận hành" icon={<Clock3 className="h-6 w-6" />} tone="blue" />
          <ReconciliationKpi label="Chờ quản lý duyệt" value={String(kpi.pending)} hint="Ca có chênh lệch tiền mặt" icon={<AlertTriangle className="h-6 w-6" />} tone="amber" />
          <ReconciliationKpi label="Tiền mặt hôm nay" value={fmt(kpi.cashToday)} hint="Khoản thu tiền mặt trong ngày" icon={<Banknote className="h-6 w-6" />} tone="emerald" />
          <ReconciliationKpi label="Chênh lệch cần theo dõi" value={fmt(kpi.variance)} hint={varianceText(kpi.variance)} icon={<ShieldCheck className="h-6 w-6" />} tone="rose" />
        </section>

        <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-2 text-lg font-extrabold text-slate-900"><Filter className="h-5 w-5 text-slate-500" /> Bộ lọc đối soát</div>
          <div className="grid gap-3 lg:grid-cols-[auto_1fr_auto_auto_auto_auto] lg:items-end">
            <div className="flex rounded-2xl bg-slate-100 p-1">
              {[
                ['pending', 'Chờ duyệt'],
                ['history', 'Lịch sử ca'],
              ].map(([key, label]) => <button key={key} onClick={() => setTab(key as TabKey)} className={`rounded-xl px-4 py-2 text-sm font-black ${tab === key ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'}`}>{label}</button>)}
            </div>
            <label className="text-xs font-bold text-slate-500">Tìm kiếm
              <div className="relative mt-1"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Mã ca, tên ca, lễ tân..." className="h-11 w-full rounded-xl border border-slate-200 pl-9 pr-3 text-sm font-semibold outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50" /></div>
            </label>
            {tab === 'history' ? <label className="text-xs font-bold text-slate-500">Trạng thái
              <select value={status} onChange={(e) => setStatus(e.target.value)} className="mt-1 h-11 rounded-xl border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50">
                <option value="">Tất cả</option>
                <option value="PENDING_APPROVAL">Chờ duyệt</option>
                <option value="APPROVED">Đã duyệt</option>
                <option value="REJECTED">Từ chối</option>
                <option value="BALANCED">Khớp tiền</option>
              </select>
            </label> : null}
            <label className="text-xs font-bold text-slate-500">Từ ngày<input value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} type="date" className="mt-1 h-11 rounded-xl border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50" /></label>
            <label className="text-xs font-bold text-slate-500">Đến ngày<input value={dateTo} onChange={(e) => setDateTo(e.target.value)} type="date" className="mt-1 h-11 rounded-xl border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50" /></label>
            <div className="flex gap-2">
              <button onClick={handleFilter} className="inline-flex h-11 items-center gap-2 rounded-full bg-blue-600 px-4 text-sm font-black text-white shadow-lg shadow-blue-500/20"><RefreshCw className="h-4 w-4" /> Lọc</button>
              <button onClick={handleReset} className="h-11 rounded-full border border-slate-200 px-4 text-sm font-black text-slate-700">Đặt lại</button>
            </div>
          </div>
        </section>

        <section className="grid gap-5 xl:grid-cols-[0.95fr_1.05fr]">
          <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900">{tab === 'pending' ? 'Ca cần xử lý' : 'Lịch sử đóng ca'}</h2>
                <p className="text-xs font-semibold text-slate-500">Hiển thị {history.length}/{total} biên bản, danh sách có phân trang để không kéo dài trang.</p>
              </div>
              {loading ? <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">Đang tải</span> : null}
            </div>
            {!loading && history.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center text-sm font-semibold text-slate-500">Không có ca phù hợp bộ lọc.</div> : null}
            <div className="max-h-[620px] space-y-3 overflow-y-auto pr-2">
              {history.map((item) => {
                const selectedItem = selected?.id === item.id;
                const variance = Number(item.variance_amount || 0);
                return <button key={item.id} onClick={() => setSelected(item)} className={`w-full rounded-2xl border p-4 text-left transition ${selectedItem ? 'border-blue-300 bg-blue-50 shadow-sm ring-2 ring-blue-100' : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-black text-slate-900">{item.shift_code} · {item.shift_name}</p>
                      <p className="mt-1 text-xs font-semibold text-slate-500">Lễ tân: {item.closed_by_name || item.opened_by_name || '—'} · {fmtDateTime(item.closed_at)}</p>
                    </div>
                    <span className={`rounded-full border px-2.5 py-1 text-xs font-black ${statusTone(item.status)}`}>{item.status_label}</span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-2xl bg-white/70 p-3 text-sm">
                    <p><span className="text-xs font-bold text-slate-500">Dự kiến</span><br/><strong>{fmt(item.expected_cash_amount)}</strong></p>
                    <p><span className="text-xs font-bold text-slate-500">Thực đếm</span><br/><strong>{fmt(item.counted_cash_amount)}</strong></p>
                    <p><span className="text-xs font-bold text-slate-500">Chênh lệch</span><br/><strong className={variance < 0 ? 'text-rose-600' : variance > 0 ? 'text-emerald-600' : 'text-slate-800'}>{variance > 0 ? '+' : ''}{fmt(item.variance_amount)}</strong></p>
                  </div>
                  {item.variance_reason ? <p className="mt-2 line-clamp-2 text-sm font-semibold text-slate-600">Lý do: {item.variance_reason}</p> : null}
                </button>;
              })}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-sm font-bold text-slate-600">
              <button disabled={page <= 1} onClick={() => { const next = page - 1; setPage(next); void load(next); }} className="rounded-xl border border-slate-200 px-4 py-2 disabled:opacity-40">Trước</button>
              <span>Trang {page}/{pageCount}</span>
              <button disabled={page >= pageCount} onClick={() => { const next = page + 1; setPage(next); void load(next); }} className="rounded-xl border border-slate-200 px-4 py-2 disabled:opacity-40">Sau</button>
            </div>
          </div>

          <div className="sticky top-24 self-start rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
            {!detail ? <div className="flex items-center gap-2 rounded-2xl bg-slate-50 p-6 text-sm font-semibold text-slate-500"><AlertTriangle className="h-4 w-4" />Chọn một ca để xem chi tiết.</div> : <div className="max-h-[760px] space-y-4 overflow-y-auto pr-2">
              <div className="rounded-[1.25rem] bg-slate-950 p-5 text-white">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-white/60">BIÊN BẢN ĐÓNG CA</p>
                    <h2 className="mt-1 text-xl font-black">{detail.shift.code}</h2>
                    <p className="mt-1 text-sm font-semibold text-white/70">{detail.shift.name} · {detail.shift.opened_by_name}</p>
                  </div>
                  <span className={`rounded-full border px-3 py-1 text-xs font-black ${statusTone(detail.close_summary.status)}`}>{detail.close_summary.status_label}</span>
                </div>
              </div>

              <section className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-bold text-slate-500">Mở ca</p><strong>{fmtDateTime(detail.shift.opened_at)}</strong></div>
                <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-bold text-slate-500">Đóng ca</p><strong>{fmtDateTime(detail.close_summary.closed_at)}</strong></div>
                <div className="rounded-2xl bg-blue-50 p-4"><p className="text-xs font-bold text-blue-600">Tiền dự kiến</p><strong>{fmt(detail.close_summary.expected_cash_amount)}</strong></div>
                <div className="rounded-2xl bg-emerald-50 p-4"><p className="text-xs font-bold text-emerald-600">Tiền thực đếm</p><strong>{fmt(detail.close_summary.counted_cash_amount)}</strong></div>
                <div className="col-span-2 rounded-2xl bg-amber-50 p-4"><p className="text-xs font-bold text-amber-700">Chênh lệch</p><strong>{varianceText(detail.close_summary.variance_amount)}</strong></div>
              </section>

              <section className="rounded-2xl border border-slate-100 bg-white p-4 text-sm">
                <h3 className="flex items-center gap-2 font-black text-slate-900"><ReceiptText className="h-4 w-4 text-slate-500" /> Giao dịch tiền mặt trong ca</h3>
                {detail.cash_payments.length === 0 ? <p className="mt-2 text-slate-500">Không có giao dịch tiền mặt.</p> : <div className="mt-3 max-h-64 overflow-auto rounded-xl border border-slate-100">
                  <table className="min-w-full text-sm"><thead className="sticky top-0 bg-slate-50 text-left text-slate-500"><tr><th className="px-3 py-2">Thời gian</th><th className="px-3 py-2">Hóa đơn</th><th className="px-3 py-2">Hội viên</th><th className="px-3 py-2 text-right">Số tiền</th></tr></thead><tbody>
                    {detail.cash_payments.map((payment) => <tr key={payment.id} className="border-t border-slate-100"><td className="px-3 py-2">{fmtDateTime(payment.paid_at)}</td><td className="px-3 py-2 font-bold">{payment.invoice_code || `HĐ #${payment.invoice_id}`}</td><td className="px-3 py-2">{payment.member_name || '—'}</td><td className="px-3 py-2 text-right font-black">{fmt(payment.amount)}</td></tr>)}
                  </tbody></table>
                </div>}
              </section>

              <section className="rounded-2xl border border-slate-100 bg-slate-50 p-4 text-sm">
                <h3 className="mb-3 flex items-center gap-2 font-black text-slate-900"><UserRound className="h-4 w-4 text-slate-500" /> Ghi chú xử lý</h3>
                {detail.close_summary.variance_reason ? <p className="mb-2 rounded-xl bg-white p-3 text-slate-700"><strong>Lý do lễ tân:</strong> {detail.close_summary.variance_reason}</p> : null}
                {detail.close_summary.manager_note ? <p className="mb-2 rounded-xl bg-white p-3 text-slate-700"><strong>Ghi chú quản lý:</strong> {detail.close_summary.manager_note}</p> : null}
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Ví dụ: đã kiểm tra biên lai, chấp nhận chênh lệch..." className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50" />
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <button disabled={!canApproveReject} onClick={() => void handleApprove()} className="inline-flex items-center justify-center gap-2 rounded-full bg-emerald-600 px-4 py-2.5 text-sm font-black text-white disabled:opacity-50"><CheckCircle2 className="h-4 w-4" /> Duyệt ca</button>
                  <button disabled={!canApproveReject} onClick={() => void handleReject()} className="inline-flex items-center justify-center gap-2 rounded-full bg-rose-600 px-4 py-2.5 text-sm font-black text-white disabled:opacity-50"><XCircle className="h-4 w-4" /> Từ chối</button>
                </div>
                {!canApproveReject ? <p className="mt-2 text-xs font-semibold text-slate-500"><FileCheck2 className="mr-1 inline h-3.5 w-3.5" />Biên bản này đã được xử lý, chỉ còn xem lịch sử.</p> : null}
              </section>
            </div>}
          </div>
        </section>
      </div>
    </DashboardShell>
  );
}
