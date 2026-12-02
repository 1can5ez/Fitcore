import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AlertTriangle, Banknote, CreditCard, FileText, Info, ReceiptText, Search, Wallet } from 'lucide-react';
import { managerFinanceApi } from '../../api/adapters/managerFinanceApi';
import { DashboardShell, ManagerTopNav, PageHeader } from '../../shared/components/layout';
import { SectionCard, StatCard, StatusBadge } from '../../shared/components/business';
import { authService } from '../../services/authService';

const formatVnd = (v: number | string) => `${new Intl.NumberFormat('vi-VN').format(Number(v || 0))} đ`;
const formatDateTime = (value?: string) => value ? new Date(value).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';

const PAGE_SIZE = 14;
type TabKey = 'invoices' | 'payments' | 'debts';

type InvoiceRow = {
  id: number;
  invoice_code: string;
  member_code: string;
  member_name: string;
  created_at: string;
  total_amount: number;
  paid_amount: number;
  remaining_amount: number;
  status: string;
  status_label: string;
  item_count?: number;
};

type PaymentRow = {
  id: number;
  payment_code?: string;
  invoice_id: number;
  invoice_code: string;
  member_code: string;
  member_name: string;
  amount: number;
  payment_method: string;
  payment_method_label: string;
  status_label?: string;
  paid_at: string;
  shift_label?: string;
  collected_by?: string;
  transaction_ref?: string;
};

type DebtRow = {
  invoice_id: number;
  invoice_code: string;
  member_code: string;
  member_name: string;
  total_amount: number;
  paid_amount: number;
  remaining_amount: number;
  days_open: number;
  status_label: string;
};

function tabLabel(tab: TabKey) {
  if (tab === 'invoices') return 'Hóa đơn';
  if (tab === 'payments') return 'Khoản thu';
  return 'Công nợ';
}

function methodTone(method?: string) {
  if (method === 'CASH') return 'amber';
  if (method === 'TRANSFER') return 'blue';
  return 'slate';
}

function FinanceTable({ children }: { children: ReactNode }) {
  return <div className="max-h-[560px] overflow-auto rounded-2xl border border-slate-200 bg-white">
    {children}
  </div>;
}

function Pager({ page, total, onPage }: { page: number; total: number; onPage: (next: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return <div className="mt-3 flex items-center justify-between text-sm font-bold text-slate-600">
    <span>Trang {page}/{pages} · Hiển thị {Math.min(PAGE_SIZE, total)} dòng mỗi trang</span>
    <div className="flex gap-2">
      <button disabled={page <= 1} onClick={() => onPage(page - 1)} className="rounded-xl border border-slate-200 px-3 py-2 disabled:opacity-40">Trước</button>
      <button disabled={page >= pages} onClick={() => onPage(page + 1)} className="rounded-xl border border-slate-200 px-3 py-2 disabled:opacity-40">Sau</button>
    </div>
  </div>;
}

export function PaymentsManagementPage() {
  const user = authService.getCurrentUser();
  const [tab, setTab] = useState<TabKey>('invoices');
  const [summary, setSummary] = useState<any>(null);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [debts, setDebts] = useState<DebtRow[]>([]);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<number | null>(null);
  const [selectedPaymentId, setSelectedPaymentId] = useState<number | null>(null);
  const [selectedDebtInvoiceId, setSelectedDebtInvoiceId] = useState<number | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);

  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const buildParams = (opts?: { includeStatus?: boolean; includePaymentMethod?: boolean }) => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (dateFrom) params.set('date_from', dateFrom);
    if (dateTo) params.set('date_to', dateTo);
    if (opts?.includeStatus && status) params.set('status', status);
    if (opts?.includePaymentMethod && paymentMethod) params.set('payment_method', paymentMethod);
    return params.toString();
  };

  const loadSummary = async () => {
    const s = await managerFinanceApi.summary();
    setSummary(s);
  };

  const selectFirst = (tabKey: TabKey, rows: InvoiceRow[] | PaymentRow[] | DebtRow[]) => {
    if (tabKey === 'invoices') {
      const first = rows[0] as InvoiceRow | undefined;
      setSelectedInvoiceId(first?.id ?? null);
      setSelectedPaymentId(null);
      setSelectedDebtInvoiceId(null);
      if (!first) setDetail(null);
      return;
    }
    if (tabKey === 'payments') {
      const first = rows[0] as PaymentRow | undefined;
      setSelectedPaymentId(first?.id ?? null);
      setSelectedInvoiceId(first?.invoice_id ?? null);
      setSelectedDebtInvoiceId(null);
      if (!first) setDetail(null);
      return;
    }
    const first = rows[0] as DebtRow | undefined;
    setSelectedDebtInvoiceId(first?.invoice_id ?? null);
    setSelectedInvoiceId(first?.invoice_id ?? null);
    setSelectedPaymentId(null);
    if (!first) setDetail(null);
  };

  const loadData = async (tabKey: TabKey) => {
    setLoading(true);
    setError('');
    setPage(1);
    try {
      await loadSummary();
      if (tabKey === 'invoices') {
        const res = await managerFinanceApi.invoices(buildParams({ includeStatus: true }));
        const rows = res.items || [];
        setInvoices(rows);
        selectFirst(tabKey, rows);
      } else if (tabKey === 'payments') {
        const res = await managerFinanceApi.payments(buildParams({ includePaymentMethod: true }));
        const rows = res.items || [];
        setPayments(rows);
        selectFirst(tabKey, rows);
      } else {
        const res = await managerFinanceApi.debts(buildParams());
        const rows = res.items || [];
        setDebts(rows);
        selectFirst(tabKey, rows);
      }
    } catch {
      setError('Không thể tải dữ liệu tài chính. Vui lòng thử lại.');
      setDetail(null);
    } finally {
      setLoading(false);
    }
  };

  const resetFilters = () => {
    setQ('');
    setStatus('');
    setPaymentMethod('');
    setDateFrom('');
    setDateTo('');
    setTimeout(() => { void loadData(tab); }, 0);
  };

  useEffect(() => { void loadData(tab); }, [tab]);

  useEffect(() => {
    if (!selectedInvoiceId) {
      setDetail(null);
      return;
    }
    managerFinanceApi.invoiceDetail(selectedInvoiceId).then(setDetail).catch(() => setDetail(null));
  }, [selectedInvoiceId]);

  const activeRows = useMemo(() => tab === 'invoices' ? invoices : tab === 'payments' ? payments : debts, [tab, invoices, payments, debts]);
  const pagedRows = useMemo(() => activeRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), [activeRows, page]);
  const detailTitle = tab === 'invoices' ? 'Chi tiết hóa đơn' : tab === 'payments' ? 'Chi tiết khoản thu liên quan' : 'Chi tiết công nợ';

  if (!user) return null;

  return <DashboardShell topNav={<ManagerTopNav active="payments" user={user} />}>
    <PageHeader title="Tài chính" description="Quản lý hóa đơn, khoản thu thực tế và công nợ từ dữ liệu bán gói, thanh toán và ca làm việc." icon={<CreditCard className="h-7 w-7" />} />

    {error && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Doanh thu hôm nay" value={formatVnd(summary?.revenue_today || 0)} helper="Tổng tiền đã thu hôm nay" tone="green" icon={Wallet} />
      <StatCard label="Doanh thu tháng" value={formatVnd(summary?.revenue_month || 0)} helper="Từ các khoản thu thực tế" tone="blue" icon={CreditCard} />
      <StatCard label="Hóa đơn hoàn tất" value={String(summary?.paid_invoices_count || 0)} helper="Đã thu đủ tiền" tone="cyan" icon={FileText} />
      <StatCard label="Công nợ mở" value={formatVnd(summary?.open_debt_amount || 0)} helper="Hóa đơn còn phải thu" tone="amber" icon={Wallet} />
    </section>

    <section className="grid grid-cols-1 gap-3 xl:grid-cols-3">
      <article className="rounded-2xl border border-blue-100 bg-blue-50/70 p-4 text-sm text-blue-900">
        <p className="mb-1 flex items-center gap-2 font-black"><ReceiptText className="h-4 w-4" />Hóa đơn</p>
        <p>Là chứng từ ghi nhận hội viên đã mua gói/dịch vụ và tổng số tiền cần thu.</p>
      </article>
      <article className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4 text-sm text-emerald-900">
        <p className="mb-1 flex items-center gap-2 font-black"><Banknote className="h-4 w-4" />Khoản thu</p>
        <p>Là từng lần nhận tiền thực tế: tiền mặt, thẻ hoặc chuyển khoản. Một hóa đơn có thể có nhiều khoản thu.</p>
      </article>
      <article className="rounded-2xl border border-amber-100 bg-amber-50/80 p-4 text-sm text-amber-900">
        <p className="mb-1 flex items-center gap-2 font-black"><AlertTriangle className="h-4 w-4" />Công nợ</p>
        <p>Là phần tiền còn thiếu của hóa đơn. Lễ tân xử lý thu nợ, quản lý theo dõi tổng quan.</p>
      </article>
    </section>

    <div className="flex flex-wrap gap-2">
      {([
        ['invoices', 'Hóa đơn', ReceiptText],
        ['payments', 'Khoản thu', Banknote],
        ['debts', 'Công nợ', AlertTriangle],
      ] as const).map(([k, l, Icon]) => <button key={k} onClick={() => setTab(k as TabKey)} className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-black transition ${tab === k ? 'bg-blue-600 text-white shadow-lg shadow-blue-100' : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}><Icon className="h-4 w-4" />{l}</button>)}
    </div>

    <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-center gap-2 font-black text-slate-900"><Search className="h-4 w-4" /><h3>Bộ lọc nhanh</h3></div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
        <label className="text-xs font-semibold text-slate-600 space-y-1"><span>Tìm kiếm</span>
          <div className="relative"><Search className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Mã hóa đơn, hội viên, SĐT..." className="h-11 w-full rounded-full border border-slate-200 pl-10 pr-3 text-sm font-semibold outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" /></div>
        </label>

        {tab === 'invoices' && <label className="text-xs font-semibold text-slate-600 space-y-1"><span>Trạng thái hóa đơn</span>
          <div className="relative"><FileText className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" /><select value={status} onChange={(e) => setStatus(e.target.value)} className="h-11 w-full rounded-full border border-slate-200 bg-white pl-10 pr-3 text-sm font-semibold outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100">
            <option value="">Tất cả trạng thái</option><option value="PAID">Đã thu đủ</option><option value="PARTIAL">Thu một phần</option><option value="UNPAID">Chưa thu</option>
          </select></div>
        </label>}

        {tab === 'payments' && <label className="text-xs font-semibold text-slate-600 space-y-1"><span>Phương thức thu</span>
          <div className="relative"><Wallet className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" /><select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="h-11 w-full rounded-full border border-slate-200 bg-white pl-10 pr-3 text-sm font-semibold outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100">
            <option value="">Tất cả phương thức</option><option value="CASH">Tiền mặt</option><option value="CARD">Thẻ</option><option value="TRANSFER">Chuyển khoản</option>
          </select></div>
        </label>}

        <label className="text-xs font-semibold text-slate-600 space-y-1"><span>Từ ngày</span>
          <div className="relative"><input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-11 w-full rounded-full border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" lang="vi" /></div>
        </label>

        <label className="text-xs font-semibold text-slate-600 space-y-1"><span>Đến ngày</span>
          <div className="relative"><input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-11 w-full rounded-full border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" lang="vi" /></div>
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={() => void loadData(tab)} className="h-11 rounded-full bg-blue-600 px-6 text-sm font-black text-white shadow-sm transition hover:bg-blue-700">Lọc</button>
        <button onClick={resetFilters} className="h-11 rounded-full border border-slate-200 px-6 text-sm font-black text-slate-700 transition hover:bg-slate-50">Đặt lại</button>
      </div>
    </section>

    <section className="grid grid-cols-1 gap-5 xl:grid-cols-[1.25fr_0.75fr]">
      <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-2 font-black text-slate-900"><FileText className="h-4 w-4" /><h3>Danh sách {tabLabel(tab).toLowerCase()}</h3></div>
        {loading ? <p className="rounded-2xl bg-slate-50 p-5 text-sm font-semibold text-slate-500">Đang tải dữ liệu...</p> : <>
          <FinanceTable>
            {tab === 'invoices' && <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Mã hóa đơn', 'Hội viên', 'Tổng tiền', 'Đã thu', 'Còn nợ', 'Trạng thái'].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100">{(pagedRows as InvoiceRow[]).length === 0 ? <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">Chưa có hóa đơn phù hợp.</td></tr> : (pagedRows as InvoiceRow[]).map((x) => <tr key={x.id} onClick={() => setSelectedInvoiceId(x.id)} className={`cursor-pointer ${selectedInvoiceId === x.id ? 'bg-blue-50' : 'hover:bg-slate-50'}`}><td className="px-4 py-3 font-black text-slate-900">{x.invoice_code}</td><td className="px-4 py-3"><b>{x.member_name}</b><p className="text-xs text-slate-500">{x.member_code}</p></td><td className="px-4 py-3 font-semibold text-slate-800">{formatVnd(x.total_amount)}</td><td className="px-4 py-3 text-emerald-700 font-semibold">{formatVnd(x.paid_amount)}</td><td className="px-4 py-3 font-bold text-rose-600">{formatVnd(x.remaining_amount)}</td><td className="px-4 py-3"><StatusBadge tone={x.status === 'PAID' ? 'green' : x.status === 'PARTIAL' ? 'amber' : 'red'}>{x.status_label}</StatusBadge></td></tr>)}</tbody>
            </table>}
            {tab === 'payments' && <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Mã thu', 'Hóa đơn', 'Hội viên', 'Số tiền', 'Phương thức', 'Thời gian'].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100">{(pagedRows as PaymentRow[]).length === 0 ? <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">Chưa có khoản thu phù hợp.</td></tr> : (pagedRows as PaymentRow[]).map((x) => <tr key={x.id} onClick={() => { setSelectedPaymentId(x.id); setSelectedInvoiceId(x.invoice_id); }} className={`cursor-pointer ${selectedPaymentId === x.id ? 'bg-blue-50' : 'hover:bg-slate-50'}`}><td className="px-4 py-3 font-black text-slate-900">{x.payment_code || `PAY-${x.id}`}</td><td className="px-4 py-3 text-slate-800">{x.invoice_code}</td><td className="px-4 py-3"><b>{x.member_name}</b><p className="text-xs text-slate-500">{x.member_code}</p></td><td className="px-4 py-3 font-black text-emerald-700">{formatVnd(x.amount)}</td><td className="px-4 py-3"><StatusBadge tone={methodTone(x.payment_method) as any}>{x.payment_method_label}</StatusBadge></td><td className="px-4 py-3 text-slate-600">{formatDateTime(x.paid_at)}</td></tr>)}</tbody>
            </table>}
            {tab === 'debts' && <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase text-slate-500"><tr>{['Mã hóa đơn', 'Hội viên', 'Còn nợ', 'Số ngày mở'].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100">{(pagedRows as DebtRow[]).length === 0 ? <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">Chưa có khoản công nợ nào.</td></tr> : (pagedRows as DebtRow[]).map((x) => <tr key={x.invoice_id} onClick={() => { setSelectedDebtInvoiceId(x.invoice_id); setSelectedInvoiceId(x.invoice_id); }} className={`cursor-pointer ${selectedDebtInvoiceId === x.invoice_id ? 'bg-blue-50' : 'hover:bg-slate-50'}`}><td className="px-4 py-3 font-black text-slate-900">{x.invoice_code}</td><td className="px-4 py-3"><b>{x.member_name}</b><p className="text-xs text-slate-500">{x.member_code}</p></td><td className="px-4 py-3 font-black text-rose-600">{formatVnd(x.remaining_amount)}</td><td className="px-4 py-3 text-slate-600">{x.days_open} ngày</td></tr>)}</tbody>
            </table>}
          </FinanceTable>
          <Pager page={page} total={activeRows.length} onPage={setPage} />
        </>}
      </section>

      <section className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm xl:sticky xl:top-24 xl:self-start">
        <div className="mb-4 flex items-center gap-2 font-black text-slate-900"><Info className="h-4 w-4" /><h3>{detailTitle}</h3></div>
        {!detail ? <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">Chọn một dòng trong danh sách để xem chi tiết.</p> : <div className="space-y-4 text-sm">
          <div className="rounded-[1.5rem] bg-slate-950 p-5 text-white shadow-md">
            <p className="text-xs font-bold uppercase text-slate-300">{detail.invoice.invoice_code}</p>
            <h3 className="mt-1 text-2xl font-black tracking-tight">{detail.member.member_name}</h3>
            <p className="text-sm font-semibold text-slate-300">{detail.member.member_code} · {detail.member.phone}</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-bold text-slate-500">Tổng tiền</p><p className="font-black text-slate-900 mt-1">{formatVnd(detail.invoice.total_amount)}</p></div>
            <div className="rounded-2xl bg-emerald-50 p-4"><p className="text-xs font-bold text-emerald-700">Đã thu</p><p className="font-black text-emerald-900 mt-1">{formatVnd(detail.invoice.paid_amount)}</p></div>
            <div className="rounded-2xl bg-rose-50 p-4"><p className="text-xs font-bold text-rose-700">Còn nợ</p><p className="font-black text-rose-900 mt-1">{formatVnd(detail.invoice.remaining_amount)}</p></div>
            <div className="rounded-2xl bg-blue-50 p-4"><p className="text-xs font-bold text-blue-700">Trạng thái</p><p className="font-black text-blue-900 mt-1">{detail.invoice.status_label}</p></div>
          </div>
          <div><h4 className="mb-2 font-black text-slate-900">Hạng mục bán</h4><div className="space-y-2">{detail.items.map((it: any) => <div key={it.id} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"><p className="font-black text-slate-900">{it.name}</p><p className="text-slate-600 font-semibold mt-1">Số lượng {it.quantity} · {formatVnd(it.line_total)}</p></div>)}</div></div>
          <div><h4 className="mb-2 font-black text-slate-900">Khoản thu</h4><div className="space-y-2">{detail.payments.length === 0 ? <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-700 font-semibold">Chưa ghi nhận khoản thu.</p> : detail.payments.map((p: any) => <div key={p.id} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"><p className="font-black text-slate-900 flex justify-between"><span>{p.payment_code || `PAY-${p.id}`}</span><span className="text-emerald-600">{formatVnd(p.amount)}</span></p><p className="text-slate-600 font-semibold mt-1">{p.payment_method_label} · {formatDateTime(p.paid_at)}</p>{p.shift_label ? <p className="text-xs text-slate-500 font-semibold mt-1">Ca: {p.shift_label}</p> : null}</div>)}</div></div>
        </div>}
      </section>
    </section>
  </DashboardShell>;
}
