import { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, ChevronLeft, ChevronRight, Clock3, Download, Filter, MapPin, QrCode, ShieldCheck, XCircle } from 'lucide-react';
import { memberPortalApi, type MemberCheckinHistory, type MemberCheckinItem, type MemberCheckinQuery } from '../../api/adapters/memberPortalApi';
import { MemberTopNav } from '../../components/member/MemberTopNav';
import { authService } from '../../services/authService';
import { Alert, EmptyState, SectionCard, StatCard, StatusBadge } from '../../shared/components/business';
import { DashboardShell, PageHeader } from '../../shared/components/layout';
import { Button, Input, Select } from '../../shared/components/ui';

const formatDate = (value?: string | null) => value ? new Date(value).toLocaleDateString('vi-VN') : '--';
const formatDateTime = (value?: string | null) => value ? new Date(value).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : '--';
const statusTone = (status?: string): 'green' | 'red' | 'slate' => status === 'VALID' ? 'green' : status === 'REJECTED' ? 'red' : 'slate';

export function MemberCheckinHistoryPage() {
  const user = authService.getCurrentUser()!;
  const [data, setData] = useState<MemberCheckinHistory | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [query, setQuery] = useState<MemberCheckinQuery>({ page: 1, page_size: 20, status: '', from: '', to: '' });
  const [draft, setDraft] = useState<MemberCheckinQuery>({ page: 1, page_size: 20, status: '', from: '', to: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async (nextQuery = query) => {
    setLoading(true);
    setError('');
    try {
      const res = await memberPortalApi.checkins(nextQuery);
      setData(res);
      setSelectedId((current) => current ?? res.items[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được lịch sử check-in.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(query); }, [query.page]);

  const selected = useMemo<MemberCheckinItem | undefined>(() => data?.items.find((item) => item.id === selectedId) ?? data?.items[0], [data, selectedId]);

  const applyFilter = () => {
    const next = { ...draft, page: 1, page_size: query.page_size || 20 };
    setSelectedId(null);
    setQuery(next);
    void load(next);
  };

  const resetFilter = () => {
    const next = { page: 1, page_size: 20, status: '', from: '', to: '' };
    setDraft(next);
    setSelectedId(null);
    setQuery(next);
    void load(next);
  };

  const changePage = (page: number) => setQuery((prev) => ({ ...prev, page }));

  const exportCsv = () => {
    if (!data?.items.length) return;
    const headers = ['Ngày', 'Giờ', 'Trạng thái', 'Lý do từ chối', 'Lễ tân', 'Ghi chú'];
    const rows = data.items.map((item) => [formatDate(item.date), item.time, item.statusLabel, item.rejectReasonLabel || '', item.checkedBy || '', item.note || '']);
    const csv = [headers, ...rows].map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'lich-su-check-in-fitcore.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardShell topNav={<MemberTopNav active="checkins" user={user} />}>
      <PageHeader title="Lịch sử check-in" icon={<QrCode className="h-7 w-7" />} description="Theo dõi lượt vào phòng, lượt hợp lệ và các lần bị từ chối trực tiếp từ dữ liệu check-in của hệ thống." />
      {error ? <Alert variant="error" title="Không tải được dữ liệu">{error}</Alert> : null}
      {loading ? <Alert title="Đang tải lịch sử check-in">Hệ thống đang lấy dữ liệu từ backend.</Alert> : null}

      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Tổng lượt check-in" value={`${data?.summary.total ?? 0}`} helper="toàn bộ lịch sử của hội viên" icon={QrCode} tone="blue" />
        <StatCard label="Hợp lệ" value={`${data?.summary.valid ?? 0}`} helper="lượt được vào phòng" icon={ShieldCheck} tone="green" />
        <StatCard label="Bị từ chối" value={`${data?.summary.rejected ?? 0}`} helper="cần xem lý do để xử lý" icon={XCircle} tone="red" />
        <StatCard label="Trong tháng này" value={`${data?.summary.thisMonth ?? 0}`} helper={`Gần nhất: ${formatDateTime(data?.summary.latestAt)}`} icon={CalendarCheck} tone="purple" />
      </div>

      <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm mt-6">
        <h2 className="mb-6 flex items-center gap-3 text-xl font-black text-slate-900"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50"><Filter className="h-5 w-5 text-slate-600" /></div> Bộ lọc</h2>
        <div className="grid gap-4 md:grid-cols-[1fr_1fr_1fr_auto_auto] md:items-end">
          <Select label="Trạng thái" value={draft.status || ''} onChange={(e) => setDraft((prev) => ({ ...prev, status: e.target.value }))}>
            <option value="">Tất cả</option>
            <option value="VALID">Hợp lệ</option>
            <option value="REJECTED">Bị từ chối</option>
          </Select>
          <Input label="Từ ngày" type="date" value={draft.from || ''} onChange={(e) => setDraft((prev) => ({ ...prev, from: e.target.value }))} />
          <Input label="Đến ngày" type="date" value={draft.to || ''} onChange={(e) => setDraft((prev) => ({ ...prev, to: e.target.value }))} />
          <Button onClick={applyFilter} className="rounded-full px-6">Lọc</Button>
          <Button variant="secondary" onClick={resetFilter} className="rounded-full px-6">Đặt lại</Button>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_0.8fr]">
        <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <div className="mb-6 flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-3 text-xl font-black text-slate-900"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50"><CalendarCheck className="h-5 w-5 text-blue-600" /></div> Danh sách check-in</h2>
            <Button variant="secondary" className="rounded-full" onClick={exportCsv} disabled={!data?.items.length}><Download className="h-4 w-4" /> Xuất danh sách</Button>
          </div>
          {!data?.items.length && !loading ? <EmptyState title="Chưa có lượt check-in" description="Khi bạn check-in tại quầy hoặc bằng QR, lịch sử sẽ xuất hiện tại đây." /> : null}
          {data?.items.length ? (
            <div className="overflow-hidden rounded-2xl border border-slate-100">
              <div className="max-h-[560px] overflow-y-auto">
                <table className="min-w-full text-sm">
                  <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <tr><th className="px-5 py-4 text-left font-bold">Ngày</th><th className="px-5 py-4 text-left font-bold">Giờ</th><th className="px-5 py-4 text-left font-bold">Trạng thái</th><th className="px-5 py-4 text-left font-bold">Lý do</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {data.items.map((item) => (
                      <tr key={item.id} onClick={() => setSelectedId(item.id)} className={`cursor-pointer transition-colors hover:bg-slate-50/50 ${selected?.id === item.id ? 'bg-blue-50/50' : ''}`}>
                        <td className="px-5 py-4 font-bold text-slate-900">{formatDate(item.date)}</td>
                        <td className="px-5 py-4 font-medium text-slate-700">{item.time}</td>
                        <td className="px-5 py-4"><StatusBadge tone={statusTone(item.status)}>{item.statusLabel}</StatusBadge></td>
                        <td className="px-5 py-4 text-slate-500">{item.rejectReasonLabel || item.note || 'Không có'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-5 py-4 text-sm font-medium text-slate-600">
                <span>Trang {data.pagination.page} · Hiển thị {data.items.length}/{data.pagination.total} lượt phù hợp bộ lọc</span>
                <div className="flex gap-2">
                  <Button variant="secondary" className="rounded-full" disabled={!data.pagination.hasPrevious} onClick={() => changePage((data.pagination.page || 1) - 1)}><ChevronLeft className="h-4 w-4" /> Trước</Button>
                  <Button variant="secondary" className="rounded-full" disabled={!data.pagination.hasNext} onClick={() => changePage((data.pagination.page || 1) + 1)}>Sau <ChevronRight className="h-4 w-4" /></Button>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <h2 className="mb-6 flex items-center gap-3 text-xl font-black text-slate-900"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50"><Clock3 className="h-5 w-5 text-purple-600" /></div> Chi tiết lượt check-in</h2>
          {selected ? (
            <div className="space-y-4">
              <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-900 p-8 text-white shadow-lg">
                <p className="text-xs font-bold uppercase tracking-wide text-blue-200"><CalendarCheck className="inline h-3 w-3 mr-1" /> {formatDate(selected.date)}</p>
                <h2 className="mt-2 text-4xl font-black">{selected.time}</h2>
                <div className="mt-4"><StatusBadge tone={statusTone(selected.status)}>{selected.statusLabel}</StatusBadge></div>
              </div>
              <div className="grid gap-4">
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5"><p className="text-xs font-bold uppercase text-slate-500"><Clock3 className="inline h-3 w-3 mr-1" /> Thời gian ghi nhận</p><p className="mt-2 font-black text-slate-900">{formatDateTime(selected.checkedAt)}</p></div>
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5"><p className="text-xs font-bold uppercase text-slate-500">Lễ tân</p><p className="mt-2 font-black text-slate-900">{selected.checkedBy || 'Hệ thống'}</p></div>
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5"><p className="text-xs font-bold uppercase text-slate-500">Lý do / ghi chú</p><p className="mt-2 font-medium text-slate-700">{selected.rejectReasonLabel || selected.note || 'Không có ghi chú.'}</p></div>
                <div className="rounded-2xl bg-blue-50/50 p-5 text-blue-900 border border-blue-100"><p className="flex items-center gap-2 text-sm font-black"><MapPin className="h-4 w-4 text-blue-600" /> Gợi ý xử lý</p><p className="mt-2 text-sm font-medium leading-relaxed text-blue-800">Lượt hợp lệ dùng để đối chiếu quyền vào phòng. Lượt bị từ chối nên liên hệ lễ tân nếu bạn cần kiểm tra gói, công nợ hoặc QR.</p></div>
              </div>
            </div>
          ) : <EmptyState title="Chưa chọn lượt check-in" description="Chọn một dòng trong danh sách để xem chi tiết." />}
        </div>
      </div>
    </DashboardShell>
  );
}
