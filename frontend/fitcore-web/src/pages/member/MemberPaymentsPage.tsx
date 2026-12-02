import { useEffect, useMemo, useState } from 'react';
import { CreditCard, Receipt, Wallet } from 'lucide-react';
import { memberPortalApi, type MemberInvoice } from '../../api/adapters/memberPortalApi';
import { MemberTopNav } from '../../components/member/MemberTopNav';
import { authService } from '../../services/authService';
import { DashboardShell, PageHeader } from '../../shared/components/layout';
import { Alert, DataTable, EmptyState, SectionCard, StatCard, StatusBadge } from '../../shared/components/business';

const formatMoney = (value: number) => `${value.toLocaleString('vi-VN')}đ`;
const formatDate = (value?: string | null) => value ? new Date(value).toLocaleDateString('vi-VN') : '--';

const statusLabel: Record<string, string> = {
  PAID: 'Đã thanh toán',
  UNPAID: 'Chưa thanh toán',
  PARTIAL: 'Thanh toán một phần',
  VOID: 'Đã hủy',
  REFUNDED: 'Đã hoàn tiền',
};

const statusTone = (status: string): 'green' | 'red' | 'amber' | 'slate' => {
  if (status === 'PAID') return 'green';
  if (status === 'UNPAID') return 'red';
  if (status === 'PARTIAL') return 'amber';
  return 'slate';
};

export function MemberPaymentsPage() {
  const user = authService.getCurrentUser()!;
  const [invoices, setInvoices] = useState<MemberInvoice[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    memberPortalApi.payments()
      .then((res) => {
        if (!mounted) return;
        setInvoices(res.items);
        setSelectedId(res.items[0]?.id ?? null);
      })
      .catch((err: Error) => mounted && setError(err.message || 'Không thể tải hóa đơn.'))
      .finally(() => mounted && setLoading(false));
    return () => { mounted = false; };
  }, []);

  const totals = useMemo(() => invoices.reduce((acc, invoice) => ({
    amount: acc.amount + invoice.amount,
    paid: acc.paid + invoice.paidAmount,
    debt: acc.debt + invoice.balanceAmount,
  }), { amount: 0, paid: 0, debt: 0 }), [invoices]);
  const selected = invoices.find((invoice) => invoice.id === selectedId) ?? invoices[0];

  return (
    <DashboardShell topNav={<MemberTopNav active="payments" user={user} />}>
      <PageHeader
        title="Thanh toán"
        icon={<Wallet className="h-7 w-7" />}
        description="Theo dõi hóa đơn và số tiền đã thanh toán từ dữ liệu thật của hệ thống."
      />

      {error ? <Alert variant="error" title="Không tải được hóa đơn">{error}</Alert> : null}
      {loading ? <Alert title="Đang tải dữ liệu">Hệ thống đang lấy lịch sử thanh toán của bạn.</Alert> : null}

      <div className="grid gap-6 sm:grid-cols-3">
        <StatCard label="Tổng hóa đơn" value={formatMoney(totals.amount)} helper={`${invoices.length} hóa đơn`} icon={Receipt} tone="blue" />
        <StatCard label="Đã thanh toán" value={formatMoney(totals.paid)} helper="Tổng tiền đã ghi nhận" icon={CreditCard} tone="green" />
        <StatCard label="Còn nợ" value={formatMoney(totals.debt)} helper={totals.debt > 0 ? 'Cần liên hệ lễ tân' : 'Không có công nợ'} icon={Wallet} tone={totals.debt > 0 ? 'red' : 'green'} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm lg:col-span-2">
          <h2 className="mb-6 flex items-center gap-3 text-xl font-black text-slate-900"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50"><Receipt className="h-5 w-5 text-blue-600" /></div> Danh sách hóa đơn</h2>
          {invoices.length === 0 ? (
            <EmptyState title="Chưa có hóa đơn" description="Hóa đơn sẽ xuất hiện sau khi bạn mua hoặc gia hạn gói." />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-100">
              <DataTable headers={['Mã hóa đơn', 'Nội dung', 'Ngày', 'Tổng tiền', 'Đã trả', 'Còn lại', 'Trạng thái']}>
                {invoices.map((invoice) => (
                  <tr key={invoice.id} className={`cursor-pointer transition-colors hover:bg-slate-50/50 ${invoice.id === selectedId ? 'bg-blue-50/50' : ''}`} onClick={() => setSelectedId(invoice.id)}>
                    <td className="px-5 py-4 font-black text-blue-700">{invoice.id}</td>
                    <td className="px-5 py-4 font-bold text-slate-900">{invoice.description}</td>
                    <td className="px-5 py-4 font-medium text-slate-600">{formatDate(invoice.date)}</td>
                    <td className="px-5 py-4 font-bold text-slate-900">{formatMoney(invoice.amount)}</td>
                    <td className="px-5 py-4 font-bold text-emerald-600">{formatMoney(invoice.paidAmount)}</td>
                    <td className="px-5 py-4 font-bold text-rose-600">{formatMoney(invoice.balanceAmount)}</td>
                    <td className="px-5 py-4"><StatusBadge tone={statusTone(invoice.status)}>{statusLabel[invoice.status] || invoice.status}</StatusBadge></td>
                  </tr>
                ))}
              </DataTable>
            </div>
          )}
        </div>

        <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <h2 className="mb-6 flex items-center gap-3 text-xl font-black text-slate-900"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50"><CreditCard className="h-5 w-5 text-purple-600" /></div> Chi tiết hóa đơn</h2>
          {selected ? (
            <div className="space-y-6">
              <div className="rounded-3xl bg-slate-50 p-6 border border-slate-100">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Mã hóa đơn</p>
                <p className="mt-2 text-2xl font-black text-slate-900">{selected.id}</p>
                <p className="mt-3 text-sm font-medium leading-relaxed text-slate-600">{selected.description}</p>
              </div>
              <dl className="space-y-4 text-sm">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4"><dt className="font-medium text-slate-500">Ngày tạo</dt><dd className="font-bold text-slate-900">{formatDate(selected.date)}</dd></div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-4"><dt className="font-medium text-slate-500">Tổng tiền</dt><dd className="font-bold text-slate-900">{formatMoney(selected.amount)}</dd></div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-4"><dt className="font-medium text-slate-500">Đã thanh toán</dt><dd className="font-bold text-emerald-600">{formatMoney(selected.paidAmount)}</dd></div>
                <div className="flex items-center justify-between"><dt className="font-medium text-slate-500">Còn lại</dt><dd className="font-bold text-rose-600">{formatMoney(selected.balanceAmount)}</dd></div>
              </dl>
              <Alert variant={selected.balanceAmount > 0 ? 'warning' : 'success'} title={selected.balanceAmount > 0 ? 'Hóa đơn còn công nợ' : 'Hóa đơn đã thanh toán'}>
                {selected.balanceAmount > 0 ? 'Vui lòng liên hệ lễ tân để được hỗ trợ thanh toán.' : 'Hóa đơn này đã được ghi nhận hoàn tất trong hệ thống.'}
              </Alert>
            </div>
          ) : (
            <EmptyState title="Chưa chọn hóa đơn" description="Chọn một hóa đơn trong bảng để xem chi tiết." />
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
