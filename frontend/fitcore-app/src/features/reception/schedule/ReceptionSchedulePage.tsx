import { useState } from 'react';
import { QrCode, Users, ShoppingCart, Calendar } from 'lucide-react';
import { AppShell, RoleTopNav, PageHeader } from '@/shared/layout';
import { Card, Button, Tabs, Modal } from '@/shared/ui';
import { HelpHint } from '@/shared/widgets';
import { formatCurrency } from '@/shared/lib/format';
import { mockMembers } from '@/mocks/members.mock';

const NAV = [
  { key: 'desk', label: 'Quầy lễ tân', icon: QrCode, route: '/reception/desk' },
  { key: 'members', label: 'Hội viên', icon: Users, route: '/reception/members' },
  { key: 'sell', label: 'Bán & Hóa đơn', icon: ShoppingCart, route: '/reception/sell' },
  { key: 'schedule', label: 'Lịch & Ca', icon: Calendar, route: '/reception/schedule' },
];

const ptList = ['Lê Quốc PT', 'Nguyễn Văn Dũng PT', 'Trần Thị Hoa PT'];

const ptAppointments = [
  { member: 'Nguyễn Văn An', pt: 'Lê Quốc PT', time: '10:00', note: '' },
  { member: 'Nguyễn Hoàng Tuấn', pt: 'Lê Quốc PT', time: '11:30', note: '' },
];

const groupClasses = [
  { name: 'Yoga sáng', time: '07:00', booked: 12, capacity: 20 },
  { name: 'Zumba tối', time: '18:00', booked: 8, capacity: 20 },
];

function BookingTab() {
  const [sub, setSub] = useState<'pt' | 'group'>('pt');
  const [bookModal, setBookModal] = useState<string | null>(null);
  const [memberQ, setMemberQ] = useState('');
  const [ptForm, setPtForm] = useState({ member: '', pt: '', date: '', time: '', note: '' });

  return (
    <div>
      <div className="flex gap-1 mb-5 rounded-xl bg-slate-100 p-1 w-fit">
        {(['pt', 'group'] as const).map(k => (
          <button key={k} onClick={() => setSub(k)}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all ${sub === k ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>
            {k === 'pt' ? 'Lịch PT 1-1' : 'Lớp nhóm'}
          </button>
        ))}
      </div>

      {sub === 'pt' && (
        <div className="grid grid-cols-2 gap-6">
          <Card className="p-5">
            <h3 className="font-bold text-slate-800 mb-4">Đặt lịch PT mới</h3>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">Hội viên</label>
                <select className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400" value={ptForm.member} onChange={e => setPtForm(f => ({ ...f, member: e.target.value }))}>
                  <option value="">Chọn hội viên...</option>
                  {mockMembers.filter(m => m.status === 'ACTIVE').map(m => (
                    <option key={m.id} value={m.name}>{m.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">HLV cá nhân</label>
                <select className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400" value={ptForm.pt} onChange={e => setPtForm(f => ({ ...f, pt: e.target.value }))}>
                  <option value="">Chọn HLV...</option>
                  {ptList.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">Ngày</label>
                  <input type="date" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400" value={ptForm.date} onChange={e => setPtForm(f => ({ ...f, date: e.target.value }))} />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">Giờ</label>
                  <input type="time" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400" value={ptForm.time} onChange={e => setPtForm(f => ({ ...f, time: e.target.value }))} />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">Ghi chú</label>
                <input type="text" placeholder="Nhập ghi chú..." className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400" />
              </div>
              <Button className="w-full">Đặt lịch</Button>
            </div>
          </Card>
          <Card>
            <div className="px-5 py-4 border-b border-slate-100 font-bold text-slate-800">Lịch PT hôm nay</div>
            <table className="w-full text-sm">
              <thead><tr className="text-xs text-slate-500 border-b border-slate-100">
                <th className="px-4 py-2 text-left">Hội viên</th>
                <th className="px-4 py-2 text-left">HLV</th>
                <th className="px-4 py-2 text-left">Giờ</th>
              </tr></thead>
              <tbody>
                {ptAppointments.map((a, i) => (
                  <tr key={i} className="border-b border-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-800">{a.member}</td>
                    <td className="px-4 py-3 text-slate-600">{a.pt}</td>
                    <td className="px-4 py-3 text-slate-600">{a.time}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {sub === 'group' && (
        <div className="grid grid-cols-2 gap-4">
          {groupClasses.map(cls => (
            <Card key={cls.name} className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-bold text-slate-800 text-lg">{cls.name}</p>
                  <p className="text-slate-500 text-sm mt-1">{cls.time} · {cls.booked}/{cls.capacity} chỗ</p>
                  <div className="mt-2 h-2 w-full rounded-full bg-slate-200">
                    <div className="h-full rounded-full bg-indigo-500 transition-all" style={{ width: `${(cls.booked / cls.capacity) * 100}%` }} />
                  </div>
                </div>
              </div>
              <Button size="sm" className="mt-4 w-full" onClick={() => setBookModal(cls.name)}>Đặt chỗ</Button>
            </Card>
          ))}
        </div>
      )}

      <Modal open={!!bookModal} onClose={() => setBookModal(null)} title={`Đặt chỗ — ${bookModal}`}
        footer={<div className="flex gap-2 justify-end"><Button variant="secondary" onClick={() => setBookModal(null)}>Hủy</Button><Button onClick={() => setBookModal(null)}>Xác nhận</Button></div>}>
        <div>
          <label className="text-xs font-semibold text-slate-500 block mb-1">Tìm hội viên</label>
          <input value={memberQ} onChange={e => setMemberQ(e.target.value)} placeholder="Nhập tên..." className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400" />
          {memberQ && (
            <div className="mt-2 space-y-1">
              {mockMembers.filter(m => m.name.toLowerCase().includes(memberQ.toLowerCase())).slice(0, 4).map(m => (
                <button key={m.id} className="w-full text-left px-3 py-2 rounded-lg hover:bg-indigo-50 text-sm">{m.name} · {m.phone}</button>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}

function CloseShiftTab() {
  const [counted, setCounted] = useState('');
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const expected = 4500000;
  const start = 1000000;
  const diff = counted !== '' ? Number(counted) - expected : null;

  return (
    <Card className="p-6 max-w-lg">
      {submitted && (
        <div className="mb-4 rounded-xl bg-emerald-100 border border-emerald-200 px-4 py-3 text-emerald-800 font-semibold text-sm">
          Đã gửi báo cáo ca. Chờ quản lý duyệt.
        </div>
      )}
      <h3 className="font-bold text-slate-800 mb-4">Thông tin ca làm việc</h3>
      <div className="space-y-3 text-sm mb-5">
        <div className="flex justify-between"><span className="text-slate-500">Ca làm việc</span><span className="font-semibold">Ca A · 06:00–14:00</span></div>
        <div className="flex justify-between"><span className="text-slate-500">Lễ tân phụ trách</span><span className="font-semibold">Trần Thu</span></div>
        <div className="flex justify-between"><span className="text-slate-500">Tiền mặt đầu ca</span><span className="font-semibold">{formatCurrency(start)}</span></div>
        <div className="flex justify-between items-center">
          <span className="text-slate-500 flex items-center gap-1">Tiền dự kiến <HelpHint text="Tổng hóa đơn đã thu trong ca" /></span>
          <span className="font-semibold text-indigo-700">{formatCurrency(expected)}</span>
        </div>
      </div>
      <div className="mb-4">
        <label className="text-xs font-semibold text-slate-500 block mb-1">Tiền thực đếm (đ)</label>
        <input type="number" value={counted} onChange={e => setCounted(e.target.value)} placeholder="Nhập số tiền đếm được..."
          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20" />
        {diff !== null && (
          <p className={`mt-2 text-sm font-bold ${diff === 0 ? 'text-emerald-600' : diff > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
            Chênh lệch: {diff > 0 ? '+' : ''}{formatCurrency(diff)}
          </p>
        )}
      </div>
      {diff !== null && diff !== 0 && (
        <div className="mb-4">
          <label className="text-xs font-semibold text-slate-500 block mb-1">Lý do chênh lệch <span className="text-red-500">*</span></label>
          <textarea rows={2} value={reason} onChange={e => setReason(e.target.value)} placeholder="Mô tả nguyên nhân..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400 resize-none" />
        </div>
      )}
      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1">Lưu nháp</Button>
        <Button className="flex-1" disabled={diff !== null && diff !== 0 && !reason} onClick={() => setSubmitted(true)}>
          Gửi quản lý duyệt
        </Button>
      </div>
    </Card>
  );
}

export function ReceptionSchedulePage() {
  return (
    <AppShell nav={<RoleTopNav active="schedule" items={NAV} />}>
      <PageHeader title="Lịch & Ca làm việc" />
      <Tabs
        tabs={[
          { key: 'booking', label: 'Đặt lịch', content: <BookingTab /> },
          { key: 'close', label: 'Đóng ca', content: <CloseShiftTab /> },
        ]}
      />
    </AppShell>
  );
}
