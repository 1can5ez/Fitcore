import { useEffect, useMemo, useState } from 'react';
import { Calendar, Clock, MapPin, UserRound } from 'lucide-react';
import { memberPortalApi, type MemberScheduleItem } from '../../api/adapters/memberPortalApi';
import { MemberTopNav } from '../../components/member/MemberTopNav';
import { authService } from '../../services/authService';
import { DashboardShell, PageHeader } from '../../shared/components/layout';
import { Alert, DataTable, EmptyState, SectionCard, StatCard, StatusBadge } from '../../shared/components/business';

const formatDate = (value?: string | null) => value ? new Date(value).toLocaleDateString('vi-VN') : '--';
const statusLabel: Record<string, string> = { BOOKED: 'Đã đặt', CHECKED_IN: 'Đã check-in', COMPLETED: 'Hoàn tất', CANCELLED: 'Đã hủy', NO_SHOW: 'Vắng mặt' };

export function MemberSchedulePage() {
  const user = authService.getCurrentUser()!;
  const [items, setItems] = useState<MemberScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    memberPortalApi.schedule()
      .then((res) => mounted && setItems(res.items))
      .catch((err: Error) => mounted && setError(err.message || 'Không thể tải lịch tập.'))
      .finally(() => mounted && setLoading(false));
    return () => { mounted = false; };
  }, []);

  const ptCount = useMemo(() => items.filter((item) => item.type === 'PT').length, [items]);
  const classCount = items.length - ptCount;
  const nextItem = items[0];

  return (
    <DashboardShell topNav={<MemberTopNav active="schedule" user={user} />}>
      <PageHeader title="Lịch tập" icon={<Calendar className="h-7 w-7" />} description="Lịch PT 1-1 và lớp nhóm sắp tới được lấy trực tiếp từ hệ thống đặt lịch." />
      {error ? <Alert variant="error" title="Không tải được lịch tập">{error}</Alert> : null}
      {loading ? <Alert title="Đang tải lịch tập">Hệ thống đang kiểm tra các buổi tập sắp tới.</Alert> : null}

      <div className="grid gap-6 sm:grid-cols-3">
        <StatCard label="Tổng lịch sắp tới" value={`${items.length}`} helper="buổi/lớp" icon={Calendar} tone="blue" />
        <StatCard label="Buổi PT" value={`${ptCount}`} helper="lịch 1-1" icon={UserRound} tone="purple" />
        <StatCard label="Lớp nhóm" value={`${classCount}`} helper="lịch lớp" icon={Clock} tone="green" />
      </div>

      {nextItem ? (
        <div className="mt-6 rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <h2 className="mb-6 flex items-center gap-3 text-xl font-black text-slate-900"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50"><Clock className="h-5 w-5 text-amber-600" /></div> Lịch gần nhất</h2>
          <div className="grid gap-6 md:grid-cols-4">
            <div className="rounded-3xl bg-blue-50/80 p-6 md:col-span-2 border border-blue-100/50">
              <p className="text-xs font-bold uppercase tracking-wider text-blue-600">{nextItem.type === 'PT' ? 'Buổi PT cá nhân' : 'Lớp nhóm'}</p>
              <h3 className="mt-2 text-3xl font-black text-blue-950">{nextItem.title}</h3>
              <p className="mt-3 flex items-center gap-1.5 text-sm font-bold text-blue-800"><UserRound className="h-4 w-4" /> HLV: {nextItem.trainer || '--'}</p>
            </div>
            <div className="rounded-3xl border border-slate-100 bg-slate-50 p-6"><p className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" /> Thời gian</p><p className="mt-3 text-xl font-black text-slate-900">{formatDate(nextItem.date)}</p><p className="mt-1 text-sm font-bold text-slate-500">{nextItem.time}</p></div>
            <div className="rounded-3xl border border-slate-100 bg-slate-50 p-6"><p className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> Phòng</p><p className="mt-3 text-xl font-black text-slate-900">{nextItem.room || '--'}</p></div>
          </div>
        </div>
      ) : null}

      <div className="mt-6 rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
        <h2 className="mb-6 flex items-center gap-3 text-xl font-black text-slate-900"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50"><Calendar className="h-5 w-5 text-blue-600" /></div> Tất cả lịch sắp tới</h2>
        {items.length === 0 ? (
          <EmptyState title="Chưa có lịch tập" description="Bạn chưa có buổi PT hoặc lớp nhóm nào sắp tới." />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-100">
            <DataTable headers={['Ngày', 'Giờ', 'Loại', 'Nội dung', 'HLV', 'Phòng', 'Trạng thái']}>
              {items.map((item) => (
                <tr key={item.id} className="transition-colors hover:bg-slate-50/50">
                  <td className="px-5 py-4 font-semibold text-slate-700">{formatDate(item.date)}</td>
                  <td className="px-5 py-4 font-black text-slate-900">{item.time}</td>
                  <td className="px-5 py-4"><StatusBadge tone={item.type === 'PT' ? 'purple' : 'blue'}>{item.type === 'PT' ? 'PT 1-1' : 'Lớp nhóm'}</StatusBadge></td>
                  <td className="px-5 py-4 font-bold text-slate-900">{item.title}</td>
                  <td className="px-5 py-4 font-medium text-slate-600">{item.trainer}</td>
                  <td className="px-5 py-4 font-medium text-slate-600"><MapPin className="mr-1.5 inline h-4 w-4 text-slate-400" />{item.room || '--'}</td>
                  <td className="px-5 py-4"><StatusBadge>{statusLabel[item.status] || item.status}</StatusBadge></td>
                </tr>
              ))}
            </DataTable>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
