import { useState } from 'react';
import { BarChart3, Users, Package, Settings2, Heart, FileText, Clock, CheckCircle, AlertTriangle, ScanLine } from 'lucide-react';
import { AppShell } from '@/shared/layout/AppShell';
import { RoleTopNav } from '@/shared/layout/RoleTopNav';
import { PageHeader } from '@/shared/layout/PageHeader';
import { Button, Modal } from '@/shared/ui';
import { KpiCard } from '@/shared/widgets';

const NAV = [
  { key: 'overview', label: 'Tổng quan', icon: BarChart3, route: '/manager/overview' },
  { key: 'members', label: 'Hội viên', icon: Users, route: '/manager/members' },
  { key: 'packages', label: 'Gói tập & Lớp học', icon: Package, route: '/manager/packages' },
  { key: 'operations', label: 'Vận hành', icon: Settings2, route: '/manager/operations' },
  { key: 'care', label: 'Chăm sóc', icon: Heart, route: '/manager/care' },
];

type Ticket = { id: string; member: string; reason: string; date: string; col: string; dot: string };

const KANBAN: { key: string; label: string; color: string; items: Ticket[] }[] = [
  {
    key: 'new', label: 'Mới', color: 'border-blue-400',
    items: [
      { id: 't1', member: 'Lê Tuấn Anh', reason: 'Gói tập sắp hết hạn (5 ngày)', date: '21/05/2026', col: 'new', dot: 'bg-orange-400' },
      { id: 't2', member: 'Trần Nhật Minh', reason: 'Ít đến tập trong 30 ngày qua', date: '21/05/2026', col: 'new', dot: 'bg-amber-400' },
      { id: 't3', member: 'Hoàng Đức Duy', reason: 'Còn khoản chưa thanh toán', date: '21/05/2026', col: 'new', dot: 'bg-red-400' },
    ],
  },
  {
    key: 'progress', label: 'Đang xử lý', color: 'border-violet-400',
    items: [
      { id: 't4', member: 'Phạm Minh Châu', reason: 'Gói đang đóng băng — cần tư vấn gia hạn', date: '19/05/2026', col: 'progress', dot: 'bg-violet-400' },
      { id: 't5', member: 'Võ Thanh Hà', reason: 'Gói đã hết hạn 30 ngày — chưa gia hạn', date: '18/05/2026', col: 'progress', dot: 'bg-orange-400' },
    ],
  },
  {
    key: 'overdue', label: 'Quá hạn', color: 'border-red-400',
    items: [
      { id: 't6', member: 'Nguyễn Hoàng Tuấn', reason: 'Công nợ chưa được xử lý sau 14 ngày', date: '07/05/2026', col: 'overdue', dot: 'bg-red-500' },
    ],
  },
  {
    key: 'success', label: 'Thành công', color: 'border-emerald-400',
    items: [
      { id: 't7', member: 'Nguyễn Văn An', reason: 'Đã gia hạn gói Premium 12 tháng', date: '15/05/2026', col: 'success', dot: 'bg-emerald-400' },
    ],
  },
  {
    key: 'failed', label: 'Thất bại', color: 'border-slate-400',
    items: [
      { id: 't8', member: 'Mai Thị Lan', reason: 'Hội viên từ chối gia hạn', date: '10/05/2026', col: 'failed', dot: 'bg-slate-400' },
    ],
  },
];

export function ManagerCarePage() {
  const [scanned, setScanned] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [result, setResult] = useState('');

  const openTicket = (t: Ticket) => { setSelectedTicket(t); setResult(''); setModalOpen(true); };

  return (
    <AppShell nav={<RoleTopNav active="care" items={NAV} />}>
      <PageHeader title="Chăm sóc hội viên"
        actions={
          <Button onClick={() => setScanned(true)}>
            <ScanLine className="h-4 w-4" />
            Quét hội viên cần chú ý
          </Button>
        }
      />

      {scanned && (
        <div className="mb-5 flex items-center gap-3 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 font-semibold">
          <CheckCircle className="h-5 w-5 text-emerald-500 shrink-0" />
          Đã tạo 3 phiếu chăm sóc mới từ kết quả quét.
          <button onClick={() => setScanned(false)} className="ml-auto text-emerald-600 hover:underline text-xs">Đóng</button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 mb-6">
        <KpiCard label="Phiếu mới" value="3" icon={FileText} tone="blue" />
        <KpiCard label="Đang xử lý" value="7" icon={Clock} tone="amber" />
        <KpiCard label="Thành công tháng này" value="12" icon={CheckCircle} tone="green" />
        <KpiCard label="Quá hạn" value="2" icon={AlertTriangle} tone="red" />
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4">
        {KANBAN.map(col => (
          <div key={col.key} className="min-w-[220px] max-w-[240px] shrink-0 flex flex-col gap-3">
            <div className={`rounded-xl border-t-4 ${col.color} bg-white shadow-sm px-3 py-2`}>
              <p className="font-bold text-slate-700 text-sm">{col.label}</p>
              <p className="text-xs text-slate-400">{col.items.length} phiếu</p>
            </div>
            {col.items.map(t => (
              <button key={t.id} onClick={() => openTicket(t)}
                className="w-full rounded-xl bg-white border border-slate-200 shadow-sm p-3 text-left hover:shadow-md hover:border-indigo-200 transition">
                <div className="flex items-center gap-2 mb-1">
                  <span className={`h-2 w-2 rounded-full shrink-0 ${t.dot}`} />
                  <p className="font-semibold text-slate-900 text-xs truncate">{t.member}</p>
                </div>
                <p className="text-xs text-slate-500 leading-snug">{t.reason}</p>
                <p className="text-xs text-slate-400 mt-2">{t.date}</p>
              </button>
            ))}
          </div>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)}
        title={selectedTicket?.member ?? ''}
        footer={
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => setModalOpen(false)}>Lưu</Button>
            <Button variant="secondary" className="flex-1" onClick={() => setModalOpen(false)}>Đóng</Button>
          </div>
        }>
        {selectedTicket && (
          <div className="flex flex-col gap-4 text-sm">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-xs text-slate-400 mb-1">Lý do tạo phiếu</p>
              <p className="font-semibold text-slate-800">{selectedTicket.reason}</p>
              <p className="text-xs text-slate-400 mt-1">Ngày tạo: {selectedTicket.date}</p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Kết quả xử lý</label>
              <textarea value={result} onChange={e => setResult(e.target.value)} rows={4}
                placeholder="Nhập kết quả xử lý..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20 resize-none" />
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
