import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Banknote, CheckCircle2, CreditCard, FileText, PackagePlus, ReceiptText, Search, Wallet } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { DashboardShell, PageHeader } from '../../shared/components/layout';
import { ReceptionistTopNav } from '../../components/receptionist/ReceptionistTopNav';
import { SectionCard, StatCard, StatusBadge } from '../../shared/components/business';
import { authService } from '../../services/authService';
import { invoiceApi } from '../../api/adapters/invoiceApi';
import { memberApi } from '../../api/adapters/memberApi';
import type { InvoiceStatusFilter, ReceptionistInvoiceDetail, ReceptionistInvoiceListItem } from '../../api/types/invoice';

const PAGE_SIZE = 12;
const money = (n: string | number) => `${new Intl.NumberFormat('vi-VN').format(Number(n || 0))}đ`;
const dateTime = (v?: string) => v ? new Date(v).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';
const dateOnly = (v?: string) => v ? new Date(v).toLocaleDateString('vi-VN') : '—';

function statusTone(row?: { remaining_amount?: string; status_label?: string }) {
  if (!row) return 'slate';
  if (Number(row.remaining_amount || 0) > 0) return 'amber';
  if (row.status_label === 'Thanh toán hoàn tất' || row.status_label === 'Đã thanh toán') return 'green';
  return 'slate';
}

function payMethodLabel(method: 'CASH' | 'TRANSFER' | 'CARD') {
  if (method === 'CASH') return 'Tiền mặt';
  if (method === 'TRANSFER') return 'Chuyển khoản';
  return 'Thẻ';
}

export function ReceptionistInvoicesPage() {
  const user = authService.getCurrentUser()!;
  const navigate = useNavigate();
  const [rows, setRows] = useState<ReceptionistInvoiceListItem[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selected, setSelected] = useState<ReceptionistInvoiceDetail | null>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<InvoiceStatusFilter>('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [payOpen, setPayOpen] = useState(false);
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState<'CASH' | 'TRANSFER' | 'CARD'>('CASH');
  const [paySubmitting, setPaySubmitting] = useState(false);

  const selectInvoice = async (id: number) => {
    setSelectedId(id);
    setSelected(await invoiceApi.detail(id));
  };

  const load = async () => {
    setLoading(true); setError(''); setMessage('');
    try {
      const data = await invoiceApi.list({ q, status });
      setRows(data);
      setPage(1);
      const nextId = selectedId && data.some((r) => r.id === selectedId) ? selectedId : (data[0]?.id ?? null);
      if (nextId) {
        await selectInvoice(nextId);
      } else {
        setSelectedId(null);
        setSelected(null);
      }
    } catch { setError('Không tải được dữ liệu hóa đơn. Vui lòng kiểm tra kết nối máy chủ.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, []);

  const kpis = useMemo(() => ({
    total: rows.length,
    paid: rows.filter((r) => Number(r.remaining_amount || 0) <= 0).length,
    debt: rows.filter((r) => Number(r.remaining_amount || 0) > 0).length,
    revenue: rows.reduce((s, r) => s + Number(r.paid_amount || 0), 0),
    debtAmount: rows.reduce((s, r) => s + Number(r.remaining_amount || 0), 0),
  }), [rows]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const pagedRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const selectedRemaining = Number(selected?.remaining_amount || 0);

  const openPayDebt = () => {
    if (!selected || selectedRemaining <= 0) return;
    setPayAmount(selectedRemaining);
    setPayMethod('CASH');
    setPayOpen(true);
  };

  const submitPayDebt = async () => {
    if (!selected || payAmount <= 0) return;
    setPaySubmitting(true);
    setError('');
    setMessage('');
    try {
      const res = await memberApi.payDebt(selected.member.member_code, { amount: payAmount, payment_method: payMethod });
      setMessage(`Đã thu ${money(res.paid_amount)}. Công nợ còn lại ${money(res.remaining_debt)}.`);
      setPayOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thu được công nợ. Vui lòng thử lại.');
    } finally {
      setPaySubmitting(false);
    }
  };

  return <DashboardShell topNav={<ReceptionistTopNav active='invoices' user={user} />}>
    <PageHeader
      title='Hóa đơn & thu nợ'
      description='Tra cứu hóa đơn tại quầy, xem khoản đã thu và xử lý công nợ còn lại của hội viên.'
      actions={<button onClick={() => navigate('/receptionist/sell-package')} className='inline-flex items-center rounded-full bg-blue-600 px-5 py-2 text-sm font-black text-white shadow-sm transition-all hover:bg-blue-700'><PackagePlus className='mr-2 h-4 w-4' />Bán gói mới</button>}
    />

    <section className='mb-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
      <StatCard label='Tổng hóa đơn' value={String(kpis.total)} helper='Đang hiển thị theo bộ lọc' tone='blue' icon={ReceiptText} />
      <StatCard label='Đã thu đủ' value={String(kpis.paid)} helper='Hóa đơn đã hoàn tất' tone='green' icon={CheckCircle2} />
      <StatCard label='Còn công nợ' value={String(kpis.debt)} helper={money(kpis.debtAmount)} tone='amber' icon={AlertTriangle} />
      <StatCard label='Tổng đã thu' value={money(kpis.revenue)} helper='Từ các khoản thu thực tế' tone='cyan' icon={Wallet} />
    </section>

    <div className='mb-6 rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm'>
      <div className='mb-4 flex items-center gap-2'><Search className='h-5 w-5 text-slate-400' /><h2 className='text-xl font-black text-slate-900'>Bộ lọc nhanh</h2></div>
      <div className='grid gap-3 md:grid-cols-[minmax(240px,1fr)_220px_auto_auto]'>
        <div className='relative'>
          <Search className='absolute left-3 top-3 h-5 w-5 text-slate-400' />
          <input className='h-11 w-full rounded-full border border-slate-200 pl-10 pr-3 text-sm font-semibold outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100' placeholder='Mã hóa đơn, tên hội viên, SĐT...' value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className='h-11 rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100' value={status} onChange={(e) => setStatus(e.target.value as InvoiceStatusFilter)}>
          <option value=''>Tất cả trạng thái</option>
          <option value='PAID'>Đã thu đủ</option>
          <option value='PARTIAL'>Thu một phần</option>
          <option value='UNPAID'>Chưa thu</option>
        </select>
        <button className='rounded-full bg-blue-600 px-6 py-2 text-sm font-black text-white shadow-sm transition-all hover:bg-blue-700' onClick={() => void load()}>Lọc</button>
        <button className='rounded-full border border-slate-200 bg-white px-6 py-2 text-sm font-black text-slate-700 transition-all hover:bg-slate-50' onClick={() => { setQ(''); setStatus(''); setTimeout(() => void load(), 0); }}>Đặt lại</button>
      </div>
    </div>

    {error && <div className='mb-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-700'>{error}</div>}
    {message && <div className='mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-800'>{message}</div>}

    <div className='grid gap-6 xl:grid-cols-[minmax(0,1fr)_390px]'>
      <div className='rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm'>
        <div className='mb-5 flex items-center gap-2'><FileText className='h-5 w-5 text-slate-400' /><h2 className='text-xl font-black text-slate-900'>Danh sách hóa đơn</h2></div>
        {loading && <p className='text-sm font-semibold text-slate-500'>Đang tải hóa đơn...</p>}
        {!loading && rows.length === 0 && <p className='text-sm text-slate-600 italic'>Chưa có hóa đơn phù hợp.</p>}
        {!loading && rows.length > 0 && <>
          <div className='max-h-[620px] overflow-auto rounded-2xl border border-slate-100'>
            <table className='w-full min-w-[780px] text-sm'>
              <thead className='sticky top-0 bg-slate-50 text-xs font-black uppercase tracking-wider text-slate-500'>
                <tr><th className='px-4 py-4 text-left'>Mã hóa đơn</th><th className='px-4 py-4 text-left'>Hội viên</th><th className='px-4 py-4 text-right'>Tổng tiền</th><th className='px-4 py-4 text-right'>Đã thu</th><th className='px-4 py-4 text-right'>Còn nợ</th><th className='px-4 py-4 text-left'>Trạng thái</th></tr>
              </thead>
              <tbody className='divide-y divide-slate-100'>
                {pagedRows.map((r) => <tr key={r.id} role='button' tabIndex={0} onClick={() => void selectInvoice(r.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); void selectInvoice(r.id); } }} className={`cursor-pointer transition-all ${selectedId === r.id ? 'bg-blue-50/50 ring-1 ring-blue-100' : 'hover:bg-slate-50'}`}>
                  <td className='px-4 py-4 font-black text-slate-900'>{r.invoice_code}</td>
                  <td className='px-4 py-4'><p className='font-bold text-slate-900'>{r.member_name}</p><p className='text-xs text-slate-500'>{r.member_code} · {r.member_phone}</p></td>
                  <td className='px-4 py-4 text-right font-bold'>{money(r.total_amount)}</td>
                  <td className='px-4 py-4 text-right font-bold text-emerald-700'>{money(r.paid_amount)}</td>
                  <td className='px-4 py-4 text-right font-bold text-rose-600'>{money(r.remaining_amount)}</td>
                  <td className='px-4 py-4'><StatusBadge tone={statusTone(r)}>{r.status_label}</StatusBadge><p className='mt-1 text-xs text-slate-400'>{dateOnly(r.created_at)}</p></td>
                </tr>)}
              </tbody>
            </table>
          </div>
          <div className='mt-5 flex items-center justify-between text-sm font-bold text-slate-600'>
            <span className='rounded-full bg-slate-100 px-3 py-1'>Trang {page}/{pages} · {pagedRows.length}/{rows.length} HD</span>
            <div className='flex gap-2'><button disabled={page <= 1} onClick={() => setPage(page - 1)} className='rounded-full border border-slate-200 px-4 py-2 transition-all hover:bg-slate-50 disabled:opacity-40'>Trước</button><button disabled={page >= pages} onClick={() => setPage(page + 1)} className='rounded-full border border-slate-200 px-4 py-2 transition-all hover:bg-slate-50 disabled:opacity-40'>Sau</button></div>
          </div>
        </>}
      </div>

      <aside className='xl:sticky xl:top-24 xl:self-start'>
        <div className='rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm'>
          <div className='mb-5 flex items-center gap-2'><ReceiptText className='h-5 w-5 text-slate-400' /><h2 className='text-xl font-black text-slate-900'>Chi tiết hóa đơn</h2></div>
          {!selected ? <p className='text-sm text-slate-500 italic'>Chọn một hóa đơn để xem chi tiết.</p> : <div className='space-y-5 text-sm'>
            <div className='rounded-[1.5rem] bg-slate-950 p-5 text-white shadow-lg'>
              <p className='text-xs font-bold text-slate-300'>{selected.invoice_code}</p>
              <p className='mt-1 text-2xl font-black'>{selected.member.full_name}</p>
              <p className='text-sm text-slate-300'>{selected.member.member_code} · {selected.member.phone}</p>
            </div>
            <div className='grid grid-cols-2 gap-3'>
              <div className='rounded-2xl bg-slate-50 p-4'><p className='text-xs font-semibold text-slate-500'>Tổng tiền</p><b className='text-lg'>{money(selected.total_amount)}</b></div>
              <div className='rounded-2xl bg-emerald-50 p-4'><p className='text-xs font-semibold text-slate-500'>Đã thu</p><b className='text-lg text-emerald-700'>{money(selected.paid_amount)}</b></div>
              <div className='rounded-2xl bg-rose-50 p-4'><p className='text-xs font-semibold text-slate-500'>Còn nợ</p><b className='text-lg text-rose-600'>{money(selected.remaining_amount)}</b></div>
              <div className='rounded-2xl bg-blue-50 p-4'><p className='text-xs font-semibold text-slate-500'>Trạng thái</p><b className='text-lg text-blue-700'>{selected.status_label}</b></div>
            </div>
            <div><h3 className='mb-3 text-lg font-black text-slate-900'>Hạng mục bán</h3>{selected.items.length === 0 ? <p className='text-slate-500 italic'>Chưa có dòng hóa đơn.</p> : <div className='max-h-[220px] space-y-3 overflow-y-auto'>{selected.items.map((it) => <div key={it.id} className='rounded-2xl border border-slate-100 bg-white p-4 shadow-sm'><p className='font-bold text-slate-900'>{it.name}</p><p className='text-xs text-slate-500'>SL {it.quantity} · {money(it.unit_price)} · Thành tiền <span className='font-bold text-slate-700'>{money(it.line_total)}</span></p></div>)}</div>}</div>
            <div><h3 className='mb-3 text-lg font-black text-slate-900'>Khoản thu</h3>{selected.payments.length === 0 ? <p className='rounded-2xl bg-amber-50 p-4 text-amber-700 font-semibold'>Chưa có khoản thu.</p> : <div className='max-h-[180px] space-y-3 overflow-y-auto'>{selected.payments.map((p) => <div key={p.id} className='rounded-2xl border border-slate-100 bg-slate-50/50 p-4'><p className='font-bold text-slate-900'>{money(p.amount)} · {p.method_label}</p><p className='text-xs text-slate-500'>{dateTime(p.paid_at)}</p></div>)}</div>}</div>
            {selectedRemaining > 0 ? <button onClick={openPayDebt} className='w-full rounded-full bg-emerald-600 px-5 py-3 font-black text-white shadow-sm transition-all hover:bg-emerald-700'><Banknote className='mr-2 inline h-5 w-5' />Thu công nợ</button> : <div className='rounded-2xl border border-emerald-100 bg-emerald-50 p-4 text-sm font-bold text-emerald-700'><CheckCircle2 className='mr-2 inline h-5 w-5' />Hóa đơn đã thu đủ.</div>}
          </div>}
        </div>
      </aside>
    </div>

    {payOpen && selected && <div className='fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm'>
      <div className='w-full max-w-xl rounded-[2rem] bg-white p-8 shadow-2xl'>
        <div className='mb-6 flex items-start justify-between gap-4'><div><h2 className='text-2xl font-black text-slate-900'>Thu công nợ</h2><p className='mt-1 text-sm font-semibold text-slate-500'>{selected.invoice_code} · {selected.member.full_name}</p></div><button onClick={() => setPayOpen(false)} className='rounded-full border border-slate-200 px-4 py-2 text-sm font-bold transition-all hover:bg-slate-50'>Đóng</button></div>
        <div className='grid gap-4 sm:grid-cols-2'>
          <label className='text-sm font-bold text-slate-700'>Số tiền thu<div className='relative mt-1'><Wallet className='absolute left-3 top-3 h-5 w-5 text-slate-400' /><input type='number' min={1} max={selectedRemaining} value={payAmount} onChange={(e) => setPayAmount(Number(e.target.value))} className='h-12 w-full rounded-2xl border border-slate-200 pl-10 pr-3 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100' /></div></label>
          <label className='text-sm font-bold text-slate-700'>Phương thức<select value={payMethod} onChange={(e) => setPayMethod(e.target.value as 'CASH' | 'TRANSFER' | 'CARD')} className='mt-1 h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100'><option value='CASH'>Tiền mặt</option><option value='TRANSFER'>Chuyển khoản</option><option value='CARD'>Thẻ</option></select></label>
        </div>
        <div className='mt-6 rounded-2xl bg-slate-50 p-4 text-sm'><p className='mb-1 font-semibold'>Còn nợ hiện tại: <b className='text-rose-600'>{money(selectedRemaining)}</b></p><p className='font-semibold'>Phương thức: <b>{payMethodLabel(payMethod)}</b></p></div>
        <div className='mt-8 flex justify-end gap-3'><button onClick={() => setPayOpen(false)} className='rounded-full border border-slate-200 px-6 py-3 font-black transition-all hover:bg-slate-50'>Hủy</button><button disabled={paySubmitting || payAmount <= 0 || payAmount > selectedRemaining} onClick={() => void submitPayDebt()} className='rounded-full bg-emerald-600 px-6 py-3 font-black text-white shadow-sm transition-all hover:bg-emerald-700 disabled:opacity-50 disabled:grayscale'>{paySubmitting ? 'Đang thu...' : 'Xác nhận thu tiền'}</button></div>
      </div>
    </div>}
  </DashboardShell>;
}
