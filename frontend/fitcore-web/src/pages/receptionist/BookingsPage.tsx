import { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, Clock3, Users } from 'lucide-react';
import { bookingApi } from '../../api/adapters/bookingApi';
import type { BookingRow, BookingTypeCode, EligibilityResponse, MemberOption, SlotOption } from '../../api/types/booking';
import { ReceptionistTopNav } from '../../components/receptionist/ReceptionistTopNav';
import { DashboardShell, PageHeader } from '../../shared/components/layout';
import { EmptyState, SectionCard, StatCard, StatusBadge } from '../../shared/components/business';
import { Card } from '../../shared/components/ui';
import { authService } from '../../services/authService';

const user = authService.getCurrentUser()!;
const SERVER_ERROR = 'Không tải được dữ liệu. Vui lòng kiểm tra kết nối máy chủ.';

export function BookingsPage() {
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [slots, setSlots] = useState<SlotOption[]>([]);
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [eligibility, setEligibility] = useState<EligibilityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [memberCode, setMemberCode] = useState('');
  const [bookingType, setBookingType] = useState<BookingTypeCode>('PT_SESSION');
  const [slotId, setSlotId] = useState<number | ''>('');
  const [note, setNote] = useState('');

  const loadInitial = async () => {
    setLoading(true);
    setError('');
    try {
      const [m, s, b] = await Promise.all([bookingApi.listMembers(), bookingApi.listSlots(), bookingApi.listBookings()]);
      setMembers(m);
      setSlots(s);
      setBookings(b);
    } catch {
      setError(SERVER_ERROR);
    } finally {
      setLoading(false);
    }
  };

  const refreshAfterAction = async (targetMemberCode?: string) => {
    const [s, b] = await Promise.all([bookingApi.listSlots(), bookingApi.listBookings()]);
    setSlots(s);
    setBookings(b);
    const code = targetMemberCode ?? memberCode;
    if (code) {
      const e = await bookingApi.getEligibility(code);
      setEligibility(e);
    }
  };

  useEffect(() => {
    loadInitial();
  }, []);

  useEffect(() => {
    if (!memberCode) {
      setEligibility(null);
      return;
    }
    bookingApi.getEligibility(memberCode).then(setEligibility).catch(() => setError(SERVER_ERROR));
  }, [memberCode]);

  const selectedMember = useMemo(() => members.find((m) => m.member_code === memberCode), [members, memberCode]);
  const filteredSlots = useMemo(() => slots.filter((s) => s.type_label === (bookingType === 'PT_SESSION' ? 'Buổi tập với PT' : 'Lớp nhóm')), [slots, bookingType]);
  const ptRemaining = eligibility?.entitlements.find((e) => e.type_label === 'Buổi tập với PT')?.remaining_qty ?? 0;
  const groupRemaining = eligibility?.entitlements.find((e) => e.type_label === 'Lớp nhóm')?.remaining_qty ?? 0;
  const canBook = bookingType === 'PT_SESSION' ? eligibility?.can_book_pt : eligibility?.can_book_group_class;

  const onCreateBooking = async () => {
    if (!memberCode || !slotId) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const res = await bookingApi.createBooking({ member_code: memberCode, slot_id: Number(slotId), booking_type: bookingType, note });
      setMessage(res.message);
      setSlotId('');
      setNote('');
      await refreshAfterAction(memberCode);
    } catch (e: any) {
      setError(e?.message || SERVER_ERROR);
    } finally {
      setSaving(false);
    }
  };

  const onCancelBooking = async (booking: BookingRow) => {
    const reason = window.prompt('Nhập lý do hủy lịch', '');
    if (reason === null) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const res = await bookingApi.cancelBooking(booking.id, reason.trim());
      setMessage(res.message);
      await refreshAfterAction(booking.member_code);
    } catch (e: any) {
      setError(e?.message || SERVER_ERROR);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <DashboardShell topNav={<ReceptionistTopNav active="booking" user={user} />}><Card className="p-6">Đang tải dữ liệu...</Card></DashboardShell>;
  }

  return (
    <DashboardShell topNav={<ReceptionistTopNav active="booking" user={user} />}>
      <PageHeader
        title="Đặt lịch"
        icon={<CalendarCheck className="h-7 w-7" />}
        description="Đặt lịch PT hoặc lớp nhóm dựa trên quyền lợi còn lại của hội viên."
      />

      {error ? (
        <EmptyState
          title="Không tải được dữ liệu"
          description="Không tải được dữ liệu. Vui lòng kiểm tra kết nối máy chủ."
          action={<button className="rounded-xl border px-3 py-2 text-sm font-semibold" onClick={loadInitial}>Thử lại</button>}
        />
      ) : null}

      {message ? <Card className="border-emerald-200 bg-emerald-50 p-4 text-emerald-700">{message}</Card> : null}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Hội viên đã chọn" value={selectedMember ? '1' : '0'} helper={selectedMember?.full_name ?? 'Chưa chọn hội viên'} icon={Users} tone="blue" />
        <StatCard label="Quyền lợi PT còn lại" value={String(ptRemaining)} helper="Buổi tập với PT" icon={Clock3} tone="purple" />
        <StatCard label="Quyền lợi lớp nhóm còn lại" value={String(groupRemaining)} helper="Lớp nhóm" icon={Clock3} tone="green" />
        <StatCard label="Lịch sắp tới" value={String(bookings.length)} helper="Tổng lịch đã tạo" icon={CalendarCheck} tone="amber" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="mb-5 flex items-center gap-2"><CalendarCheck className="h-5 w-5 text-slate-400" /><h2 className="text-xl font-black text-slate-900">Tạo lịch mới</h2></div>
          <div className="grid gap-4 md:grid-cols-2">
            <select className="h-12 w-full rounded-full border border-slate-200 bg-white px-4 font-semibold outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" value={memberCode} onChange={(e) => setMemberCode(e.target.value)}>
              <option value="">Chọn hội viên</option>
              {members.map((m) => <option key={m.member_code} value={m.member_code}>{m.full_name} - {m.member_code}</option>)}
            </select>
            <div className="flex h-12 items-center rounded-full border border-slate-100 bg-slate-50 px-4 text-sm font-bold text-slate-700 shadow-sm">{selectedMember ? `${selectedMember.status_label} · ${selectedMember.phone}` : 'Vui lòng chọn hội viên'}</div>

            <div className="md:col-span-2 rounded-2xl border border-slate-100 bg-slate-50 p-4 shadow-sm">
              <p className="text-xs font-black uppercase tracking-wider text-slate-500">Quyền lợi còn lại</p>
              <p className="mt-1 font-bold text-slate-900">Buổi tập với PT: {ptRemaining} · Lớp nhóm: {groupRemaining}</p>
              {!canBook && memberCode ? <p className="mt-2 text-xs font-bold text-rose-600">Hội viên không còn quyền lợi phù hợp.</p> : null}
            </div>

            <div className="flex flex-wrap gap-3 md:col-span-2">
              <button className={`rounded-full px-6 py-2.5 text-sm font-black transition-all ${bookingType === 'PT_SESSION' ? 'bg-blue-600 text-white shadow-sm' : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`} onClick={() => setBookingType('PT_SESSION')}>Buổi tập với PT</button>
              <button className={`rounded-full px-6 py-2.5 text-sm font-black transition-all ${bookingType === 'GROUP_CLASS' ? 'bg-blue-600 text-white shadow-sm' : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`} onClick={() => setBookingType('GROUP_CLASS')}>Lớp nhóm</button>
            </div>

            <select className="h-12 w-full rounded-full border border-slate-200 bg-white px-4 font-semibold outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 md:col-span-2" value={slotId} onChange={(e) => setSlotId(Number(e.target.value))}>
              <option value="">Chọn khung giờ</option>
              {filteredSlots.map((s) => <option key={s.id} value={s.id}>{s.title} · {new Date(s.scheduled_start).toLocaleString('vi-VN')}</option>)}
            </select>

            <textarea className="w-full rounded-2xl border border-slate-200 p-4 font-semibold outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 md:col-span-2" rows={3} placeholder="Ghi chú" value={note} onChange={(e) => setNote(e.target.value)} />

            <button disabled={!memberCode || !slotId || !canBook || saving} onClick={onCreateBooking} className="mt-2 rounded-full bg-blue-600 px-6 py-3 font-black text-white shadow-sm transition-all hover:bg-blue-700 disabled:opacity-50 disabled:grayscale md:col-span-2">Đặt lịch</button>
          </div>
        </div>

        <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center gap-2"><Clock3 className="h-5 w-5 text-slate-400" /><h2 className="text-xl font-black text-slate-900">Khung giờ còn trống</h2></div>
          <div className="space-y-3">
            {filteredSlots.map((s) => (
              <div key={s.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4 shadow-sm">
                <div className="flex items-center justify-between gap-2"><p className="font-black text-slate-900">{s.title}</p><StatusBadge tone="green">{s.remaining_capacity} chỗ</StatusBadge></div>
                <p className="mt-1 text-sm font-semibold text-slate-600">{s.trainer_name || 'Chưa phân công huấn luyện viên'}</p>
                <p className="mt-1 text-xs font-bold text-slate-500">{new Date(s.scheduled_start).toLocaleString('vi-VN')} - {new Date(s.scheduled_end).toLocaleTimeString('vi-VN')}</p>
              </div>
            ))}
            {!filteredSlots.length ? <EmptyState title="Chưa có khung giờ" description="Hiện không có khung giờ phù hợp cho loại lịch đã chọn." /> : null}
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-2"><CalendarCheck className="h-5 w-5 text-slate-400" /><h2 className="text-xl font-black text-slate-900">Lịch sắp tới</h2></div>
        {!bookings.length ? <EmptyState title="Chưa có lịch" description="Danh sách lịch sắp tới sẽ hiển thị ở đây." /> : (
          <div className="overflow-x-auto rounded-2xl border border-slate-100">
            <table className="min-w-full text-sm"><thead className="bg-slate-50 text-xs font-black uppercase tracking-wider text-slate-500"><tr className="text-left"><th className="px-4 py-4">Mã lịch</th><th className="px-4 py-4">Hội viên</th><th className="px-4 py-4">Loại lịch</th><th className="px-4 py-4">Thời gian</th><th className="px-4 py-4">Trạng thái</th><th className="px-4 py-4"></th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="whitespace-nowrap px-4 py-4 font-black text-slate-900">{b.booking_code}</td>
                    <td className="whitespace-nowrap px-4 py-4 font-bold">{b.member_name}</td>
                    <td className="whitespace-nowrap px-4 py-4">{b.type_label}</td>
                    <td className="whitespace-nowrap px-4 py-4 text-slate-500">{new Date(b.scheduled_start).toLocaleString('vi-VN')}</td>
                    <td className="whitespace-nowrap px-4 py-4"><span className={`rounded-full px-3 py-1 text-xs font-bold ${b.status === 'BOOKED' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-700'}`}>{b.status_label}</span></td>
                    <td className="whitespace-nowrap px-4 py-4">{b.status === 'BOOKED' ? <button className="rounded-full border border-rose-200 px-4 py-1 text-xs font-bold text-rose-600 transition-all hover:bg-rose-50" onClick={() => onCancelBooking(b)}>Hủy lịch</button> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
