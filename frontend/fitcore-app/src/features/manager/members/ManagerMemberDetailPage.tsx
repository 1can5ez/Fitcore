import { useParams, useNavigate } from 'react-router-dom';
import { BarChart3, Users, Package, Settings2, Heart, ChevronLeft } from 'lucide-react';
import { RoleTopNav } from '@/shared/layout/RoleTopNav';
import { PageHeader } from '@/shared/layout/PageHeader';
import { Card, Button, Tabs, EmptyState } from '@/shared/ui';
import { StatusPill, ProgressBar } from '@/shared/widgets';
import { formatCurrency, formatDate, formatRelative } from '@/shared/lib/format';
import { benefitLabel } from '@/shared/lib/labels';
import { mockMembers } from '@/mocks/members.mock';

const NAV = [
  { key: 'overview', label: 'Tổng quan', icon: BarChart3, route: '/manager/overview' },
  { key: 'members', label: 'Hội viên', icon: Users, route: '/manager/members' },
  { key: 'packages', label: 'Gói tập & Lớp học', icon: Package, route: '/manager/packages' },
  { key: 'operations', label: 'Vận hành', icon: Settings2, route: '/manager/operations' },
  { key: 'care', label: 'Chăm sóc', icon: Heart, route: '/manager/care' },
];

const FAKE_CHECKINS = [
  { date: '20/05/2026', time: '07:15', type: 'Vào phòng tập', status: 'COMPLETED' },
  { date: '18/05/2026', time: '08:00', type: 'Buổi tập với HLV', status: 'COMPLETED' },
  { date: '16/05/2026', time: '07:30', type: 'Vào phòng tập', status: 'COMPLETED' },
  { date: '14/05/2026', time: '18:00', type: 'Buổi lớp nhóm', status: 'COMPLETED' },
  { date: '12/05/2026', time: '07:10', type: 'Vào phòng tập', status: 'COMPLETED' },
];

const FAKE_INVOICES = [
  { id: 'HD-00412', date: '01/05/2026', desc: 'Gia hạn gói tập', amount: 7000000, status: 'PAID' },
  { id: 'HD-00287', date: '01/11/2025', desc: 'Đăng ký gói mới', amount: 7000000, status: 'PAID' },
];

export function ManagerMemberDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const member = mockMembers.find(m => m.id === id);

  if (!member) {
    return (
      <div className="min-h-screen bg-slate-50">
        <RoleTopNav active="members" items={NAV} />
        <div className="max-w-[1400px] mx-auto px-4 py-16 text-center">
          <p className="text-lg font-bold text-slate-700">Không tìm thấy hội viên</p>
          <Button variant="secondary" className="mt-4" onClick={() => navigate('/manager/members')}>Quay lại danh sách</Button>
        </div>
      </div>
    );
  }

  const tabOverview = (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 text-sm">
      {[
        { label: 'Email', value: member.email },
        { label: 'Điện thoại', value: member.phone },
        { label: 'Ngày sinh', value: formatDate(member.dob) },
        { label: 'Giới tính', value: member.gender },
        { label: 'Nguồn', value: member.source },
        { label: 'HLV phụ trách', value: member.assignedPT ?? '—' },
        { label: 'Check-in gần nhất', value: formatRelative(member.lastCheckin) },
        { label: 'Ghi chú', value: member.note || '—' },
      ].map(r => (
        <div key={r.label} className="rounded-xl bg-slate-50 p-3">
          <p className="text-xs text-slate-400 mb-0.5">{r.label}</p>
          <p className="font-semibold text-slate-800 leading-snug">{r.value}</p>
        </div>
      ))}
    </div>
  );

  const tabBenefits = (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="font-bold text-slate-900">{member.packageName}</p>
          <p className="text-sm text-slate-500">Hạn sử dụng: {formatDate(member.packageExpiry)}</p>
        </div>
        <div className="text-right">
          <p className="text-sm text-slate-500">Còn lại</p>
          {member.remainingDays > 0
            ? <p className="font-bold text-slate-800">{member.remainingDays} ngày</p>
            : <p className="font-bold text-red-600">Hết hạn</p>}
        </div>
      </div>
      <div className="flex flex-col gap-4">
        {member.benefits.map((b, i) => (
          <ProgressBar key={i} used={b.used} total={b.total}
            label={`${benefitLabel[b.type] ?? b.type}: ${b.used}/${b.total}`} />
        ))}
      </div>
    </Card>
  );

  const tabCheckins = (
    <Card className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-100 text-xs font-bold text-slate-400 uppercase tracking-wide">
            <th className="px-4 py-3 text-left">Ngày</th>
            <th className="px-4 py-3 text-left">Giờ vào</th>
            <th className="px-4 py-3 text-left">Loại</th>
            <th className="px-4 py-3 text-left">Trạng thái</th>
          </tr>
        </thead>
        <tbody>
          {FAKE_CHECKINS.map((c, i) => (
            <tr key={i} className="border-b border-slate-50 hover:bg-slate-50">
              <td className="px-4 py-3 text-slate-700">{c.date}</td>
              <td className="px-4 py-3 text-slate-700">{c.time}</td>
              <td className="px-4 py-3 text-slate-700">{c.type}</td>
              <td className="px-4 py-3"><StatusPill status={c.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );

  const tabInvoices = (
    <Card className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-100 text-xs font-bold text-slate-400 uppercase tracking-wide">
            <th className="px-4 py-3 text-left">Mã HĐ</th>
            <th className="px-4 py-3 text-left">Ngày</th>
            <th className="px-4 py-3 text-left">Nội dung</th>
            <th className="px-4 py-3 text-left">Số tiền</th>
            <th className="px-4 py-3 text-left">Trạng thái</th>
          </tr>
        </thead>
        <tbody>
          {FAKE_INVOICES.map((inv, i) => (
            <tr key={i} className="border-b border-slate-50 hover:bg-slate-50">
              <td className="px-4 py-3 font-mono text-xs text-slate-500">{inv.id}</td>
              <td className="px-4 py-3 text-slate-700">{inv.date}</td>
              <td className="px-4 py-3 text-slate-700">{inv.desc}</td>
              <td className="px-4 py-3 font-semibold text-slate-800">{formatCurrency(inv.amount)}</td>
              <td className="px-4 py-3"><StatusPill status={inv.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <RoleTopNav active="members" items={NAV} />
      <div className="max-w-[1400px] mx-auto px-4 py-6 lg:px-8">
        <button onClick={() => navigate('/manager/members')}
          className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 mb-4">
          <ChevronLeft className="h-4 w-4" />
          Hội viên → <span className="text-slate-800 font-semibold">{member.name}</span>
        </button>
        <PageHeader
          title={member.name}
          subtitle={`${member.code} · ${member.phone}`}
          actions={
            <>
              <Button variant="outline" size="sm">Ghi nhận thu nợ</Button>
              <Button variant="secondary" size="sm">Đóng băng gói</Button>
              <Button size="sm">Thêm ghi chú</Button>
            </>
          }
        />
        <div className="mb-4"><StatusPill status={member.status} /></div>
        <Tabs defaultKey="overview" tabs={[
          { key: 'overview', label: 'Tổng quan', content: tabOverview },
          { key: 'benefits', label: 'Gói & Quyền lợi', content: tabBenefits },
          { key: 'checkins', label: 'Lịch sử check-in', content: tabCheckins },
          { key: 'care', label: 'Phiếu chăm sóc', content: <EmptyState title="Chưa có phiếu chăm sóc" description="Hội viên này chưa có phiếu chăm sóc nào." /> },
          { key: 'invoices', label: 'Hóa đơn', content: tabInvoices },
        ]} />
      </div>
    </div>
  );
}
