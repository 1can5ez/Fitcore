import { useState, useCallback } from 'react';
import { QrCode, Users, ShoppingCart, Calendar } from 'lucide-react';
import { AppShell, RoleTopNav, PageHeader } from '@/shared/layout';
import { Card, Button, Tabs, Modal } from '@/shared/ui';
import { StatusPill, SearchBar, DetailDrawer } from '@/shared/widgets';
import { formatCurrency } from '@/shared/lib/format';
import { mockMembers } from '@/mocks/members.mock';

const NAV = [
  { key: 'desk', label: 'Quầy lễ tân', icon: QrCode, route: '/reception/desk' },
  { key: 'members', label: 'Hội viên', icon: Users, route: '/reception/members' },
  { key: 'sell', label: 'Bán & Hóa đơn', icon: ShoppingCart, route: '/reception/sell' },
  { key: 'schedule', label: 'Lịch & Ca', icon: Calendar, route: '/reception/schedule' },
];

type Member = typeof mockMembers[number];

const leads = [
  { id: 1, name: 'Bùi Minh Khoa', phone: '0912000111', source: 'Facebook Ads', date: '20/05/2026', status: 'NEW' },
  { id: 2, name: 'Ngô Thị Phương', phone: '0988777222', source: 'Walk-in', date: '19/05/2026', status: 'IN_PROGRESS' },
  { id: 3, name: 'Đặng Tiến Sỹ', phone: '0977333444', source: 'Zalo', date: '18/05/2026', status: 'NEW' },
  { id: 4, name: 'Hà Thị Thu', phone: '0966555888', source: 'Instagram', date: '17/05/2026', status: 'IN_PROGRESS' },
];

function MembersTab() {
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<Member | null>(null);
  const handleSearch = useCallback((v: string) => setQ(v), []);
  const filtered = mockMembers.filter(m =>
    q === '' || m.name.toLowerCase().includes(q.toLowerCase()) || m.phone.includes(q) || m.code.includes(q)
  );
  return (
    <>
      <div className="mb-4">
        <SearchBar placeholder="Tìm theo tên, SĐT, mã hội viên..." onSearch={handleSearch} />
      </div>
      <Card>
        <table className="w-full text-sm">
          <thead><tr className="border-b border-slate-100 text-xs text-slate-500">
            <th className="px-5 py-2.5 text-left">Hội viên</th>
            <th className="px-4 py-2.5 text-left">SĐT</th>
            <th className="px-4 py-2.5 text-left">Gói</th>
            <th className="px-4 py-2.5 text-left">Trạng thái</th>
            <th className="px-4 py-2.5 text-left">Công nợ</th>
            <th className="px-4 py-2.5 text-left"></th>
          </tr></thead>
          <tbody>
            {filtered.map(m => (
              <tr key={m.id} className="border-b border-slate-50 hover:bg-slate-50">
                <td className="px-5 py-3">
                  <p className="font-semibold text-slate-800">{m.name}</p>
                  <p className="text-xs text-slate-400">{m.code}</p>
                </td>
                <td className="px-4 py-3 text-slate-600">{m.phone}</td>
                <td className="px-4 py-3 text-slate-600">{m.packageName}</td>
                <td className="px-4 py-3"><StatusPill status={m.status} /></td>
                <td className="px-4 py-3">
                  {m.debt > 0
                    ? <span className="text-red-600 font-semibold">{formatCurrency(m.debt)}</span>
                    : <span className="text-slate-400">—</span>}
                </td>
                <td className="px-4 py-3">
                  <Button size="sm" variant="secondary" onClick={() => setSelected(m)}>Xem nhanh</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <DetailDrawer
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.name ?? ''}
        footer={
          <div className="flex gap-2">
            <Button size="sm" className="flex-1">Bán gói</Button>
            <Button size="sm" variant="secondary" className="flex-1">Ghi nhận thu nợ</Button>
          </div>
        }
      >
        {selected && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="h-12 w-12 flex items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-700 text-lg">
                {selected.name.split(' ').pop()?.charAt(0)}
              </div>
              <div>
                <p className="font-bold text-slate-900">{selected.name}</p>
                <p className="text-slate-500">{selected.code}</p>
              </div>
            </div>
            <p><span className="font-semibold text-slate-600">SĐT:</span> {selected.phone}</p>
            <p><span className="font-semibold text-slate-600">Email:</span> {selected.email}</p>
            <p><span className="font-semibold text-slate-600">Gói:</span> {selected.packageName}</p>
            <p><span className="font-semibold text-slate-600">Hết hạn:</span> {selected.packageExpiry}</p>
            <p><span className="font-semibold text-slate-600">Công nợ:</span>{' '}
              {selected.debt > 0 ? <span className="text-red-600">{formatCurrency(selected.debt)}</span> : 'Không có'}
            </p>
            {selected.note && <p><span className="font-semibold text-slate-600">Ghi chú:</span> {selected.note}</p>}
          </div>
        )}
      </DetailDrawer>
    </>
  );
}

function LeadsTab() {
  const [convertId, setConvertId] = useState<number | null>(null);
  return (
    <>
      <Card>
        <table className="w-full text-sm">
          <thead><tr className="border-b border-slate-100 text-xs text-slate-500">
            <th className="px-5 py-2.5 text-left">Khách tiềm năng</th>
            <th className="px-4 py-2.5 text-left">SĐT</th>
            <th className="px-4 py-2.5 text-left">Nguồn</th>
            <th className="px-4 py-2.5 text-left">Ngày</th>
            <th className="px-4 py-2.5 text-left">Trạng thái</th>
            <th className="px-4 py-2.5 text-left"></th>
          </tr></thead>
          <tbody>
            {leads.map(l => (
              <tr key={l.id} className="border-b border-slate-50 hover:bg-slate-50">
                <td className="px-5 py-3 font-semibold text-slate-800">{l.name}</td>
                <td className="px-4 py-3 text-slate-600">{l.phone}</td>
                <td className="px-4 py-3 text-slate-600">{l.source}</td>
                <td className="px-4 py-3 text-slate-500">{l.date}</td>
                <td className="px-4 py-3"><StatusPill status={l.status} /></td>
                <td className="px-4 py-3">
                  <Button size="sm" variant="outline" onClick={() => setConvertId(l.id)}>
                    Chuyển thành hội viên
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal
        open={convertId !== null}
        onClose={() => setConvertId(null)}
        title="Chuyển thành hội viên"
        footer={
          <div className="flex gap-2 justify-end">
            <Button variant="secondary" onClick={() => setConvertId(null)}>Hủy</Button>
            <Button onClick={() => setConvertId(null)}>Xác nhận</Button>
          </div>
        }
      >
        <p className="text-slate-700">Bạn có chắc muốn chuyển khách tiềm năng này thành hội viên chính thức?</p>
        <p className="mt-2 text-sm text-slate-500">Một hồ sơ hội viên mới sẽ được tạo và khách sẽ nhận được thông báo.</p>
      </Modal>
    </>
  );
}

export function ReceptionMembersPage() {
  return (
    <AppShell nav={<RoleTopNav active="members" items={NAV} />}>
      <PageHeader title="Hội viên" />
      <Tabs
        tabs={[
          { key: 'current', label: 'Hội viên hiện tại', content: <MembersTab /> },
          { key: 'leads', label: 'Khách tiềm năng', content: <LeadsTab /> },
        ]}
      />
    </AppShell>
  );
}
