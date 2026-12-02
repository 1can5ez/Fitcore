import type { ReactNode } from 'react';
import { AlertTriangle, CalendarDays, CheckCircle2, Clock, Dumbbell, RefreshCw, Save, Search, UserCheck, Users, XCircle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ptPortalApi, type PTScheduleItem } from '../../api/adapters/ptPortalApi';
import { PTTopNav } from '../../components/trainer/PTTopNav';
import { authService } from '../../services/authService';
import { DashboardShell, PageHeader } from '../../shared/components/layout';
import { Alert, EmptyState, StatCard, StatusBadge } from '../../shared/components/business';
import { Button, Card, Textarea } from '../../shared/components/ui';

const todayISO = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const statusTone = (status: string) => {
  if (['COMPLETED'].includes(status)) return 'green';
  if (['NO_SHOW', 'CANCELLED'].includes(status)) return 'red';
  if (['PENDING', 'SCHEDULED'].includes(status)) return 'amber';
  return 'blue';
};

const typeLabel = (item: PTScheduleItem) => item.type === 'PT' ? 'PT 1-1' : 'Lớp nhóm';
const itemTitle = (item: PTScheduleItem) => item.memberName || item.memberOrClass || item.title || 'Lịch tập';

export function PTSchedulePlaceholderPage() {
  const user = authService.getCurrentUser();
  const [date, setDate] = useState(todayISO());
  const [items, setItems] = useState<PTScheduleItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [recordNote, setRecordNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await ptPortalApi.schedule(date);
      setItems(res.items);
      setSelectedId((prev) => (prev && res.items.some((item) => item.id === prev) ? prev : res.items[0]?.id || ''));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải lịch PT.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [date]);

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return items.filter((item) => {
      const matchesType = typeFilter === 'ALL' || item.type === typeFilter;
      const content = `${itemTitle(item)} ${item.memberCode || ''} ${item.room || ''} ${item.bookingId || ''}`.toLowerCase();
      return matchesType && (!keyword || content.includes(keyword));
    });
  }, [items, query, typeFilter]);

  const selected = filtered.find((item) => item.id === selectedId) || filtered[0] || null;
  const ptCount = items.filter((item) => item.type === 'PT').length;
  const classCount = items.filter((item) => item.type !== 'PT').length;
  const completedCount = items.filter((item) => item.status === 'COMPLETED').length;
  const needRecordCount = items.filter((item) => item.canRecord && item.status !== 'COMPLETED').length;

  const record = async (action: 'COMPLETE' | 'NO_SHOW') => {
    if (!selected) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const updated = await ptPortalApi.recordSchedule(selected.id, { action, note: recordNote });
      setItems((prev) => prev.map((item) => item.id === updated.id ? updated : item));
      setRecordNote('');
      setMessage(action === 'COMPLETE' ? 'Đã ghi nhận hoàn tất buổi tập.' : 'Đã ghi nhận học viên vắng mặt.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật lịch.');
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  return (
    <DashboardShell topNav={<PTTopNav active="schedule" user={user} />}>
      <PageHeader
        title="Lịch dạy"
        icon={<CalendarDays className="h-7 w-7" />}
        description="Theo dõi buổi PT 1-1, lớp nhóm phụ trách và ghi nhận kết quả sau buổi tập."
        actions={(
          <div className="flex flex-wrap items-center gap-2">
            <input className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 shadow-sm" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            <Button variant="secondary" onClick={load}><RefreshCw className="h-4 w-4" />Tải lại</Button>
          </div>
        )}
      />

      {error ? <Alert variant="error" title="Có lỗi xảy ra">{error}</Alert> : null}
      {message ? <Alert variant="success" title="Đã cập nhật">{message}</Alert> : null}
      {loading ? <Alert title="Đang tải lịch">Hệ thống đang lấy lịch dạy mới nhất từ dữ liệu đặt lịch.</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Tổng lịch trong ngày" value={`${items.length}`} helper="PT và lớp nhóm" icon={CalendarDays} tone="blue" />
        <StatCard label="Buổi PT 1-1" value={`${ptCount}`} helper="học viên cá nhân" icon={Dumbbell} tone="purple" />
        <StatCard label="Lớp nhóm" value={`${classCount}`} helper="lớp phụ trách" icon={Users} tone="cyan" />
        <StatCard label="Cần ghi nhận" value={`${needRecordCount}`} helper={`${completedCount} buổi đã hoàn tất`} icon={Save} tone={needRecordCount > 0 ? 'amber' : 'green'} />
      </div>

      <Card className="p-4">
        <div className="grid gap-3 lg:grid-cols-[1fr_180px_180px]">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm font-semibold outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100" placeholder="Tìm học viên, lớp, phòng hoặc mã lịch..." value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
          <select className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
            <option value="ALL">Tất cả lịch</option>
            <option value="PT">PT 1-1</option>
            <option value="GROUP_CLASS">Lớp nhóm</option>
            <option value="GROUP">Lớp nhóm</option>
          </select>
          <Button variant="secondary" onClick={() => { setQuery(''); setTypeFilter('ALL'); }}>Đặt lại</Button>
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,0.95fr)_minmax(420px,1.25fr)]">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-black text-slate-900">Danh sách lịch</h2>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-600">{filtered.length} lịch</span>
          </div>
          <div className="max-h-[620px] space-y-3 overflow-y-auto pr-2">
            {filtered.length === 0 ? (
              <EmptyState title="Không có lịch phù hợp" description="Thử đổi ngày xem lịch hoặc bộ lọc." />
            ) : filtered.map((item) => (
              <button key={item.id} onClick={() => setSelectedId(item.id)} className={`w-full rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-lg ${selected?.id === item.id ? 'border-blue-400 bg-blue-50 shadow-md shadow-blue-100' : 'border-slate-100 bg-white'}`}>
                <div className="flex items-start gap-3">
                  <div className="flex h-14 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-slate-50 text-blue-700">
                    <span className="text-base font-black">{item.startLabel || item.time}</span>
                    <span className="text-[10px] font-bold text-slate-400">{item.endLabel || ''}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-black text-slate-900">{itemTitle(item)}</p>
                      <StatusBadge tone={item.type === 'PT' ? 'purple' : 'blue'}>{typeLabel(item)}</StatusBadge>
                      <StatusBadge tone={statusTone(item.status)}>{item.statusLabel || item.status}</StatusBadge>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-slate-500">{item.bookingId || item.memberCode || '—'} · {item.room || 'Chưa có phòng'}</p>
                    {item.type !== 'PT' ? <p className="mt-2 text-xs font-bold text-cyan-700">{item.enrolledCount ?? 0}/{item.capacity ?? 0} học viên đã đăng ký</p> : null}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </Card>

        <Card className="p-5 xl:sticky xl:top-24 xl:max-h-[760px] xl:overflow-y-auto">
          {!selected ? (
            <EmptyState title="Chưa chọn lịch" description="Chọn một buổi trong danh sách để xem chi tiết và ghi nhận kết quả." />
          ) : (
            <div className="space-y-5">
              <div className="rounded-[1.5rem] bg-gradient-to-br from-slate-950 via-blue-950 to-teal-900 p-5 text-white shadow-xl shadow-slate-300/70">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-white/60">{selected.bookingId}</p>
                    <h2 className="mt-2 text-2xl font-black">{itemTitle(selected)}</h2>
                    <p className="mt-2 text-sm font-semibold text-white/75">{selected.dateLabel || selected.date} · {selected.time}</p>
                  </div>
                  <StatusBadge tone={statusTone(selected.status)}>{selected.statusLabel || selected.status}</StatusBadge>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <InfoTile label="Loại lịch" value={typeLabel(selected)} icon={<CalendarDays className="h-4 w-4" />} />
                <InfoTile label="Phòng" value={selected.room || '--'} icon={<Users className="h-4 w-4" />} />
                <InfoTile label="Hội viên / lớp" value={itemTitle(selected)} icon={<UserCheck className="h-4 w-4" />} />
                <InfoTile label="Mã liên quan" value={selected.memberCode || selected.bookingId || '--'} icon={<CheckCircle2 className="h-4 w-4" />} />
              </div>

              {selected.note ? <div className="rounded-2xl bg-amber-50 p-4 text-sm font-semibold text-amber-800">Ghi chú hiện tại: {selected.note}</div> : null}

              <div className="rounded-[1.25rem] border border-slate-100 bg-slate-50 p-4">
                <h3 className="mb-3 flex items-center gap-2 text-base font-black text-slate-900"><Save className="h-4 w-4 text-blue-600" /> Ghi nhận sau buổi tập</h3>
                <Textarea label="Ghi chú cho buổi này" rows={4} placeholder="Ví dụ: học viên hoàn thành tốt, cần giảm cường độ buổi sau..." value={recordNote} onChange={(event) => setRecordNote(event.target.value)} />
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Button onClick={() => record('COMPLETE')} disabled={saving || !selected.canRecord} className="bg-emerald-600 hover:bg-emerald-700"><CheckCircle2 className="h-4 w-4" />Hoàn tất</Button>
                  {selected.type === 'PT' ? <Button variant="danger" onClick={() => record('NO_SHOW')} disabled={saving || !selected.canRecord}><XCircle className="h-4 w-4" />Vắng mặt</Button> : null}
                </div>
                {!selected.canRecord ? <p className="mt-3 text-xs font-semibold text-slate-500">Lịch này đã kết thúc hoặc không còn cho phép ghi nhận.</p> : null}
              </div>
            </div>
          )}
        </Card>
      </div>
    </DashboardShell>
  );
}

function InfoTile({ label, value, icon }: { label: string; value: string; icon: ReactNode }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-400">{icon}{label}</div>
      <p className="mt-2 font-black text-slate-900">{value}</p>
    </div>
  );
}
