import { useState, useCallback } from 'react';
import { BarChart3, Users, Package, Settings2, Heart, UserCheck, AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '@/shared/layout/AppShell';
import { RoleTopNav } from '@/shared/layout/RoleTopNav';
import { PageHeader } from '@/shared/layout/PageHeader';
import { Card, Button } from '@/shared/ui';
import { KpiCard, StatusPill, ProgressBar, DetailDrawer, SearchBar } from '@/shared/widgets';
import { formatCurrency, formatDate } from '@/shared/lib/format';
import { benefitLabel } from '@/shared/lib/labels';
import { mockMembers } from '@/mocks/members.mock';

const NAV = [
  { key: 'overview', label: 'Tổng quan', icon: BarChart3, route: '/manager/overview' },
  { key: 'members', label: 'Hội viên', icon: Users, route: '/manager/members' },
  { key: 'packages', label: 'Gói tập & Lớp học', icon: Package, route: '/manager/packages' },
  { key: 'operations', label: 'Vận hành', icon: Settings2, route: '/manager/operations' },
  { key: 'care', label: 'Chăm sóc', icon: Heart, route: '/manager/care' },
];

type Member = typeof mockMembers[0];

export function ManagerMembersPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const handleSearch = useCallback((q: string) => setSearch(q), []);

  const filtered = mockMembers.filter(m => {
    const matchQ = m.name.toLowerCase().includes(search.toLowerCase()) || m.code.includes(search) || m.phone.includes(search);
    const matchS = statusFilter === 'ALL' || m.status === statusFilter;
    return matchQ && matchS;
  });

  const openDrawer = (m: Member) => { setSelectedMember(m); setDrawerOpen(true); };

  return (
    <AppShell nav={<RoleTopNav active="members" items={NAV} />}>
      <PageHeader title="Quản lý hội viên" actions={<Button>Thêm hội viên</Button>} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 mb-6">
        <KpiCard label="Tổng hội viên" value="144" icon={Users} tone="blue" />
        <KpiCard label="Đang hoạt động" value="112" icon={UserCheck} tone="green" />
        <KpiCard label="Hết hạn / cần gia hạn" value="18" icon={AlertTriangle} tone="amber" />
        <KpiCard label="Có công nợ" value="8" icon={AlertTriangle} tone="red" />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row mb-4">
        <div className="flex-1"><SearchBar placeholder="Tìm theo tên, mã, SĐT..." onSearch={handleSearch} /></div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400/20">
          <option value="ALL">Tất cả</option>
          <option value="ACTIVE">Đang hoạt động</option>
          <option value="FROZEN">Đóng băng</option>
          <option value="EXPIRED">Hết hạn</option>
          <option value="DEBT">Có công nợ</option>
        </select>
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-bold text-slate-400 uppercase tracking-wide">
              {['Họ tên', 'Mã', 'SĐT', 'Gói tập', 'Trạng thái', 'Công nợ', 'Còn lại', 'HLV', ''].map(h => (
                <th key={h} className="px-4 py-3 text-left whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map(m => (
              <tr key={m.id} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                <td className="px-4 py-3 font-semibold text-slate-900">{m.name}</td>
                <td className="px-4 py-3 text-slate-500 font-mono text-xs">{m.code}</td>
                <td className="px-4 py-3 text-slate-600">{m.phone}</td>
                <td className="px-4 py-3 text-slate-700 max-w-[140px] truncate">{m.packageName}</td>
                <td className="px-4 py-3"><StatusPill status={m.status} /></td>
                <td className="px-4 py-3">{m.debt > 0 ? <span className="text-red-600 font-semibold">{formatCurrency(m.debt)}</span> : <span className="text-slate-400">—</span>}</td>
                <td className="px-4 py-3">
                  {m.remainingDays > 0
                    ? <span className="text-slate-700">{m.remainingDays} ngày</span>
                    : <span className="text-red-600 font-semibold">Hết hạn</span>}
                </td>
                <td className="px-4 py-3 text-slate-600">{m.assignedPT ?? '—'}</td>
                <td className="px-4 py-3">
                  <Button variant="secondary" size="sm" onClick={() => openDrawer(m)}>Xem</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="px-4 py-3 text-xs text-slate-400 border-t border-slate-100">
          1–{filtered.length} / {filtered.length} kết quả
        </div>
      </Card>

      <DetailDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Hồ sơ hội viên"
        footer={
          <div className="flex flex-col gap-2">
            <Button size="sm" onClick={() => selectedMember && navigate(`/manager/members/${selectedMember.id}`)}>Xem hồ sơ đầy đủ</Button>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="flex-1">Ghi nhận thu nợ</Button>
              <Button size="sm" variant="secondary" className="flex-1">{selectedMember?.status === 'FROZEN' ? 'Kích hoạt' : 'Đóng băng'}</Button>
            </div>
          </div>
        }>
        {selectedMember && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-full bg-indigo-600 flex items-center justify-center text-white font-black text-lg">
                {selectedMember.name.split(' ').pop()?.charAt(0)}
              </div>
              <div>
                <p className="font-bold text-slate-900">{selectedMember.name}</p>
                <p className="text-xs text-slate-400 font-mono">{selectedMember.code}</p>
                <StatusPill status={selectedMember.status} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-slate-50 p-2">
                <p className="text-xs text-slate-400">Gói tập</p>
                <p className="text-xs font-semibold text-slate-700 mt-1 leading-tight">{selectedMember.packageName}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-2">
                <p className="text-xs text-slate-400">Hạn dùng</p>
                <p className="text-xs font-semibold text-slate-700 mt-1">{formatDate(selectedMember.packageExpiry)}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-2">
                <p className="text-xs text-slate-400">Công nợ</p>
                <p className={`text-xs font-semibold mt-1 ${selectedMember.debt > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                  {selectedMember.debt > 0 ? formatCurrency(selectedMember.debt) : 'Không có'}
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-3">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">Quyền lợi</p>
              {selectedMember.benefits.map((b, i) => (
                <ProgressBar key={i} used={b.used} total={b.total} label={`${benefitLabel[b.type] ?? b.type}: ${b.used}/${b.total}`} />
              ))}
            </div>
            <button onClick={() => { setDrawerOpen(false); navigate(`/manager/members/${selectedMember.id}`); }}
              className="text-sm text-indigo-600 font-semibold text-left hover:underline">
              Xem hồ sơ đầy đủ →
            </button>
          </div>
        )}
      </DetailDrawer>
    </AppShell>
  );
}
