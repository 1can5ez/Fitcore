import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { CalendarDays, Check, ChevronLeft, ChevronRight, Hourglass, Loader2, Plus, RotateCcw, Search, Users, X, XCircle, List as ListIcon } from 'lucide-react';
import { DashboardShell, ManagerTopNav } from '../../shared/components/layout';
import { ReceptionistTopNav } from '../../components/receptionist/ReceptionistTopNav';
import { authService } from '../../services/authService';
import {
  bookMemberToClassSession,
  cancelClassSession,
  cancelClassBooking,
  cancelPTBooking,
  checkinAllClassSession,
  checkinPTBooking,
  completeClassSession,
  completePTBooking,
  confirmPTBooking,
  createClassSession,
  createGroupClass,
  createPTBooking,
  fetchClassSessionOptions,
  fetchClassSessions,
  fetchGroupClasses,
  fetchMemberBookingContext,
  fetchPTAvailableSlots,
  fetchScheduleActivityLogs,
  fetchScheduleEvents,
  fetchScheduleSummary,
  fetchScheduleTrainers,
  fetchWaitlist,
  noShowPTBooking,
  promoteWaitlist,
  searchScheduleMembers,
  searchScheduleTrainers,
  waitlistMemberToClassSession,
} from '../../api/adapters/managerScheduleApi';
import type {
  ClassSessionOption,
  GroupClassItem,
  PTAvailableSlot,
  ScheduleActivityLog,
  ScheduleEvent,
  ScheduleMemberSearchItem,
  ScheduleSummary,
  ScheduleTrainer,
  ScheduleTrainerSearchItem,
  WaitlistItem,
} from '../../api/types/schedule';

type ScheduleManagementPageProps = { mode?: 'manager' | 'receptionist' };
type ViewMode = 'day' | 'week' | 'month';
type KindFilter = 'ALL' | 'PT_SESSION' | 'GROUP_CLASS';

type ModalName = 'pt' | 'class' | 'session' | 'classBooking' | 'classAttendees' | null;

const emptySummary: ScheduleSummary = {
  today_events: 0,
  pt_sessions_today: 0,
  group_classes_today: 0,
  pending_confirmations: 0,
  busy_trainers: 0,
  trainer_total: 0,
  average_fill_rate: 0,
  waitlist_count: 0,
  pending_checkins: 0,
  no_shows_today: 0,
};

const two = (value: number) => String(value).padStart(2, '0');
const isoDate = (date: Date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
const parseLocalDate = (value: string) => {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year || new Date().getFullYear(), (month || 1) - 1, day || 1);
};
const todayValue = () => isoDate(new Date());
const eventPk = (event?: ScheduleEvent | null) => event?.id.split(':')[1] || '';
const viKind = (kind?: string | null) => kind === 'PT_SESSION' ? 'PT 1-1' : kind === 'GROUP_CLASS' ? 'Lớp nhóm' : 'Tất cả';
const formatTime = (value?: string | null) => value ? new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(new Date(value)) : '—';
const formatDate = (value?: string | null) => value ? new Intl.DateTimeFormat('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' }).format(new Date(value)) : '—';
const formatDateTime = (value?: string | null) => value ? new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(value)) : '—';
const friendlyError = (error: unknown) => error instanceof Error ? error.message : 'Không thể thực hiện thao tác. Vui lòng thử lại.';

const trainerStatusLabel = (status?: string | null) => ({
  ACTIVE: 'Đang hoạt động',
  LOCKED: 'Tài khoản khóa',
  INACTIVE: 'Tạm ngưng',
  ON_LEAVE: 'Đang nghỉ',
}[String(status || '')] || 'Đang hoạt động');
const statusTone = (status: string) => status.includes('CANCEL') ? 'bg-rose-100 text-rose-700' : status.includes('CHECK') || status.includes('COMPLETE') || status === 'IN_PROGRESS' ? 'bg-emerald-100 text-emerald-700' : status.includes('PENDING') || status.includes('WAIT') ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700';
const formLabel = 'text-xs font-black uppercase tracking-wide text-slate-500';
const formInput = 'h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100';
const formTextarea = 'min-h-[96px] w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100';

function combineDateTime(date: string, time: string) { return new Date(`${date}T${time}:00`).toISOString(); }
function eventDate(value: string) { return isoDate(new Date(value)); }
function addDays(date: string, days: number) { const d = parseLocalDate(date); d.setDate(d.getDate() + days); return isoDate(d); }
function startOfWeek(date: string) { const d = parseLocalDate(date); const day = d.getDay() || 7; d.setDate(d.getDate() - day + 1); return isoDate(d); }
function endOfWeek(date: string) { return addDays(startOfWeek(date), 6); }
function startOfMonth(date: string) { const d = parseLocalDate(date); d.setDate(1); return isoDate(d); }
function endOfMonth(date: string) { const d = parseLocalDate(date); return isoDate(new Date(d.getFullYear(), d.getMonth() + 1, 0)); }
function dateRange(date: string, viewMode: ViewMode) {
  if (viewMode === 'day') return { date_from: date, date_to: date };
  if (viewMode === 'week') return { date_from: startOfWeek(date), date_to: endOfWeek(date) };
  return { date_from: startOfMonth(date), date_to: endOfMonth(date) };
}
function datesBetween(start: string, end: string) {
  const out: string[] = [];
  const endTime = parseLocalDate(end).getTime();
  let current = start;
  for (let guard = 0; guard < 370 && parseLocalDate(current).getTime() <= endTime; guard += 1) {
    out.push(current);
    const next = addDays(current, 1);
    if (next === current) break;
    current = next;
  }
  return out;
}
function resourceLabel(event: ScheduleEvent) { return event.resource_label || (event.kind === 'PT_SESSION' ? event.trainer_name : event.room) || 'Chưa phân bổ'; }
function entitlementText(member: ScheduleMemberSearchItem | null, type: 'PT_SESSION' | 'GROUP_CLASS') { return member ? `${member.entitlements[type].remaining}/${member.entitlements[type].total} ${member.entitlements[type].unit}` : '—'; }

function Modal({ title, children, onClose, wide = false }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  return <div className='fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4'>
    <div className={`max-h-[92vh] w-full overflow-y-auto rounded-[2rem] bg-white p-6 shadow-2xl ${wide ? 'max-w-4xl' : 'max-w-2xl'}`}>
      <div className='mb-6 flex items-center justify-between'>
        <h3 className='text-xl font-black text-slate-900'>{title}</h3>
        <button onClick={onClose} className='rounded-full p-2 text-slate-500 hover:bg-slate-100 transition'><X className='h-5 w-5'/></button>
      </div>
      {children}
    </div>
  </div>;
}

export function ScheduleManagementPage({ mode = 'manager' }: ScheduleManagementPageProps) {
  const user = authService.getCurrentUser();
  const [date, setDate] = useState(todayValue());
  const [viewMode, setViewMode] = useState<ViewMode>('day');
  const [kind, setKind] = useState<KindFilter>('ALL');
  const [search, setSearch] = useState('');
  const [trainer, setTrainer] = useState('');
  const [room, setRoom] = useState('');
  const [status, setStatus] = useState('');
  const [summary, setSummary] = useState(emptySummary);
  const [events, setEvents] = useState<ScheduleEvent[]>([]);
  const [logs, setLogs] = useState<ScheduleActivityLog[]>([]);
  const [waitlist, setWaitlist] = useState<WaitlistItem[]>([]);
  const [trainers, setTrainers] = useState<ScheduleTrainer[]>([]);
  const [classes, setClasses] = useState<GroupClassItem[]>([]);
  const [selected, setSelected] = useState<ScheduleEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState<ModalName>(null);
  const [classBookingSessionId, setClassBookingSessionId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const range = useMemo(() => dateRange(date, viewMode), [date, viewMode]);
  const [appliedSearch, setAppliedSearch] = useState('');
  const [manualReloadTick, setManualReloadTick] = useState(0);
  const lastLoadId = useRef(0);
  const lastStaticLoadId = useRef(0);

  const eventParams = useMemo(() => ({ ...range, kind: kind === 'ALL' ? '' : kind, search: appliedSearch, trainer, room, status }), [range, kind, appliedSearch, trainer, room, status]);

  const loadStaticData = useCallback(async () => {
    const loadId = ++lastStaticLoadId.current;
    try {
      const [logData, waitData, trainerData, classData] = await Promise.all([
        fetchScheduleActivityLogs({ limit: 12 }),
        fetchWaitlist(),
        fetchScheduleTrainers(),
        fetchGroupClasses(),
      ]);
      if (loadId !== lastStaticLoadId.current) return;
      setLogs(logData); setWaitlist(waitData); setTrainers(trainerData); setClasses(classData);
    } catch (err) {
      if (loadId === lastStaticLoadId.current) setError(friendlyError(err));
    }
  }, []);

  const loadSchedule = useCallback(async () => {
    const loadId = ++lastLoadId.current;
    setLoading(true); setError('');
    try {
      const [summaryData, eventData] = await Promise.all([
        fetchScheduleSummary(range),
        fetchScheduleEvents(eventParams),
      ]);
      if (loadId !== lastLoadId.current) return;
      setSummary(summaryData); setEvents(eventData);
      setSelected((current) => eventData.find((item) => item.id === current?.id) || eventData[0] || null);
    } catch (err) {
      if (loadId === lastLoadId.current) setError(friendlyError(err));
    } finally {
      if (loadId === lastLoadId.current) setLoading(false);
    }
  }, [range, eventParams, manualReloadTick]);

  const reloadAll = useCallback(async () => {
    await Promise.all([loadSchedule(), loadStaticData()]);
  }, [loadSchedule, loadStaticData]);

  useEffect(() => { void loadStaticData(); }, [loadStaticData]);
  useEffect(() => { void loadSchedule(); }, [loadSchedule]);

  const filteredEvents = useMemo(() => events.filter((item) => kind === 'ALL' || item.kind === kind), [events, kind]);
  const boardEvents = useMemo(() => filteredEvents.filter((item) => item.status !== 'CANCELLED'), [filteredEvents]);
  const classAlmostFull = filteredEvents.filter((e) => e.kind === 'GROUP_CLASS' && Number(e.fill_rate || 0) >= 60).slice(0, 4);
  const availablePts = useMemo(() => trainers.map((t) => ({ ...t, events: events.filter((e) => e.trainer_name === t.name || e.instructor_name === t.name), chips: ['07:00','09:00','14:00', '16:00', '18:00'].filter((slot) => !events.some((e) => (e.trainer_name === t.name || e.instructor_name === t.name) && formatTime(e.start_time) === slot)) })).slice(0, 4), [trainers, events]);

  const runAction = async (label: string, fn: () => Promise<unknown>) => {
    if (!selected) return;
    setSubmitting(true); setError('');
    try { await fn(); await reloadAll(); } catch (err) { setError(`${label}: ${friendlyError(err)}`); } finally { setSubmitting(false); }
  };

  const openClassBooking = (event?: ScheduleEvent | null) => { setClassBookingSessionId(event?.kind === 'GROUP_CLASS' ? eventPk(event) : ''); setModal('classBooking'); };
  const moveDate = (delta: number) => setDate(addDays(date, viewMode === 'day' ? delta : viewMode === 'week' ? delta * 7 : delta * 31));
  const resetFilters = () => { setSearch(''); setAppliedSearch(''); setKind('ALL'); setTrainer(''); setRoom(''); setStatus(''); setDate(todayValue()); setViewMode('day'); setManualReloadTick((value) => value + 1); };

  const topNav = user ? (mode === 'receptionist' ? <ReceptionistTopNav active='booking' user={user} /> : <ManagerTopNav active='schedule' user={user} />) : undefined;
  const pageTitle = mode === 'receptionist' ? 'Đặt lịch & lịch tập' : 'Lịch PT & lớp nhóm';
  const pageDescription = mode === 'receptionist' ? 'Tạo lịch PT, đăng ký lớp nhóm, theo dõi chỗ trống và danh sách chờ tại quầy.' : 'Quản lý lịch huấn luyện cá nhân, lớp nhóm, phòng tập và tình trạng đặt lịch.';

  return <DashboardShell topNav={topNav}>
    <div className='space-y-5'>
      <header className='flex flex-wrap items-center justify-between gap-4'>
        <div className='flex items-center gap-3'><div className='rounded-2xl bg-white p-3 shadow-sm'><CalendarDays className='h-7 w-7 text-slate-800'/></div><div><h1 className='text-3xl font-black text-slate-950'>{pageTitle}</h1><p className='text-sm text-slate-500'>{pageDescription}</p></div></div>
        <div className='flex flex-wrap gap-3'>
          <button onClick={() => setModal('pt')} className='inline-flex items-center gap-2 rounded-full bg-indigo-600 px-5 py-3 text-sm font-black text-white shadow-sm hover:bg-indigo-700 transition'><Plus className='h-4 w-4'/>Tạo lịch PT</button>
          {mode === 'receptionist' ? <button onClick={() => setModal('classBooking')} className='inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-black text-white shadow-sm hover:bg-emerald-700 transition'><Users className='h-4 w-4'/>Đăng ký lớp nhóm</button> : <><button onClick={() => setModal('session')} className='inline-flex items-center gap-2 rounded-full bg-violet-600 px-5 py-3 text-sm font-black text-white shadow-sm hover:bg-violet-700 transition'><Users className='h-4 w-4'/>Tạo buổi lớp</button><button onClick={() => setModal('class')} className='inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white px-5 py-3 text-sm font-black text-violet-700 hover:bg-violet-50 transition'>Tạo bộ môn</button></>}
        </div>
      </header>

      <section className='grid gap-4 md:grid-cols-2 xl:grid-cols-6'>{[
        ['Buổi PT', summary.pt_sessions_today, viewMode === 'day' ? 'Trong ngày' : 'Trong khoảng', 'from-blue-600 to-cyan-400'], ['Lớp nhóm', summary.group_classes_today, viewMode === 'day' ? 'Trong ngày' : 'Trong khoảng', 'from-teal-500 to-emerald-400'], ['Chờ xác nhận', summary.pending_confirmations, 'Lịch', 'from-orange-500 to-amber-400'], ['PT đang bận', `${summary.busy_trainers}/${summary.trainer_total}`, 'PT', 'from-rose-500 to-pink-500'], ['Tỷ lệ lấp đầy', `${summary.average_fill_rate}%`, 'Trung bình', 'from-violet-600 to-fuchsia-500'], ['Học viên chờ', summary.waitlist_count, 'Người', 'from-emerald-600 to-green-400'],
      ].map(([label, value, unit, gradient]) => <div key={label} className={`rounded-3xl bg-gradient-to-br ${gradient} p-5 text-white shadow-lg`}><p className='text-sm font-semibold'>{label}</p><p className='mt-3 text-4xl font-black'>{value}</p><p className='mt-1 text-xs text-white/85'>{unit}</p><div className='mt-4 h-1.5 rounded-full bg-white/25'><div className='h-1.5 w-2/3 rounded-full bg-white/75'/></div></div>)}</section>

      <section className='rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm'><div className='grid gap-3 lg:grid-cols-[1.4fr_0.8fr_0.8fr_1fr_0.8fr_0.8fr_auto_auto]'><label className='relative'><Search className='absolute left-3 top-3.5 h-4 w-4 text-slate-400'/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder='Tìm kiếm hội viên / PT / mã lịch...' className='w-full rounded-full border border-slate-200 py-2.5 pl-9 pr-3 text-sm font-semibold outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100'/></label><input type='date' value={date} onChange={(e) => setDate(e.target.value)} className='rounded-full border border-slate-200 px-3 py-2.5 text-sm font-semibold outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100'/><select value={kind} onChange={(e) => setKind(e.target.value as KindFilter)} className='rounded-full border border-slate-200 px-3 py-2.5 text-sm font-semibold outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100'><option value='ALL'>Tất cả</option><option value='PT_SESSION'>PT 1-1</option><option value='GROUP_CLASS'>Lớp nhóm</option></select><select value={trainer} onChange={(e) => setTrainer(e.target.value)} className='rounded-full border border-slate-200 px-3 py-2.5 text-sm font-semibold outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100'><option value=''>Tất cả HLV</option>{trainers.map((t) => <option value={t.id} key={t.id}>{t.name}</option>)}</select><input value={room} onChange={(e) => setRoom(e.target.value)} placeholder='Phòng' className='rounded-full border border-slate-200 px-3 py-2.5 text-sm font-semibold outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100'/><select value={status} onChange={(e) => setStatus(e.target.value)} className='rounded-full border border-slate-200 px-3 py-2.5 text-sm font-semibold outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100'><option value=''>Tất cả</option><option value='PENDING'>Chờ xác nhận</option><option value='CONFIRMED'>Đã xác nhận</option><option value='CHECKED_IN'>Đã check-in</option><option value='COMPLETED'>Hoàn tất</option><option value='CANCELLED'>Đã hủy</option></select><button onClick={() => { setAppliedSearch(search.trim()); setManualReloadTick((value) => value + 1); }} className='rounded-full bg-slate-900 px-6 py-2.5 text-sm font-black text-white hover:bg-slate-800 transition'>Lọc</button><button onClick={resetFilters} className='rounded-full border border-slate-200 px-5 py-2.5 text-sm font-black text-slate-700 hover:bg-slate-50 transition'>Đặt lại</button></div></section>
      {error && <div className='rounded-2xl border border-rose-100 bg-rose-50 p-4 text-sm font-medium text-rose-700'>{error}</div>}

      <section className='grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]'>
        <div className='min-w-0 overflow-hidden rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm'>
          <div className='mb-4 flex flex-wrap items-center justify-between gap-3'>
            <div className='flex gap-2'>{(['ALL','PT_SESSION','GROUP_CLASS'] as KindFilter[]).map((k) => <button key={k} onClick={() => setKind(k)} className={`rounded-full px-4 py-2 text-sm font-black transition ${kind===k?'bg-indigo-600 text-white':'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{viKind(k)}</button>)}</div>
            <div className='flex items-center gap-2'><button onClick={() => moveDate(-1)} className='rounded-full border p-2 hover:bg-slate-50 transition'><ChevronLeft className='h-4 w-4'/></button><div className='rounded-full bg-slate-100 p-1 text-xs font-black'>{(['day','week','month'] as ViewMode[]).map((m) => <button key={m} onClick={() => setViewMode(m)} className={`rounded-full px-4 py-1.5 transition ${viewMode===m?'bg-indigo-600 text-white':'text-slate-600'}`}>{m==='day'?'Ngày':m==='week'?'Tuần':'Tháng'}</button>)}</div><button onClick={() => moveDate(1)} className='rounded-full border p-2 hover:bg-slate-50 transition'><ChevronRight className='h-4 w-4'/></button></div>
          </div>
          {loading ? <div className='flex min-h-[420px] items-center justify-center text-slate-500 font-semibold'><Loader2 className='mr-2 h-5 w-5 animate-spin'/>Đang tải lịch...</div> : viewMode === 'day' ? <DayBoard events={boardEvents} selected={selected} onSelect={setSelected}/> : <RangeBoard events={boardEvents} start={range.date_from} end={range.date_to} selected={selected} onSelect={setSelected}/>}        
        </div>
        <aside className='min-w-0 rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm xl:sticky xl:top-24 xl:max-h-[720px] xl:overflow-y-auto'><div className='mb-4 flex items-center justify-between'><h3 className='font-black text-lg text-slate-900'>Chi tiết lịch</h3>{selected && <span className={`rounded-full px-3 py-1 text-xs font-black tracking-wide ${statusTone(selected.status)}`}>{selected.status_label}</span>}</div>{!selected ? <p className='text-sm font-semibold text-slate-500'>Chọn một lịch để xem chi tiết.</p> : <div className='space-y-3 text-sm'><span className='inline-flex rounded-full bg-blue-100 px-3 py-1 text-xs font-black text-blue-700'>{viKind(selected.kind)}</span><Detail label='Mã lịch' value={selected.code || selected.id}/><Detail label={selected.kind==='PT_SESSION'?'Hội viên':'Tên lớp'} value={selected.member_name || selected.class_name || selected.title}/><Detail label='PT/HLV phụ trách' value={selected.trainer_name || selected.instructor_name || 'Chưa có dữ liệu'}/><Detail label='Quyền lợi / đăng ký' value={selected.kind==='PT_SESSION' ? `${selected.entitlement_remaining ?? 0} buổi còn lại` : `${selected.booked_count ?? 0}/${selected.capacity ?? 0} đăng ký · chờ ${selected.waitlist_count ?? 0}`}/><Detail label='Phòng/studio' value={selected.room || 'Chưa có dữ liệu'}/><Detail label='Ngày' value={formatDate(selected.start_time)}/><Detail label='Thời gian' value={`${formatTime(selected.start_time)} - ${formatTime(selected.end_time)}`}/><Detail label='Trạng thái check-in' value={selected.checked_in_at ? `Đã check-in ${formatTime(selected.checked_in_at)}` : 'Chưa check-in'}/><Detail label='Ghi chú' value={selected.note || 'Không có ghi chú'}/><ActionPanel event={selected} submitting={submitting} runAction={runAction} openClassBooking={openClassBooking} openClassAttendees={() => setModal('classAttendees')}/></div>}</aside>
      </section>

      <section className='rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm'><div className='mb-4 flex items-center justify-between gap-3'><div><h3 className='text-lg font-black text-slate-900'>Danh sách lịch trong khoảng đang xem</h3><p className='text-xs font-semibold text-slate-500 mt-1'>Danh sách dài được cuộn trong khung để không làm trang kéo quá sâu.</p></div><span className='rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-600'>{filteredEvents.length} lịch</span></div><div className='max-h-[520px] overflow-auto rounded-2xl border border-slate-100'><table className='min-w-[1200px] text-left text-sm'><thead className='sticky top-0 z-10 bg-slate-50 text-xs uppercase text-slate-500 font-bold'><tr>{['Mã lịch','Ngày','Hội viên','PT / Lớp','Loại','Gói / Bộ môn','Giờ','Phòng','Trạng thái','Check-in','Thanh toán','Thao tác'].map((h) => <th key={h} className='whitespace-nowrap px-4 py-3'>{h}</th>)}</tr></thead><tbody className='divide-y divide-slate-100'>{filteredEvents.map((e) => <tr key={e.id} className='hover:bg-slate-50 transition cursor-pointer'><td className='whitespace-nowrap px-4 py-3 font-black text-slate-900'>{e.code || e.id}</td><td className='whitespace-nowrap px-4 py-3 font-semibold text-slate-700'>{formatDate(e.start_time)}</td><td className='whitespace-nowrap px-4 py-3 font-bold text-slate-900'>{e.member_name || '—'}</td><td className='max-w-[180px] truncate whitespace-nowrap px-4 py-3 font-semibold text-slate-800'>{e.trainer_name || e.instructor_name || e.class_name}</td><td className='whitespace-nowrap px-4 py-3 font-semibold text-slate-700'>{viKind(e.kind)}</td><td className='whitespace-nowrap px-4 py-3 text-slate-600'>{e.kind==='PT_SESSION'?'Quyền lợi PT':'Bộ môn lớp nhóm'}</td><td className='whitespace-nowrap px-4 py-3 font-semibold text-slate-700'>{formatTime(e.start_time)} - {formatTime(e.end_time)}</td><td className='whitespace-nowrap px-4 py-3 text-slate-600'>{e.room}</td><td className='whitespace-nowrap px-4 py-3'><span className={`rounded-full px-2 py-1 text-[11px] font-black tracking-wide ${statusTone(e.status)}`}>{e.status_label}</span></td><td className='whitespace-nowrap px-4 py-3 text-slate-600'>{e.checked_in_at?'Đã check-in':'Chưa check-in'}</td><td className='whitespace-nowrap px-4 py-3 text-slate-600'>Theo hồ sơ DB</td><td className='whitespace-nowrap px-4 py-3'><button onClick={() => setSelected(e)} className='font-black text-indigo-600 hover:text-indigo-800'>Chi tiết</button></td></tr>)}{filteredEvents.length === 0 && <tr><td colSpan={12} className='py-8 text-center text-slate-500 font-semibold'>Không có lịch phù hợp bộ lọc hiện tại.</td></tr>}</tbody></table></div></section>

      <section className='grid gap-4 lg:grid-cols-4'><Widget title='Lớp sắp đầy'>{classAlmostFull.length ? classAlmostFull.map((e) => <div key={e.id} className='border-b py-2'><div className='flex justify-between text-sm font-bold'><span>{e.class_name || e.title}</span><span>{e.fill_rate}%</span></div><p className='text-xs text-slate-500'>{e.room} · {formatTime(e.start_time)} · {e.booked_count}/{e.capacity}</p><div className='mt-2 h-2 rounded-full bg-slate-100'><div className='h-2 rounded-full bg-rose-500' style={{ width: `${e.fill_rate || 0}%` }}/></div></div>) : <EmptySmall text='Chưa có lớp sắp đầy.'/>}</Widget><Widget title='Danh sách chờ'>{waitlist.slice(0,4).map((w) => <div key={w.id} className='flex items-center justify-between gap-3 border-b py-2 text-sm'><span><b>{w.position}. {w.member_name}</b><p className='text-xs text-slate-500'>{w.class_name} · {formatTime(w.start_time)}</p></span><button onClick={() => runAction('Đẩy waitlist', () => promoteWaitlist(w.id))} className='rounded-lg bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-700'>Đẩy</button></div>)}{waitlist.length === 0 && <EmptySmall text='Không có học viên chờ.'/>}</Widget><Widget title='PT còn slot hôm nay'>{availablePts.map((pt) => <div key={pt.id} className='border-b py-2 text-sm'><b>{pt.name}</b><p className='text-xs text-slate-500'>Còn {pt.chips.length} slot</p><div className='mt-2 flex gap-2'>{pt.chips.map((c) => <span key={c} className='rounded-lg bg-slate-100 px-2 py-1 text-xs'>{c}</span>)}</div></div>)}</Widget><Widget title='Nhật ký lịch gần đây'>{logs.slice(0,5).map((l) => <div key={l.id} className='grid grid-cols-[46px_1fr] gap-2 border-b py-2 text-xs'><b>{formatTime(l.time)}</b><span><b>{l.action_label}</b><p className='text-slate-500'>{l.note || `${l.target_type} #${l.target_id}`} · {l.actor}</p></span></div>)}</Widget></section>
    </div>
    {modal === 'pt' && <PTModal date={date} onClose={() => setModal(null)} onDone={() => { setModal(null); void reloadAll(); }}/>}    
    {modal === 'class' && <ClassModal onOpenSession={() => setModal('session')} onClose={() => setModal(null)} onDone={() => { setModal(null); void reloadAll(); }}/>}    
    {modal === 'session' && <SessionModal classes={classes} trainers={trainers} date={date} events={filteredEvents} onClose={() => setModal(null)} onDone={() => { setModal(null); void reloadAll(); }}/>}    
    {modal === 'classBooking' && <ClassEnrollmentModal range={range} initialSessionId={classBookingSessionId} onClose={() => setModal(null)} onDone={() => { setModal(null); void reloadAll(); }}/>}    
    {modal === 'classAttendees' && selected && <ClassAttendeesModal event={selected} onClose={() => setModal(null)} onCancelBooking={(id) => runAction('Hủy booking HV', () => cancelClassBooking(id, { reason: 'Hủy từ màn quản lý' }))}/>}
  </DashboardShell>;
}

function ActionPanel({ event, submitting, runAction, openClassBooking, openClassAttendees }: { event: ScheduleEvent; submitting: boolean; runAction: (label: string, fn: () => Promise<unknown>) => void; openClassBooking: (event: ScheduleEvent) => void; openClassAttendees: () => void }) {
  if (event.kind === 'GROUP_CLASS') return <div className='space-y-4'><div className='grid grid-cols-2 gap-2 pt-3'><Action disabled={submitting} onClick={() => openClassBooking(event)} icon={<Users className='h-4 w-4'/>} label='Đăng ký HV'/><Action disabled={submitting} onClick={() => runAction('Check-in lớp', () => checkinAllClassSession(eventPk(event)))} icon={<Check className='h-4 w-4'/>} label='Check-in lớp'/><Action disabled={submitting} onClick={() => runAction('Hoàn tất lớp', () => completeClassSession(eventPk(event)))} label='Hoàn tất lớp' icon={<Check className='h-4 w-4'/>}/><Action disabled={submitting} onClick={() => runAction('Hủy buổi lớp', () => cancelClassSession(eventPk(event), { reason: 'Hủy từ màn quản lý lịch' }))} label='Hủy buổi lớp' icon={<XCircle className='h-4 w-4'/>}/><Action disabled={submitting} onClick={openClassAttendees} label='Danh sách HV' icon={<ListIcon className='h-4 w-4'/>}/></div></div>;
  return <div className='grid grid-cols-2 gap-2 pt-3'><Action disabled={submitting || event.status !== 'PENDING'} onClick={() => runAction('Xác nhận', () => confirmPTBooking(eventPk(event)))} icon={<Check className='h-4 w-4'/>} label='Xác nhận'/><Action disabled={submitting || !['PENDING','CONFIRMED'].includes(event.status)} onClick={() => runAction('Check-in', () => checkinPTBooking(eventPk(event)))} icon={<Users className='h-4 w-4'/>} label='Check-in'/><Action disabled={submitting || ['CANCELLED','COMPLETED','NO_SHOW'].includes(event.status)} onClick={() => runAction('Hoàn tất', () => completePTBooking(eventPk(event)))} label='Hoàn tất' icon={<Check className='h-4 w-4'/>}/><Action disabled={submitting || !['PENDING','CONFIRMED'].includes(event.status)} onClick={() => runAction('Vắng mặt', () => noShowPTBooking(eventPk(event)))} label='Vắng mặt' icon={<Hourglass className='h-4 w-4'/>}/><Action disabled={submitting || ['CANCELLED','COMPLETED'].includes(event.status)} onClick={() => runAction('Hủy lịch', () => cancelPTBooking(eventPk(event), { reason: 'Hủy từ màn quản lý lịch' }))} label='Hủy lịch' icon={<XCircle className='h-4 w-4'/>}/></div>;
}

function DayBoard({ events, selected, onSelect }: { events: ScheduleEvent[]; selected: ScheduleEvent | null; onSelect: (event: ScheduleEvent) => void }) {
  const hours = Array.from({ length: 17 }, (_, i) => 6 + i);
  const resources = Array.from(new Set(events.map(resourceLabel))).slice(0, 8);
  if (events.length === 0) return <div className='flex min-h-[420px] items-center justify-center rounded-2xl border border-dashed text-slate-500'>Không có lịch trong ngày này.</div>;
  return <div className='max-h-[590px] overflow-auto rounded-2xl border border-slate-100 bg-white'><div className='min-w-[760px] grid' style={{ gridTemplateColumns: `76px repeat(${Math.max(resources.length, 1)}, minmax(150px, 1fr))` }}><div className='sticky top-0 z-10 border-b bg-slate-50 p-2 text-xs font-black text-slate-500'>Giờ</div>{resources.map((r) => <div key={r} className='sticky top-0 z-10 border-b border-l bg-slate-50 p-2 text-center text-xs font-black text-slate-700'>{r}</div>)}{hours.map((hour) => <div key={hour} className='contents'><div className='min-h-[72px] border-b bg-white p-2 text-xs font-semibold text-slate-500'>{String(hour).padStart(2,'0')}:00</div>{resources.map((resource) => <div key={`${hour}-${resource}`} className='min-h-[72px] border-b border-l bg-white p-1.5'>{events.filter((e) => resourceLabel(e) === resource && new Date(e.start_time).getHours() === hour).map((event) => <EventCard key={event.id} event={event} active={selected?.id === event.id} onSelect={() => onSelect(event)}/>)}</div>)}</div>)}</div></div>;
}

function RangeBoard({ events, start, end, selected, onSelect }: { events: ScheduleEvent[]; start: string; end: string; selected: ScheduleEvent | null; onSelect: (event: ScheduleEvent) => void }) {
  const days = datesBetween(start, end);
  const isLongRange = days.length > 10;
  return <div className='max-h-[590px] overflow-auto rounded-2xl border border-slate-100 bg-white p-2'><div className='grid min-w-[840px] gap-2' style={{ gridTemplateColumns: `repeat(${Math.min(days.length, 7)}, minmax(160px, 1fr))` }}>{days.map((day) => {
    const dayEvents = events.filter((e) => eventDate(e.start_time) === day);
    const shown = dayEvents.slice(0, isLongRange ? 4 : 7);
    const hidden = Math.max(0, dayEvents.length - shown.length);
    return <div key={day} className='min-h-[260px] rounded-2xl border border-slate-100 bg-slate-50 p-2'><div className='sticky top-0 z-[1] mb-2 rounded-xl bg-white/95 px-2 py-2 text-center text-xs font-black text-slate-700 shadow-sm'>{formatDate(`${day}T00:00:00`)}</div><div className='space-y-2'>{shown.map((event) => <EventCard key={event.id} event={event} active={selected?.id === event.id} onSelect={() => onSelect(event)}/>)}{hidden > 0 && <button type='button' className='w-full rounded-xl bg-white px-2 py-2 text-xs font-black text-indigo-600 shadow-sm'>+ {hidden} lịch khác trong ngày</button>}{dayEvents.length === 0 && <p className='py-8 text-center text-xs font-semibold text-slate-400'>Trống</p>}</div></div>;
  })}</div></div>;
}

function EventCard({ event, active, onSelect }: { key?: string; event: ScheduleEvent; active?: boolean; onSelect: () => void }) {
  return <button onClick={onSelect} className={`mb-1 w-full rounded-xl border p-2 text-left text-xs shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${event.kind==='PT_SESSION'?'border-blue-200 bg-blue-50 text-blue-800':'border-emerald-200 bg-emerald-50 text-emerald-800'} ${active ? 'ring-2 ring-indigo-500' : ''}`}><p className='truncate font-black'>{viKind(event.kind)}</p><p className='truncate font-semibold'>{event.member_name || event.class_name || event.title}</p><p className='font-bold'>{formatTime(event.start_time)} - {formatTime(event.end_time)}</p><p className='truncate text-[11px] opacity-75'>{resourceLabel(event)}</p></button>;
}

function Detail({ label, value }: { label: string; value: string | number }) { return <div className='rounded-2xl bg-slate-50 p-4'><p className='text-xs font-bold text-slate-500'>{label}</p><p className='mt-1 font-black text-slate-900'>{value}</p></div>; }
function Action({ label, icon, onClick, disabled }: { label: string; icon: ReactNode; onClick?: () => void; disabled?: boolean }) { return <button disabled={disabled} onClick={onClick} className='inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 px-4 py-2.5 text-xs font-black text-slate-700 disabled:cursor-not-allowed disabled:opacity-45 hover:bg-slate-50 transition'>{icon}{label}</button>; }
function Widget({ title, children }: { title: string; children: ReactNode }) { return <div className='rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm'><div className='mb-4 flex justify-between'><h3 className='font-black text-lg text-slate-900'>{title}</h3><button className='text-xs font-black text-indigo-600 hover:text-indigo-800'>Xem tất cả</button></div><div className='min-h-[120px]'>{children}</div></div>; }
function EmptySmall({ text }: { text: string }) { return <p className='py-6 text-sm text-slate-500'>{text}</p>; }

function MemberResult({ member, active, onClick }: { member: ScheduleMemberSearchItem; active?: boolean; onClick: () => void }) {
  return <button type='button' onClick={onClick} className={`w-full rounded-2xl border p-3 text-left text-sm ${active ? 'border-indigo-400 bg-indigo-50' : 'border-slate-100 bg-white hover:border-indigo-200'}`}><div className='flex items-center justify-between gap-3'><b>{member.full_name}</b><span className='text-xs font-bold text-slate-500'>{member.member_code}</span></div><p className='text-xs text-slate-500'>{member.phone || 'Chưa có SĐT'} · {member.current_package_name || 'Chưa có gói'}</p><div className='mt-2 flex flex-wrap gap-2 text-[11px] font-bold'><span className='rounded-full bg-blue-100 px-2 py-1 text-blue-700'>PT: {entitlementText(member, 'PT_SESSION')}</span><span className='rounded-full bg-emerald-100 px-2 py-1 text-emerald-700'>Lớp: {entitlementText(member, 'GROUP_CLASS')}</span>{member.has_debt && <span className='rounded-full bg-rose-100 px-2 py-1 text-rose-700'>Còn nợ</span>}</div></button>;
}

function PTModal({ date, onClose, onDone }: { date: string; onClose: () => void; onDone: () => void }) {
  const [formDate, setFormDate] = useState(date);
  const [memberQuery, setMemberQuery] = useState('');
  const [members, setMembers] = useState<ScheduleMemberSearchItem[]>([]);
  const [member, setMember] = useState<ScheduleMemberSearchItem | null>(null);
  const [trainerQuery, setTrainerQuery] = useState('');
  const [trainers, setTrainers] = useState<ScheduleTrainerSearchItem[]>([]);
  const [trainer, setTrainer] = useState<ScheduleTrainerSearchItem | null>(null);
  const [slots, setSlots] = useState<PTAvailableSlot[]>([]);
  const [slot, setSlot] = useState<PTAvailableSlot | null>(null);
  const [room, setRoom] = useState('PT Room 1');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      try { setMembers(await searchScheduleMembers({ q: memberQuery, benefit: 'PT_SESSION', limit: 12 })); } catch { setMembers([]); }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [memberQuery]);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      try { setTrainers(await searchScheduleTrainers({ q: trainerQuery, date: formDate, limit: 12 })); } catch { setTrainers([]); }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [trainerQuery, formDate]);

  useEffect(() => {
    if (!member?.id || !trainer?.id) { setSlots([]); setSlot(null); return; }
    void fetchPTAvailableSlots({ member_id: member.id, trainer_id: trainer.id, date: formDate, duration_minutes: 60 }).then((data) => { setSlots(data); setSlot(data.find((item) => item.available) || null); }).catch(() => setSlots([]));
  }, [member?.id, trainer?.id, formDate]);

  const chooseMember = async (item: ScheduleMemberSearchItem) => {
    setMember(item); setMemberQuery(`${item.full_name} · ${item.member_code}`);
    try {
      const context = await fetchMemberBookingContext({ member_id: item.id });
      setMember(context);
      if (context.assigned_pt) {
        const found = await searchScheduleTrainers({ q: context.assigned_pt.name, date: formDate, limit: 5 });
        setTrainers(found);
        const matched = found.find((pt) => pt.id === context.assigned_pt?.id);
        if (matched) { setTrainer(matched); setTrainerQuery(matched.name); }
      }
    } catch { /* keep selected member */ }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    try {
      if (!member || !trainer || !slot) throw new Error('Vui lòng chọn hội viên, PT và khung giờ còn trống.');
      if (!slot.available) throw new Error(slot.reason || 'Khung giờ này không khả dụng.');
      await createPTBooking({ member_id: member.id, trainer_id: trainer.id, start_time: slot.start_time, end_time: slot.end_time, room, note });
      onDone();
    } catch (err) { setError(friendlyError(err)); } finally { setBusy(false); }
  };

  return <Modal title='Tạo lịch PT 1-1' onClose={onClose} wide><form onSubmit={submit} className='grid gap-4 lg:grid-cols-[1fr_1fr]'>
    <section className='space-y-3'><h4 className='font-black'>1. Chọn hội viên</h4><input value={memberQuery} onChange={(e) => { setMemberQuery(e.target.value); setMember(null); }} placeholder='Tìm tên, SĐT hoặc mã hội viên...' className='h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100'/><div className='max-h-72 space-y-2 overflow-y-auto rounded-2xl bg-slate-50 p-2'>{members.map((m) => <MemberResult key={m.id} member={m} active={member?.id === m.id} onClick={() => void chooseMember(m)}/>)}{members.length === 0 && <p className='p-4 text-sm text-slate-500'>Gõ tên, SĐT hoặc mã hội viên để tìm.</p>}</div>{member && <div className='rounded-2xl border border-indigo-100 bg-indigo-50 p-3 text-sm'><b>{member.full_name}</b><p>PT còn lại: {entitlementText(member, 'PT_SESSION')}</p><p>Lớp còn lại: {entitlementText(member, 'GROUP_CLASS')}</p>{member.warnings?.map((w) => <p key={w} className='text-amber-700'>• {w}</p>)}</div>}</section>
    <section className='space-y-3'><h4 className='font-black'>2. Chọn ngày, HLV và khung giờ trống</h4><input type='date' value={formDate} onChange={(e) => setFormDate(e.target.value)} className='h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100'/><input value={trainerQuery} onChange={(e) => { setTrainerQuery(e.target.value); setTrainer(null); }} placeholder='Tìm huấn luyện viên...' className='h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100'/><div className='grid max-h-36 gap-2 overflow-y-auto'>{trainers.map((pt) => <button key={pt.id} type='button' onClick={() => { setTrainer(pt); setTrainerQuery(pt.name); }} className={`rounded-xl border p-3 text-left text-sm ${trainer?.id === pt.id ? 'border-indigo-400 bg-indigo-50' : 'border-slate-100'}`}><b>{pt.name}</b><p className='text-xs text-slate-500'>{pt.title || 'Huấn luyện viên'} · {trainerStatusLabel(pt.status)}</p></button>)}</div><div className='grid grid-cols-3 gap-2'>{slots.map((item) => <button type='button' key={item.start_time} disabled={!item.available} onClick={() => setSlot(item)} className={`rounded-xl border px-3 py-2 text-xs font-bold ${slot?.start_time === item.start_time ? 'border-indigo-500 bg-indigo-600 text-white' : item.available ? 'border-slate-200 bg-white text-slate-700' : 'cursor-not-allowed border-slate-100 bg-slate-100 text-slate-400'}`}>{item.label}</button>)}</div>{slots.length === 0 && <p className='rounded-2xl bg-slate-50 p-4 text-sm text-slate-500'>Chọn hội viên và huấn luyện viên để xem khung giờ trống.</p>}<input value={room} onChange={(e) => setRoom(e.target.value)} className='h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100' placeholder='Phòng'/><textarea value={note} onChange={(e) => setNote(e.target.value)} className='min-h-[92px] w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100' placeholder='Ghi chú'/>{error && <p className='text-sm font-semibold text-rose-600'>{error}</p>}<button disabled={busy || !member || !trainer || !slot?.available} className='w-full rounded-xl bg-indigo-600 px-4 py-3 font-bold text-white disabled:opacity-50'>{busy ? <Loader2 className='mx-auto h-5 w-5 animate-spin'/> : 'Tạo lịch PT'}</button></section>
  </form></Modal>;
}

function ClassEnrollmentModal({ range, initialSessionId, onClose, onDone }: { range: { date_from: string; date_to: string }; initialSessionId?: string; onClose: () => void; onDone: () => void }) {
  const [memberQuery, setMemberQuery] = useState('');
  const [members, setMembers] = useState<ScheduleMemberSearchItem[]>([]);
  const [member, setMember] = useState<ScheduleMemberSearchItem | null>(null);
  const [sessionQuery, setSessionQuery] = useState('');
  const [sessions, setSessions] = useState<ClassSessionOption[]>([]);
  const [session, setSession] = useState<ClassSessionOption | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      try { setMembers(await searchScheduleMembers({ q: memberQuery, benefit: 'GROUP_CLASS', limit: 12 })); } catch { setMembers([]); }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [memberQuery]);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      try {
        const data = await fetchClassSessionOptions({ ...range, q: sessionQuery, only_bookable: 1 });
        setSessions(data);
        const matched = initialSessionId ? data.find((item) => String(item.id) === String(initialSessionId)) : null;
        if (matched) setSession(matched);
      } catch { setSessions([]); }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [sessionQuery, range.date_from, range.date_to, initialSessionId]);

  const chooseMember = async (item: ScheduleMemberSearchItem) => {
    setMember(item); setMemberQuery(`${item.full_name} · ${item.member_code}`);
    try { setMember(await fetchMemberBookingContext({ member_id: item.id })); } catch { /* keep selected */ }
  };

  const submit = async (forceWaitlist = false) => {
    setBusy(true); setError('');
    try {
      if (!member || !session) throw new Error('Vui lòng chọn hội viên và buổi lớp.');
      if (forceWaitlist || session.is_full) await waitlistMemberToClassSession(session.id, { member_id: member.id, note: 'Đăng ký tại quầy' });
      else await bookMemberToClassSession(session.id, { member_id: member.id, note: 'Đăng ký tại quầy' });
      onDone();
    } catch (err) { setError(friendlyError(err)); } finally { setBusy(false); }
  };

  return <Modal title='Đăng ký lớp nhóm cho hội viên' onClose={onClose} wide><div className='grid gap-4 lg:grid-cols-[1fr_1.2fr]'>
    <section className='space-y-3'><h4 className='font-black'>1. Chọn hội viên</h4><input value={memberQuery} onChange={(e) => { setMemberQuery(e.target.value); setMember(null); }} placeholder='Tìm tên, SĐT hoặc mã hội viên...' className='h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100'/><div className='max-h-80 space-y-2 overflow-y-auto rounded-2xl bg-slate-50 p-2'>{members.map((m) => <MemberResult key={m.id} member={m} active={member?.id === m.id} onClick={() => void chooseMember(m)}/>)}{members.length === 0 && <p className='p-4 text-sm text-slate-500'>Gõ tên, SĐT hoặc mã hội viên để tìm.</p>}</div>{member && <div className='rounded-2xl border border-emerald-100 bg-emerald-50 p-3 text-sm'><b>{member.full_name}</b><p>Lượt lớp còn lại: {entitlementText(member, 'GROUP_CLASS')}</p>{member.warnings?.map((w) => <p key={w} className='text-amber-700'>• {w}</p>)}</div>}</section>
    <section className='space-y-3'><h4 className='font-black'>2. Chọn buổi lớp</h4><input value={sessionQuery} onChange={(e) => setSessionQuery(e.target.value)} placeholder='Tìm lớp, phòng, HLV...' className='h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100'/><div className='max-h-96 space-y-2 overflow-y-auto rounded-2xl bg-slate-50 p-2'>{sessions.map((s) => <button key={s.id} type='button' onClick={() => setSession(s)} className={`w-full rounded-2xl border p-3 text-left text-sm ${session?.id === s.id ? 'border-emerald-400 bg-emerald-50' : 'border-slate-100 bg-white hover:border-emerald-200'}`}><div className='flex items-center justify-between gap-3'><b>{s.class_name}</b><span className={`rounded-full px-2 py-1 text-[11px] font-bold ${s.is_full ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>{s.is_full ? 'Đầy' : `Còn ${s.available_slots} chỗ`}</span></div><p className='text-xs text-slate-500'>{formatDateTime(s.start_time)} · {s.room} · {s.instructor.name}</p><p className='text-xs font-semibold text-slate-600'>{s.booked_count}/{s.capacity} đăng ký · chờ {s.waitlist_count}</p></button>)}{sessions.length === 0 && <p className='p-4 text-sm text-slate-500'>Không có buổi lớp phù hợp trong khoảng đang xem.</p>}</div>{error && <p className='text-sm font-semibold text-rose-600'>{error}</p>}<div className='grid grid-cols-2 gap-2'><button disabled={busy || !member || !session || session.is_full} onClick={() => void submit(false)} className='rounded-xl bg-emerald-600 px-4 py-3 font-bold text-white disabled:opacity-50'>{busy ? 'Đang xử lý...' : 'Đăng ký lớp'}</button><button disabled={busy || !member || !session} onClick={() => void submit(true)} className='rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 font-bold text-amber-700 disabled:opacity-50'>Đưa vào chờ</button></div></section>
  </div></Modal>;
}

function ClassModal({ onClose, onDone, onOpenSession }: { onClose: () => void; onDone: () => void; onOpenSession: () => void }) {
  const [form, setForm] = useState({ name: '', level: 'ALL', default_capacity: 20, duration_minutes: 60, description: '' });
  const [error, setError] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try { await createGroupClass(form); onDone(); }
    catch (err) { setError(friendlyError(err)); }
  };
  return <Modal title='Tạo bộ môn lớp nhóm' onClose={onClose}>
    <form onSubmit={submit} className='space-y-4'>
      <div className='rounded-2xl border border-indigo-100 bg-indigo-50 p-4 text-sm font-semibold text-indigo-800'>Bộ môn là mẫu lớp dùng nhiều lần, ví dụ Yoga Flow, HIIT Burn. Sau khi tạo bộ môn, quản lý có thể tạo các buổi lớp theo ngày, phòng và huấn luyện viên.</div>
      <label className='grid gap-1.5'><span className={formLabel}>Tên bộ môn *</span><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder='Ví dụ: Yoga Flow, HIIT Burn...' className={formInput} /></label>
      <div className='grid gap-4 md:grid-cols-2'>
        <label className='grid gap-1.5'><span className={formLabel}>Trình độ phù hợp</span><select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })} className={formInput}><option value='ALL'>Mọi trình độ</option><option value='BEGINNER'>Cơ bản</option><option value='INTERMEDIATE'>Trung cấp</option><option value='ADVANCED'>Nâng cao</option></select></label>
        <label className='grid gap-1.5'><span className={formLabel}>Thời lượng mặc định</span><input type='number' min={1} value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: Number(e.target.value) })} className={formInput} /></label>
        <label className='grid gap-1.5'><span className={formLabel}>Sức chứa mặc định</span><input type='number' min={1} value={form.default_capacity} onChange={(e) => setForm({ ...form, default_capacity: Number(e.target.value) })} className={formInput} /></label>
      </div>
      <label className='grid gap-1.5'><span className={formLabel}>Mô tả ngắn</span><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder='Mục tiêu buổi học, đối tượng phù hợp, lưu ý cho lễ tân và HLV...' className={formTextarea} /></label>
      {error && <p className='rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600'>{error}</p>}
      <div className='grid gap-3 sm:grid-cols-2'><button className='rounded-2xl bg-violet-600 px-4 py-3 font-black text-white shadow-lg shadow-violet-100'>Tạo bộ môn</button><button type='button' onClick={onOpenSession} className='rounded-2xl border border-slate-200 px-4 py-3 font-black text-slate-700 hover:bg-slate-50'>Chuyển sang tạo buổi lớp</button></div>
    </form>
  </Modal>;
}

function SessionModal({ classes, trainers, date, events, onClose, onDone }: { classes: GroupClassItem[]; trainers: ScheduleTrainer[]; date: string; events: ScheduleEvent[]; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({ date: date, group_class_id: '', instructor_id: '', start: '06:30', end: '07:30', room: 'Studio 1', capacity: 20, note: '' });
  const [error, setError] = useState('');
  
  const selectedTrainer = trainers.find(t => String(t.id) === String(form.instructor_id));
  const busyEvents = selectedTrainer ? events.filter(e => (e.trainer_name === selectedTrainer.name || e.instructor_name === selectedTrainer.name) && e.start_time.startsWith(form.date) && !['CANCELLED', 'NO_SHOW'].includes(e.status)).sort((a,b) => a.start_time.localeCompare(b.start_time)) : [];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try { await createClassSession({ group_class_id: Number(form.group_class_id), instructor_id: Number(form.instructor_id), start_time: combineDateTime(form.date, form.start), end_time: combineDateTime(form.date, form.end), room: form.room, capacity: Number(form.capacity), note: form.note }); onDone(); }
    catch (err) { setError(friendlyError(err)); }
  };
  return <Modal title='Tạo buổi lớp nhóm' onClose={onClose}>
    <form onSubmit={submit} className='space-y-4'>
      <div className='rounded-2xl border border-emerald-100 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800'>Buổi lớp là lịch học cụ thể trong ngày. Hội viên sẽ đăng ký vào buổi này, hệ thống kiểm tra sức chứa, quyền lợi lớp nhóm và danh sách chờ.</div>
      <div className='grid gap-4 md:grid-cols-2'>
        <label className='grid gap-1.5 md:col-span-2'><span className={formLabel}>Bộ môn lớp *</span><select required value={form.group_class_id} onChange={(e) => setForm({ ...form, group_class_id: e.target.value })} className={formInput}><option value=''>Chọn bộ môn lớp</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className='grid gap-1.5 md:col-span-2'><span className={formLabel}>Huấn luyện viên phụ trách *</span><select required value={form.instructor_id} onChange={(e) => setForm({ ...form, instructor_id: e.target.value })} className={formInput}><option value=''>Chọn huấn luyện viên</option>{trainers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        {busyEvents.length > 0 && <div className='md:col-span-2 rounded-2xl bg-amber-50 p-3 text-sm font-semibold text-amber-800'><span className='block mb-1 font-bold'>Lịch trình đã có của {selectedTrainer?.name} ngày {form.date}:</span><ul className='list-disc pl-5 space-y-1'>{busyEvents.map(e => <li key={e.id}>{formatTime(e.start_time)} - {formatTime(e.end_time)} : {viKind(e.kind)} ({e.status_label})</li>)}</ul></div>}
        {busyEvents.length === 0 && selectedTrainer && <div className='md:col-span-2 rounded-2xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800'>Trong ngày {form.date}, {selectedTrainer.name} chưa có lịch nào. Hoàn toàn trống giờ!</div>}
        <label className='grid gap-1.5 md:col-span-2'><span className={formLabel}>Ngày diễn ra *</span><input type='date' required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={formInput} /></label>
        <label className='grid gap-1.5'><span className={formLabel}>Giờ bắt đầu</span><input type='time' value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} className={formInput} /></label>
        <label className='grid gap-1.5'><span className={formLabel}>Giờ kết thúc</span><input type='time' value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} className={formInput} /></label>
        <label className='grid gap-1.5'><span className={formLabel}>Phòng / studio</span><input value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} className={formInput} /></label>
        <label className='grid gap-1.5'><span className={formLabel}>Sức chứa</span><input type='number' min={1} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} className={formInput} /></label>
      </div>
      <label className='grid gap-1.5'><span className={formLabel}>Ghi chú vận hành</span><textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder='Ví dụ: lớp phù hợp người mới, cần chuẩn bị thảm yoga...' className={formTextarea} /></label>
      {error && <p className='rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600'>{error}</p>}
      <button className='w-full rounded-2xl bg-violet-600 px-4 py-3 font-black text-white shadow-lg shadow-violet-100'>Tạo buổi lớp</button>
    </form>
  </Modal>;
}

function ClassAttendeesModal({ event, onClose, onCancelBooking }: { event: ScheduleEvent; onClose: () => void; onCancelBooking: (id: string | number) => void }) {
  const allAttendees = (event.attendees || []).filter(a => a.status !== 'CANCELLED');
  const official = allAttendees.filter(a => a.status !== 'WAITLISTED');
  const waitlisted = allAttendees.filter(a => a.status === 'WAITLISTED');
  
  return <Modal title={`Danh sách học viên: ${event.class_name || event.title}`} onClose={onClose} wide>
    <div className='mb-4 text-sm text-slate-500 font-semibold'>
      Sĩ số hiện tại: <strong className='text-slate-800'>{official.length}</strong> / {event.capacity || 'Không giới hạn'}
    </div>
    {allAttendees.length === 0 ? <div className='py-8 text-center text-slate-500'>Chưa có hội viên nào đăng ký lớp này.</div> : <div className='grid gap-6'>
      {official.length > 0 && <div>
        <h5 className='mb-3 text-xs font-black uppercase text-emerald-600'>Danh sách chính thức ({official.length})</h5>
        <div className='grid gap-3 sm:grid-cols-2'>
          {official.map(a => (
            <div key={a.id} className='flex items-center justify-between rounded-2xl border border-emerald-100 bg-emerald-50/50 p-4'>
              <div className='flex items-center gap-3'>
                <div className='flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 font-black text-emerald-700'>{a.member_name.charAt(0)}</div>
                <div>
                  <p className='font-bold text-slate-900'>{a.member_name}</p>
                  <p className='text-xs font-semibold text-slate-500'>{a.member_code} • {a.phone || 'Không có SĐT'}</p>
                </div>
              </div>
              <button onClick={() => { onCancelBooking(a.id); onClose(); }} className='rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-black text-rose-600 shadow-sm transition hover:bg-rose-50 hover:text-rose-700'>Hủy đăng ký</button>
            </div>
          ))}
        </div>
      </div>}
      
      {waitlisted.length > 0 && <div>
        <h5 className='mb-3 text-xs font-black uppercase text-amber-600'>Đang trong hàng chờ ({waitlisted.length})</h5>
        <div className='grid gap-3 sm:grid-cols-2'>
          {waitlisted.map((a, i) => (
            <div key={a.id} className='flex items-center justify-between rounded-2xl border border-amber-100 bg-amber-50/50 p-4'>
              <div className='flex items-center gap-3'>
                <div className='flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 font-black text-amber-700'>#{i + 1}</div>
                <div>
                  <p className='font-bold text-slate-900'>{a.member_name}</p>
                  <p className='text-xs font-semibold text-slate-500'>{a.member_code} • {a.phone || 'Không có SĐT'}</p>
                </div>
              </div>
              <button onClick={() => { onCancelBooking(a.id); onClose(); }} className='rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-black text-rose-600 shadow-sm transition hover:bg-rose-50 hover:text-rose-700'>Rời hàng chờ</button>
            </div>
          ))}
        </div>
      </div>}
    </div>}
  </Modal>;
}
