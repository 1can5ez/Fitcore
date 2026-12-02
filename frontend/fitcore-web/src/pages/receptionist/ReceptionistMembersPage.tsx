import { FormEvent, ReactNode, useEffect, useMemo, useState } from 'react';
import { CalendarDays, CreditCard, FileText, Loader2, PauseCircle, Search, ShieldAlert, UserPlus, Users, Wallet } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { DashboardShell, PageHeader } from '../../shared/components/layout';
import { ReceptionistTopNav } from '../../components/receptionist/ReceptionistTopNav';
import { authService } from '../../services/authService';
import { archiveReceptionistMember, createFreezeRequest, createReceptionistMember, getReceptionistMemberDetail, listReceptionistMembers, payMemberDebt, updateReceptionistMember, createEarlyUnfreezeRequest } from '../../api/adapters/receptionistMemberApi';
import type { CreateFreezeRequestPayload, PayMemberDebtPayload, ReceptionistMemberDetail, ReceptionistMemberPayload, ReceptionistMemberRow } from '../../api/types/receptionistMember';

const PAGE_SIZE = 10;
const emptyForm: ReceptionistMemberPayload = { full_name: '', phone: '', email: '', gender: '', date_of_birth: '', address: '', note: '', training_goal: '', health_note: '', emergency_contact_name: '', emergency_contact_phone: '', source: '' };

const money = (value?: number) => `${Number(value || 0).toLocaleString('vi-VN')}đ`;
const date = (value?: string | null) => value ? new Date(value).toLocaleDateString('vi-VN') : '—';
const time = (value?: string | null) => value ? new Date(value).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '—';
const initials = (name: string) => name.split(' ').filter(Boolean).slice(-2).map((x) => x[0]).join('').toUpperCase() || 'HV';
const field = 'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100';
const label = 'text-xs font-semibold uppercase tracking-wide text-slate-500';

function badge(status: string, text: string) {
  const palette = status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : status === 'ARCHIVED' ? 'bg-slate-100 text-slate-600 ring-slate-200' : status === 'FROZEN' ? 'bg-blue-50 text-blue-700 ring-blue-200' : 'bg-amber-50 text-amber-700 ring-amber-200';
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${palette}`}>{text}</span>;
}

function messageFromError(error: unknown, fallback: string) {
  return error instanceof Error && error.message && error.message !== 'Request failed' ? error.message : fallback;
}

function MemberForm({ title, value, loading, error, onClose, onSubmit }: { title: string; value: ReceptionistMemberPayload; loading: boolean; error: string; onClose: () => void; onSubmit: (payload: ReceptionistMemberPayload) => void }) {
  const [form, setForm] = useState(value);
  useEffect(() => setForm(value), [value]);
  const update = (key: keyof ReceptionistMemberPayload, next: string) => setForm((prev) => ({ ...prev, [key]: next }));
  const submit = (event: FormEvent) => { event.preventDefault(); onSubmit(form); };
  return <div className='fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4'>
    <form onSubmit={submit} className='max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl'>
      <div className='mb-5 flex items-start justify-between gap-4'>
        <div><h2 className='text-xl font-bold text-slate-900'>{title}</h2><p className='text-sm text-slate-500'>Thông tin này dùng chung cho lễ tân và quản lý.</p></div>
        <button type='button' onClick={onClose} className='rounded-xl border px-3 py-2 text-sm font-semibold text-slate-600'>Đóng</button>
      </div>
      {error && <div className='mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700'>{error}</div>}
      <div className='grid gap-4 md:grid-cols-2'>
        <label className='grid gap-1'><span className={label}>Họ tên *</span><input className={field} value={form.full_name} onChange={(e) => update('full_name', e.target.value)} required /></label>
        <label className='grid gap-1'><span className={label}>SĐT *</span><input className={field} value={form.phone} onChange={(e) => update('phone', e.target.value)} required /></label>
        <label className='grid gap-1'><span className={label}>Email</span><input className={field} type='email' value={form.email || ''} onChange={(e) => update('email', e.target.value)} /></label>
        <label className='grid gap-1'><span className={label}>Giới tính</span><select className={field} value={form.gender || ''} onChange={(e) => update('gender', e.target.value)}><option value=''>Chưa cập nhật</option><option value='MALE'>Nam</option><option value='FEMALE'>Nữ</option><option value='OTHER'>Khác</option></select></label>
        <label className='grid gap-1'><span className={label}>Ngày sinh</span><input className={field} type='date' value={form.date_of_birth || form.birthday || ''} onChange={(e) => update('date_of_birth', e.target.value)} /></label>
        <label className='grid gap-1'><span className={label}>Nguồn khách</span><select className={field} value={form.source || ''} onChange={(e) => update('source', e.target.value)}><option value=''>Chưa cập nhật</option><option value='WALK_IN'>Khách vãng lai</option><option value='REFERRAL'>Giới thiệu</option><option value='FACEBOOK'>Facebook</option><option value='ZALO'>Zalo</option><option value='OTHER'>Khác</option></select></label>
        <label className='grid gap-1 md:col-span-2'><span className={label}>Địa chỉ</span><input className={field} value={form.address || ''} onChange={(e) => update('address', e.target.value)} /></label>
        <label className='grid gap-1'><span className={label}>Mục tiêu tập luyện</span><textarea className={field} rows={3} value={form.training_goal || ''} onChange={(e) => update('training_goal', e.target.value)} /></label>
        <label className='grid gap-1'><span className={label}>Ghi chú sức khỏe</span><textarea className={field} rows={3} value={form.health_note || ''} onChange={(e) => update('health_note', e.target.value)} /></label>
        <label className='grid gap-1'><span className={label}>Người liên hệ khẩn cấp</span><input className={field} value={form.emergency_contact_name || ''} onChange={(e) => update('emergency_contact_name', e.target.value)} /></label>
        <label className='grid gap-1'><span className={label}>SĐT khẩn cấp</span><input className={field} value={form.emergency_contact_phone || ''} onChange={(e) => update('emergency_contact_phone', e.target.value)} /></label>
        <label className='grid gap-1 md:col-span-2'><span className={label}>Ghi chú</span><textarea className={field} rows={3} value={form.note || ''} onChange={(e) => update('note', e.target.value)} /></label>
      </div>
      <div className='mt-6 flex justify-end gap-3'><button type='button' onClick={onClose} className='rounded-xl border px-4 py-2 text-sm font-semibold'>Hủy</button><button disabled={loading || !form.full_name?.trim() || !form.phone?.trim()} className='rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-60'>{loading ? 'Đang lưu...' : 'Lưu hồ sơ'}</button></div>
    </form>
  </div>;
}

function ArchiveModal({ member, loading, error, onClose, onSubmit }: { member: ReceptionistMemberRow; loading: boolean; error: string; onClose: () => void; onSubmit: (reason: string) => void }) {
  const [reason, setReason] = useState('');
  const risky = Number(member.debt_amount || 0) > 0 || member.package_status_label === 'Đang hoạt động';
  return <div className='fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4'>
    <div className='w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl'>
      <h2 className='text-xl font-bold text-slate-900'>Lưu trữ hội viên?</h2>
      <p className='mt-2 text-sm text-slate-600'>Hồ sơ sẽ không bị xóa vĩnh viễn. Lịch sử hóa đơn, gói tập, check-in và chăm sóc vẫn được giữ lại.</p>
      {risky && <div className='mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800'>Hội viên có thể đang có gói hoạt động hoặc công nợ. Backend sẽ kiểm tra và từ chối nếu nghiệp vụ chưa được xử lý.</div>}
      {error && <div className='mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700'>{error}</div>}
      <label className='mt-4 grid gap-1'><span className={label}>Lý do *</span><textarea className={field} rows={4} value={reason} onChange={(e) => setReason(e.target.value)} placeholder='Khách không tiếp tục đăng ký / hồ sơ tạo nhầm...' /></label>
      <div className='mt-6 flex justify-end gap-3'><button onClick={onClose} className='rounded-xl border px-4 py-2 text-sm font-semibold'>Hủy</button><button disabled={loading || !reason.trim()} onClick={() => onSubmit(reason)} className='rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-60'>{loading ? 'Đang xử lý...' : 'Lưu trữ hội viên'}</button></div>
    </div>
  </div>;
}

function FreezeRequestModal({ detail, loading, error, onClose, onSubmit }: { detail: ReceptionistMemberDetail; loading: boolean; error: string; onClose: () => void; onSubmit: (payload: CreateFreezeRequestPayload) => void }) {
  const packages = detail.freeze?.freezable_packages || [];
  const [form, setForm] = useState<CreateFreezeRequestPayload>({ member_package_id: packages.length === 1 ? packages[0].id : undefined, start_date: '', end_date: '', reason: '', note: '' });
  const [clientError, setClientError] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!form.member_package_id) return setClientError('Vui lòng chọn gói cần bảo lưu.');
    if (!form.start_date || !form.end_date) return setClientError('Vui lòng nhập thời gian bảo lưu.');
    if (form.start_date > form.end_date) return setClientError('Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.');
    if (!form.reason.trim()) return setClientError('Vui lòng nhập lý do bảo lưu.');
    setClientError('');
    onSubmit(form);
  };
  return <div className='fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4'>
    <form onSubmit={submit} className='w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl'>
      <div className='mb-5 flex items-start justify-between gap-4'><div><h2 className='text-xl font-bold text-slate-900'>Yêu cầu bảo lưu</h2><p className='text-sm text-slate-500'>Tạo yêu cầu bảo lưu thật để quản lý duyệt, không tự chỉnh quyền lợi còn lại.</p></div><button type='button' onClick={onClose} className='rounded-xl border px-3 py-2 text-sm font-semibold text-slate-600'>Đóng</button></div>
      {(error || clientError) && <div className='mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700'>{error || clientError}</div>}
      <div className='grid gap-4 md:grid-cols-2'>
        <label className='grid gap-1 md:col-span-2'><span className={label}>Gói cần bảo lưu *</span>{packages.length === 1 ? <input className={field} value={packages[0].package_name} readOnly /> : <select className={field} value={form.member_package_id || ''} onChange={(e) => setForm((prev) => ({ ...prev, member_package_id: Number(e.target.value) || undefined }))}><option value=''>Chọn gói hội viên</option>{packages.map((pkg) => <option key={pkg.id} value={pkg.id}>{pkg.package_name} · {date(pkg.end_date)}</option>)}</select>}</label>
        <label className='grid gap-1'><span className={label}>Từ ngày *</span><input className={field} type='date' value={form.start_date} onChange={(e) => setForm((prev) => ({ ...prev, start_date: e.target.value }))} /></label>
        <label className='grid gap-1'><span className={label}>Đến ngày *</span><input className={field} type='date' value={form.end_date} onChange={(e) => setForm((prev) => ({ ...prev, end_date: e.target.value }))} /></label>
        <label className='grid gap-1 md:col-span-2'><span className={label}>Lý do *</span><input className={field} value={form.reason} onChange={(e) => setForm((prev) => ({ ...prev, reason: e.target.value }))} placeholder='Khách đi công tác / điều trị / việc cá nhân...' /></label>
        <label className='grid gap-1 md:col-span-2'><span className={label}>Ghi chú</span><textarea className={field} rows={3} value={form.note || ''} onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))} /></label>
      </div>
      <div className='mt-6 flex justify-end gap-3'><button type='button' onClick={onClose} className='rounded-xl border px-4 py-2 text-sm font-semibold'>Hủy</button><button disabled={loading} className='rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-60'>{loading ? 'Đang gửi...' : 'Gửi yêu cầu'}</button></div>
    </form>
  </div>;
}

function EarlyUnfreezeModal({ detail, loading, error, onClose, onSubmit }: { detail: ReceptionistMemberDetail; loading: boolean; error: string; onClose: () => void; onSubmit: (payload: { freeze_id: number; requested_end_date: string; note: string }) => void }) {
  const activeFreeze = detail.freeze?.active_freeze;
  const [form, setForm] = useState({ requested_end_date: new Date().toISOString().split('T')[0], note: '' });
  const [clientError, setClientError] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!form.requested_end_date) return setClientError('Vui lòng chọn ngày mở bảo lưu.');
    setClientError('');
    onSubmit({ freeze_id: activeFreeze!.id, requested_end_date: form.requested_end_date, note: form.note });
  };
  return <div className='fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4'>
    <form onSubmit={submit} className='w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl'>
      <div className='mb-5 flex items-start justify-between gap-4'><div><h2 className='text-xl font-bold text-slate-900'>Mở bảo lưu sớm</h2><p className='text-sm text-slate-500'>Yêu cầu kết thúc đợt bảo lưu trước hạn, ngày hết hạn sẽ được tính lại.</p></div><button type='button' onClick={onClose} className='rounded-xl border px-3 py-2 text-sm font-semibold text-slate-600'>Đóng</button></div>
      {(error || clientError) && <div className='mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700'>{error || clientError}</div>}
      <div className='grid gap-4'>
        <label className='grid gap-1'><span className={label}>Mở bảo lưu từ ngày *</span><input className={field} type='date' value={form.requested_end_date} onChange={(e) => setForm((prev) => ({ ...prev, requested_end_date: e.target.value }))} /></label>
        <label className='grid gap-1'><span className={label}>Ghi chú (Lý do)</span><textarea className={field} rows={3} value={form.note} onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))} placeholder='Khách hàng đi công tác về sớm...' /></label>
      </div>
      <div className='mt-6 flex justify-end gap-3'><button type='button' onClick={onClose} className='rounded-xl border px-4 py-2 text-sm font-semibold'>Hủy</button><button disabled={loading} className='rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-60'>{loading ? 'Đang gửi...' : 'Gửi yêu cầu'}</button></div>
    </form>
  </div>;
}

function PayDebtModal({ detail, loading, error, onClose, onSubmit }: { detail: ReceptionistMemberDetail; loading: boolean; error: string; onClose: () => void; onSubmit: (payload: PayMemberDebtPayload) => void }) {
  const invoices = detail.debt?.unpaid_invoices || detail.outstanding_invoices || [];
  const totalDebt = Number(detail.debt?.amount ?? detail.calculated_debt ?? 0);
  const [form, setForm] = useState<{ invoice_id: string; amount: string; payment_method: PayMemberDebtPayload['payment_method']; note: string }>({ invoice_id: invoices.length === 1 ? String(invoices[0].invoice_id) : '', amount: String(totalDebt || ''), payment_method: 'CASH', note: '' });
  const [clientError, setClientError] = useState('');
  const selectedInvoice = invoices.find((x) => String(x.invoice_id) === form.invoice_id);
  const maxAmount = selectedInvoice ? Number(selectedInvoice.debt_amount ?? selectedInvoice.remaining_amount ?? 0) : totalDebt;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const amount = Number(form.amount);
    if (!amount || amount <= 0) return setClientError('Số tiền thanh toán phải lớn hơn 0.');
    if (amount > maxAmount) return setClientError('Số tiền thanh toán không được vượt quá công nợ.');
    setClientError('');
    onSubmit({ invoice_id: form.invoice_id ? Number(form.invoice_id) : undefined, amount, payment_method: form.payment_method, note: form.note });
  };
  return <div className='fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4'>
    <form onSubmit={submit} className='w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl'>
      <div className='mb-5 flex items-start justify-between gap-4'><div><h2 className='text-xl font-bold text-slate-900'>Thanh toán công nợ</h2><p className='text-sm text-slate-500'>Ghi nhận Payment thật vào hóa đơn, công nợ được tính lại từ invoice/payment.</p></div><button type='button' onClick={onClose} className='rounded-xl border px-3 py-2 text-sm font-semibold text-slate-600'>Đóng</button></div>
      {(error || clientError) && <div className='mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700'>{error || clientError}</div>}
      <div className='grid gap-4 md:grid-cols-2'>
        <label className='grid gap-1 md:col-span-2'><span className={label}>Hóa đơn còn nợ</span><select className={field} value={form.invoice_id} onChange={(e) => setForm((prev) => ({ ...prev, invoice_id: e.target.value, amount: e.target.value ? String(invoices.find((x) => String(x.invoice_id) === e.target.value)?.debt_amount ?? invoices.find((x) => String(x.invoice_id) === e.target.value)?.remaining_amount ?? '') : String(totalDebt || '') }))}><option value=''>Thanh toán tổng công nợ ({money(totalDebt)})</option>{invoices.map((invoice) => <option key={invoice.invoice_id} value={invoice.invoice_id}>{invoice.invoice_code} · còn {money(invoice.debt_amount ?? invoice.remaining_amount)}</option>)}</select></label>
        <label className='grid gap-1'><span className={label}>Số tiền *</span><input className={field} type='number' min='1' max={maxAmount || undefined} value={form.amount} onChange={(e) => setForm((prev) => ({ ...prev, amount: e.target.value }))} /></label>
        <label className='grid gap-1'><span className={label}>Phương thức *</span><select className={field} value={form.payment_method} onChange={(e) => setForm((prev) => ({ ...prev, payment_method: e.target.value as PayMemberDebtPayload['payment_method'] }))}><option value='CASH'>Tiền mặt</option><option value='TRANSFER'>Chuyển khoản</option><option value='CARD'>Thẻ</option></select></label>
        <label className='grid gap-1 md:col-span-2'><span className={label}>Ghi chú</span><textarea className={field} rows={3} value={form.note} onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))} /></label>
      </div>
      <div className='mt-6 flex justify-end gap-3'><button type='button' onClick={onClose} className='rounded-xl border px-4 py-2 text-sm font-semibold'>Hủy</button><button disabled={loading} className='rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-60'>{loading ? 'Đang ghi nhận...' : 'Ghi nhận thanh toán'}</button></div>
    </form>
  </div>;
}

export function ReceptionistMembersPage() {
  const user = authService.getCurrentUser()!;
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ q: '', status: '', package_status: '', debt_status: '', pt_id: '' });
  const [draft, setDraft] = useState(filters);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<ReceptionistMemberRow[]>([]);
  const [count, setCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [selected, setSelected] = useState('');
  const [detail, setDetail] = useState<ReceptionistMemberDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [freezeOpen, setFreezeOpen] = useState(false);
  const [unfreezeOpen, setUnfreezeOpen] = useState(false);
  const [payDebtOpen, setPayDebtOpen] = useState(false);
  const [modalError, setModalError] = useState('');
  const [saving, setSaving] = useState(false);

  const selectedRow = useMemo(() => rows.find((item) => item.member_code === selected), [rows, selected]);
  const entitlements = detail?.entitlements_summary || detail?.entitlements || [];

  const loadRows = async (nextPage = page) => {
    setLoading(true); setError('');
    try {
      const res = await listReceptionistMembers({ ...filters, page: nextPage, page_size: PAGE_SIZE });
      setRows(res.results); setCount(res.count); setTotalPages(res.total_pages); setPage(res.page);
      setSelected((prev) => (prev && res.results.some((x) => x.member_code === prev) ? prev : res.results[0]?.member_code || ''));
    } catch (err) { setError(messageFromError(err, 'Không thể tải danh sách hội viên.')); setRows([]); setSelected(''); }
    finally { setLoading(false); }
  };

  const loadDetail = async (code: string) => {
    setDetailLoading(true);
    try { setDetail(await getReceptionistMemberDetail(code)); } catch (err) { setError(messageFromError(err, 'Không thể tải Member 360.')); setDetail(null); }
    finally { setDetailLoading(false); }
  };

  useEffect(() => { void loadRows(page); }, [filters, page]);
  useEffect(() => { if (selected) void loadDetail(selected); else setDetail(null); }, [selected]);

  const applyFilters = () => { setPage(1); setFilters(draft); };
  const resetFilters = () => { const reset = { q: '', status: '', package_status: '', debt_status: '', pt_id: '' }; setDraft(reset); setFilters(reset); setPage(1); };

  const createMember = async (payload: ReceptionistMemberPayload) => {
    setSaving(true); setModalError('');
    try { const created = await createReceptionistMember(payload); setCreateOpen(false); setToast('Đã tạo hội viên mới.'); setFilters({ q: '', status: '', package_status: '', debt_status: '', pt_id: '' }); setDraft({ q: '', status: '', package_status: '', debt_status: '', pt_id: '' }); setPage(1); await loadRows(1); setSelected(created.member_code); }
    catch (err) { setModalError(messageFromError(err, 'Không thể tạo hội viên.')); } finally { setSaving(false); }
  };

  const editMember = async (payload: ReceptionistMemberPayload) => {
    if (!selected) return;
    setSaving(true); setModalError('');
    try { await updateReceptionistMember(selected, payload); setEditOpen(false); setToast('Đã cập nhật hồ sơ hội viên.'); await Promise.all([loadRows(page), loadDetail(selected)]); }
    catch (err) { setModalError(messageFromError(err, 'Không thể cập nhật hội viên.')); } finally { setSaving(false); }
  };

  const archiveMember = async (reason: string) => {
    if (!selected) return;
    setSaving(true); setModalError('');
    try { await archiveReceptionistMember(selected, { reason }); setArchiveOpen(false); setToast('Đã lưu trữ hội viên.'); await loadRows(page); }
    catch (err) { setModalError(messageFromError(err, 'Không thể lưu trữ hội viên.')); } finally { setSaving(false); }
  };

  const submitFreezeRequest = async (payload: CreateFreezeRequestPayload) => {
    if (!selected) return;
    setSaving(true); setModalError('');
    try { await createFreezeRequest(selected, payload); setFreezeOpen(false); setToast('Đã gửi yêu cầu bảo lưu.'); await Promise.all([loadRows(page), loadDetail(selected)]); }
    catch (err) { setModalError(messageFromError(err, 'Không thể gửi yêu cầu bảo lưu.')); } finally { setSaving(false); }
  };

  const submitEarlyUnfreeze = async (payload: { freeze_id: number; requested_end_date: string; note: string }) => {
    if (!selected) return;
    setSaving(true); setModalError('');
    try { await createEarlyUnfreezeRequest(selected, payload.freeze_id, { requested_end_date: payload.requested_end_date, note: payload.note }); setUnfreezeOpen(false); setToast('Đã gửi yêu cầu mở bảo lưu sớm.'); await Promise.all([loadRows(page), loadDetail(selected)]); }
    catch (err) { setModalError(messageFromError(err, 'Không thể gửi yêu cầu mở bảo lưu sớm.')); } finally { setSaving(false); }
  };

  const submitDebtPayment = async (payload: PayMemberDebtPayload) => {
    if (!selected) return;
    setSaving(true); setModalError('');
    try { await payMemberDebt(selected, payload); setPayDebtOpen(false); setToast('Đã ghi nhận thanh toán công nợ.'); await Promise.all([loadRows(page), loadDetail(selected)]); }
    catch (err) { setModalError(messageFromError(err, 'Không thể ghi nhận thanh toán công nợ.')); } finally { setSaving(false); }
  };

  const expiring = rows.filter((m) => (m.remaining_days ?? 9999) <= 7 && (m.remaining_days ?? 0) >= 0).slice(0, 3);
  const debt = rows.filter((m) => Number(m.debt_amount || 0) > 0).slice(0, 3);
  const rejected = rows.filter((m) => m.attention_tag === 'Check-in bị từ chối').slice(0, 3);

  return <DashboardShell topNav={<ReceptionistTopNav active='members' user={user} />}>
    <PageHeader title='Hội viên' icon={<Users className='h-7 w-7' />} description='Tra cứu hồ sơ hội viên, cập nhật hồ sơ, hỗ trợ bán gói, check-in và xử lý nghiệp vụ tại quầy.' actions={<div className='flex flex-wrap gap-3'><button onClick={() => { setModalError(''); setCreateOpen(true); }} className='inline-flex items-center gap-2 rounded-full bg-blue-600 px-5 py-2 text-sm font-bold text-white shadow-lg transition-all hover:bg-blue-700'><UserPlus className='h-4 w-4' />Thêm hội viên</button><button onClick={() => navigate('/receptionist/sell-package')} className='rounded-full border border-slate-200 bg-white px-5 py-2 text-sm font-bold text-slate-700 transition-all hover:bg-slate-50'>Bán/gia hạn gói</button><button disabled title='Chưa hỗ trợ xuất danh sách' className='rounded-full border border-slate-200 bg-white px-5 py-2 text-sm font-bold text-slate-400'>Xuất danh sách</button></div>} />
    {toast && <div className='mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700'>{toast}</div>}

    <section className='rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm'>
      <h2 className='text-xl font-black text-slate-900'>Tìm kiếm & lọc</h2>
      <div className='mt-4 grid gap-3 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto_auto]'>
        <div className='relative'><Search className='absolute left-3 top-2.5 h-4 w-4 text-slate-400' /><input className={`${field} w-full pl-9`} placeholder='Tìm theo tên, SĐT, mã hội viên, email...' value={draft.q} onChange={(e) => setDraft({ ...draft, q: e.target.value })} /></div>
        <select className={field} value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}><option value=''>Trạng thái: Tất cả</option><option value='ACTIVE'>Đang hoạt động</option><option value='FROZEN'>Đang bảo lưu</option><option value='EXPIRED'>Đã hết hạn</option><option value='ARCHIVED'>Đã lưu trữ</option></select>
        <select className={field} value={draft.package_status} onChange={(e) => setDraft({ ...draft, package_status: e.target.value })}><option value=''>Gói tập: Tất cả</option><option value='ACTIVE'>Có gói hoạt động</option><option value='NONE'>Chưa có gói</option></select>
        <select className={field} value={draft.pt_id} onChange={(e) => setDraft({ ...draft, pt_id: e.target.value })} disabled title='Chưa có API lọc PT phụ trách'><option value=''>PT phụ trách: Tất cả</option></select>
        <select className={field} value={draft.debt_status} onChange={(e) => setDraft({ ...draft, debt_status: e.target.value })}><option value=''>Tất cả</option><option value='DEBT'>Có công nợ</option><option value='PAID'>Không có nợ</option></select>
        <button onClick={applyFilters} className='rounded-full bg-blue-600 px-5 py-2 text-sm font-bold text-white transition-all hover:bg-blue-700'>Lọc dữ liệu</button>
        <button onClick={resetFilters} className='rounded-full border bg-white px-5 py-2 text-sm font-bold text-slate-600 transition-all hover:bg-slate-50'>Đặt lại</button>
      </div>
    </section>

    <main className='mt-6 grid gap-6 lg:grid-cols-[390px_1fr]'>
      <section className='rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm'>
        <div className='flex items-center justify-between'><h2 className='text-xl font-black text-slate-900'>Danh sách hội viên</h2><span className='rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600'>{count} hội viên</span></div>
        {error && <div className='mt-3 rounded-2xl bg-rose-50 p-3 text-sm text-rose-700'>{error}</div>}
        <div className='mt-5 space-y-3'>{loading ? <div className='flex items-center gap-2 text-sm text-slate-500'><Loader2 className='h-4 w-4 animate-spin' />Đang tải...</div> : rows.map((m) => <button key={m.member_code} onClick={() => setSelected(m.member_code)} className={`w-full rounded-2xl border p-4 text-left transition-all ${selected === m.member_code ? 'border-blue-500 bg-blue-50/40 shadow-md ring-1 ring-blue-500' : 'border-slate-100 bg-white hover:border-blue-200 hover:shadow-sm'}`}>
          <div className='flex gap-3'><div className='flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white'>{initials(m.full_name)}</div><div className='min-w-0 flex-1'><div className='flex items-start justify-between gap-2'><div className='font-bold text-slate-900'>{m.full_name}</div>{badge(m.status, m.status_label)}</div><div className='mt-1 text-xs text-slate-500'>{m.member_code} · {m.phone}</div><div className='mt-2 text-sm font-semibold text-slate-700'>{m.current_package_name}</div><div className='mt-2 flex flex-wrap justify-between gap-2 text-xs text-slate-500'><span>{m.latest_checkin_label || 'Chưa có check-in'}</span>{Number(m.debt_amount || 0) > 0 ? <span className='font-bold text-rose-600'>Nợ {money(m.debt_amount)}</span> : <span>{m.remaining_days != null ? `Còn ${m.remaining_days} ngày` : ''}</span>}</div></div></div>
        </button>)}</div>
        <div className='mt-5 flex items-center justify-between border-t pt-5 text-sm'><button disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className='rounded-full border px-4 py-2 font-semibold transition-all hover:bg-slate-50 disabled:opacity-40'>Trước</button><span className='font-semibold text-slate-600'>Trang {page}/{totalPages}</span><button disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className='rounded-full border px-4 py-2 font-semibold transition-all hover:bg-slate-50 disabled:opacity-40'>Sau</button></div>
      </section>

      <section className='rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm'>
        {!detail && !detailLoading ? <div className='py-16 text-center text-slate-500'>Chọn một hội viên để xem Member 360.</div> : detailLoading ? <div className='flex items-center gap-2 text-slate-500'><Loader2 className='h-4 w-4 animate-spin' />Đang tải hồ sơ...</div> : detail && <>
          <div className='flex flex-wrap items-start justify-between gap-4'><div><div className='flex items-center gap-3'><h2 className='text-2xl font-black text-slate-900'>{detail.basic_info.full_name}</h2>{badge(detail.basic_info.status, detail.basic_info.status_label)}</div><p className='mt-1 text-sm text-slate-500'>Hội viên từ {date(detail.basic_info.created_at)} · Cập nhật {time(detail.basic_info.updated_at)}</p></div></div>
          <div className='mt-6 grid gap-3 md:grid-cols-4 xl:grid-cols-8'><button onClick={() => navigate('/receptionist/sell-package')} disabled={!detail.quick_action_flags?.can_sell_package} className='rounded-2xl border border-blue-100 bg-blue-50 p-3 text-sm font-bold text-blue-700 transition-all hover:bg-blue-100 disabled:opacity-50 disabled:grayscale'><CreditCard className='mx-auto mb-1 h-5 w-5' />Bán/gia hạn gói</button><button onClick={() => navigate('/receptionist/invoices')} className='rounded-2xl border border-blue-100 bg-blue-50 p-3 text-sm font-bold text-blue-700 transition-all hover:bg-blue-100'><FileText className='mx-auto mb-1 h-5 w-5' />Xem hóa đơn</button><button onClick={() => navigate('/receptionist/bookings')} disabled={!detail.quick_action_flags?.can_book_pt} className='rounded-2xl border border-blue-100 bg-blue-50 p-3 text-sm font-bold text-blue-700 transition-all hover:bg-blue-100 disabled:opacity-50 disabled:grayscale'><CalendarDays className='mx-auto mb-1 h-5 w-5' />Đặt lịch</button><button onClick={() => navigate('/receptionist/desk')} disabled={!detail.quick_action_flags?.can_checkin} className='rounded-2xl border border-blue-100 bg-blue-50 p-3 text-sm font-bold text-blue-700 transition-all hover:bg-blue-100 disabled:opacity-50 disabled:grayscale'>Check-in</button><button onClick={() => { setModalError(''); setFreezeOpen(true); }} disabled={!detail.freeze?.can_request_freeze} title={detail.freeze?.freeze_block_reason || ''} className='rounded-2xl border border-blue-100 bg-blue-50 p-3 text-sm font-bold text-blue-700 transition-all hover:bg-blue-100 disabled:opacity-50 disabled:grayscale'><PauseCircle className='mx-auto mb-1 h-5 w-5' />Yêu cầu bảo lưu</button><button onClick={() => { setModalError(''); setPayDebtOpen(true); }} disabled={!detail.debt?.can_pay_debt} title={detail.debt?.payment_block_reason || ''} className='rounded-2xl border border-emerald-100 bg-emerald-50 p-3 text-sm font-bold text-emerald-700 transition-all hover:bg-emerald-100 disabled:opacity-50 disabled:grayscale'><Wallet className='mx-auto mb-1 h-5 w-5' />Thanh toán nợ</button><button onClick={() => { setModalError(''); setEditOpen(true); }} className='rounded-2xl border border-blue-100 bg-blue-50 p-3 text-sm font-bold text-blue-700 transition-all hover:bg-blue-100'>Sửa hồ sơ</button><button onClick={() => { setModalError(''); setArchiveOpen(true); }} disabled={detail.basic_info.status === 'ARCHIVED'} className='rounded-2xl border border-rose-100 bg-rose-50 p-3 text-sm font-bold text-rose-600 transition-all hover:bg-rose-100 disabled:opacity-50 disabled:grayscale'>Lưu trữ</button></div>
          <div className='mt-6 grid gap-4 xl:grid-cols-2'>
            <Card title='Hồ sơ cơ bản'><Info k='Mã hội viên' v={detail.basic_info.member_code} /><Info k='Số điện thoại' v={detail.basic_info.phone} /><Info k='Email' v={detail.basic_info.email || '—'} /><Info k='Ngày sinh' v={date(detail.basic_info.date_of_birth || detail.basic_info.birthday)} /><Info k='Địa chỉ' v={detail.basic_info.address || '—'} /><Info k='Mục tiêu' v={detail.basic_info.training_goal || '—'} /><Info k='Sức khỏe' v={detail.basic_info.health_note || '—'} /></Card>
            <Card title='Gói hiện tại'>{detail.current_package ? <><Info k='Tên gói' v={detail.current_package.name} /><Info k='Ngày bắt đầu' v={date(detail.current_package.start_date)} /><Info k='Ngày kết thúc' v={`${date(detail.current_package.end_date)}${detail.current_package.remaining_days != null ? ` (${detail.current_package.remaining_days} ngày)` : ''}`} /><Info k='Trạng thái' v={detail.current_package.status_label} /><Info k='PT phụ trách' v={detail.current_package.pt_name || 'Chưa phân công'} /></> : <Empty text='Chưa có gói đang hoạt động.' />}</Card>
            <Card title='Quyền lợi còn lại'>{entitlements.length ? entitlements.map((e) => { const total = Number(e.total ?? e.total_qty ?? 0); const remaining = Number(e.remaining ?? e.remaining_qty ?? 0); const pct = total ? Math.max(0, Math.min(100, (remaining / total) * 100)) : 0; return <div key={`${e.label}-${e.unit}-${e.expiry_date}`} className='mb-3'><div className='flex justify-between text-sm'><span className='font-semibold'>{e.label || e.display_label}</span><span className='text-slate-500'>Còn {remaining}/{total} {e.unit}</span></div><div className='mt-2 h-2 rounded-full bg-slate-100'><div className='h-2 rounded-full bg-blue-600' style={{ width: `${pct}%` }} /></div></div>; }) : <Empty text='Chưa có quyền lợi khả dụng.' />}</Card>
            <Card title='Công nợ & hóa đơn'><Info k='Công nợ hiện tại' v={money(detail.debt?.amount ?? detail.calculated_debt)} /><Info k='Tình trạng thanh toán' v={detail.debt?.status_label || '—'} />{(detail.debt?.unpaid_invoices || detail.outstanding_invoices || []).slice(0, 3).map((invoice) => <Info key={invoice.invoice_id} k={invoice.invoice_code} v={`Còn ${money(invoice.debt_amount ?? invoice.remaining_amount)} · ${invoice.status_label}`} />)}{detail.debt?.can_pay_debt ? <button onClick={() => { setModalError(''); setPayDebtOpen(true); }} className='mt-3 rounded-full bg-emerald-600 px-5 py-2 text-sm font-bold text-white transition-all hover:bg-emerald-700'>Thanh toán công nợ</button> : <Ok text='Đã thanh toán đủ.' />}{Number(detail.debt?.amount ?? detail.calculated_debt ?? 0) > 0 && <Warn text='Cần xử lý công nợ trước khi bán/gia hạn hoặc lưu trữ.' />}</Card>
            <Card title='Bảo lưu'>{detail.freeze?.active_freeze ? <><Info k='Trạng thái' v={detail.freeze.active_freeze.status_label} /><Info k='Thời gian' v={`${date(detail.freeze.active_freeze.start_date)} - ${date(detail.freeze.active_freeze.end_date)}`} /><Info k='Lý do' v={detail.freeze.active_freeze.reason || '—'} /><button onClick={() => { setModalError(''); setUnfreezeOpen(true); }} className='mt-3 rounded-full border border-blue-200 bg-white px-5 py-2 text-sm font-bold text-blue-600 transition-all hover:bg-blue-50'>Mở bảo lưu sớm</button></> : detail.freeze?.pending_freeze_request ? <><Warn text='Có yêu cầu bảo lưu chờ duyệt.' /><Info k='Thời gian' v={`${date(detail.freeze.pending_freeze_request.start_date)} - ${date(detail.freeze.pending_freeze_request.end_date)}`} /><Info k='Lý do' v={detail.freeze.pending_freeze_request.reason || '—'} /></> : detail.freeze?.can_request_freeze ? <><Info k='Gói có thể bảo lưu' v={(detail.freeze.freezable_packages || []).map((pkg) => pkg.package_name).join(', ')} /><button onClick={() => { setModalError(''); setFreezeOpen(true); }} className='mt-3 rounded-full bg-blue-600 px-5 py-2 text-sm font-bold text-white transition-all hover:bg-blue-700'>Yêu cầu bảo lưu</button></> : <Empty text={detail.freeze?.freeze_block_reason || 'Chưa có gói hội viên đang hoạt động để bảo lưu.'} />}</Card>
            <Card title='Check-in gần đây'>{detail.recent_checkins.length ? detail.recent_checkins.map((c, i) => <Info key={i} k={time(c.check_in_time || c.checked_at)} v={c.result_label} />) : <Empty text='Chưa có check-in gần đây.' />}</Card>
            <Card title='Booking gần đây'>{detail.recent_bookings.length ? detail.recent_bookings.map((b) => <Info key={b.booking_code} k={date(b.scheduled_start)} v={`${b.title} · ${b.status_label}`} />) : <Empty text='Chưa có booking gần đây.' />}</Card>
            <Card title='Chăm sóc hội viên'>{detail.care?.open_ticket ? <><Info k='Phiếu đang mở' v={detail.care.open_ticket.ticket_code} /><Info k='Trạng thái' v={detail.care.open_ticket.status_label} /></> : <Empty text='Không có phiếu chăm sóc đang mở.' />}</Card>
            <Card title='Lịch sử thay đổi'>{detail.audit_logs?.length ? detail.audit_logs.slice(0, 5).map((log) => <Info key={log.id} k={time(log.created_at)} v={`${log.action_label} · ${log.actor_name}`} />) : <Empty text='Chưa có lịch sử thay đổi.' />}</Card>
          </div>
        </>}
      </section>
    </main>

    <section className='mt-6 rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm'><h2 className='text-xl font-black text-slate-900'>Hội viên cần chú ý hôm nay</h2><div className='mt-5 grid gap-4 md:grid-cols-3'><Attention title='Sắp hết hạn' rows={expiring} render={(m) => `${m.member_code} · Còn ${m.remaining_days} ngày`} /><Attention title='Có công nợ' rows={debt} render={(m) => `${m.member_code} · ${money(m.debt_amount)}`} /><Attention title='QR lỗi nhiều lần hoặc Check-in bị từ chối' rows={rejected} render={(m) => `${m.member_code} · ${m.attention_tag}`} /></div></section>

    {createOpen && <MemberForm title='Thêm hội viên' value={emptyForm} loading={saving} error={modalError} onClose={() => setCreateOpen(false)} onSubmit={createMember} />}
    {editOpen && detail && <MemberForm title='Sửa hồ sơ' value={detail.basic_info} loading={saving} error={modalError} onClose={() => setEditOpen(false)} onSubmit={editMember} />}
    {archiveOpen && selectedRow && <ArchiveModal member={selectedRow} loading={saving} error={modalError} onClose={() => setArchiveOpen(false)} onSubmit={archiveMember} />}
    {freezeOpen && detail && <FreezeRequestModal detail={detail} loading={saving} error={modalError} onClose={() => setFreezeOpen(false)} onSubmit={submitFreezeRequest} />}
    {unfreezeOpen && detail && <EarlyUnfreezeModal detail={detail} loading={saving} error={modalError} onClose={() => setUnfreezeOpen(false)} onSubmit={submitEarlyUnfreeze} />}
    {payDebtOpen && detail && <PayDebtModal detail={detail} loading={saving} error={modalError} onClose={() => setPayDebtOpen(false)} onSubmit={submitDebtPayment} />}
  </DashboardShell>;
}

function Card({ title, children }: { title: string; children: ReactNode }) { return <div className='rounded-2xl border border-slate-100 bg-slate-50/50 p-5 shadow-sm'><h3 className='mb-4 text-xs font-black uppercase tracking-wider text-slate-800'>{title}</h3>{children}</div>; }
function Info({ k, v }: { k: string; v: ReactNode; key?: string | number }) { return <div className='mb-2 grid grid-cols-[140px_1fr] gap-3 text-sm'><span className='text-slate-500'>{k}</span><span className='font-semibold text-slate-800'>{v}</span></div>; }
function Empty({ text }: { text: string }) { return <p className='text-sm text-slate-500 italic'>{text}</p>; }
function Ok({ text }: { text: string }) { return <div className='mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-700'>{text}</div>; }
function Warn({ text }: { text: string }) { return <div className='mt-3 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-800'><ShieldAlert className='h-4 w-4' />{text}</div>; }
function Attention({ title, rows, render }: { title: string; rows: ReceptionistMemberRow[]; render: (row: ReceptionistMemberRow) => string }) { return <div className='rounded-2xl border border-slate-100 bg-white p-5 shadow-sm'><h3 className='font-black text-slate-900'>{title}</h3><div className='mt-4 space-y-3'>{rows.length ? rows.map((m) => <div key={m.member_code}><div className='font-semibold text-slate-800'>{m.full_name}</div><div className='text-sm text-slate-500'>{render(m)}</div></div>) : <p className='text-sm text-slate-500 italic'>Không có dữ liệu cần chú ý từ danh sách hiện tại.</p>}</div></div>; }
