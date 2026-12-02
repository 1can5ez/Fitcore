import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Archive, BadgeDollarSign, CircleAlert, DollarSign, Eye, FilePenLine, PackageCheck, Plus, Search, SquarePen, Store, TrendingUp, X } from 'lucide-react';
import { HttpError } from '../../api/httpClient';
import { managerPlansApi, type ManagerPlan } from '../../api/adapters/managerPlansApi';
import { DashboardShell, ManagerTopNav, PageHeader } from '../../shared/components/layout';
import { SectionCard, StatCard, StatusBadge } from '../../shared/components/business';
import { authService } from '../../services/authService';

type PlanDetail = {
  id: number;
  name: string;
  code?: string | null;
  plan_kind: string;
  plan_kind_label?: string;
  price: number;
  duration_days: number;
  status: string;
  description: string;
  active_members_count: number;
  revenue_total?: number;
  benefits?: Array<{ id?: number; entitlement_type: string; quantity: number; unit: string }>;
};

type BenefitFormItem = { entitlement_type: string; quantity: string; unit: string };
type PlanForm = { name: string; plan_kind: string; price: string; duration_days: string; status: string; description: string; benefits: BenefitFormItem[] };

const statusLabel: Record<string, string> = { ACTIVE: 'Đang bán', DRAFT: 'Bản nháp', ARCHIVED: 'Đã ngừng bán' };
const benefitLabel: Record<string, string> = { GYM_ACCESS: 'Vào phòng tập', PT_SESSION: 'Buổi PT', GROUP_CLASS: 'Lớp nhóm', BODY_METRICS: 'Đo chỉ số cơ thể' };
const kindOptions = [
  { value: 'MEMBERSHIP', label: 'Gói hội viên', hint: 'Bán thời hạn vào phòng tập.' },
  { value: 'PT_PACKAGE', label: 'Gói PT', hint: 'Bán số buổi tập với huấn luyện viên.' },
  { value: 'GROUP_CLASS_PACKAGE', label: 'Gói lớp nhóm', hint: 'Bán lượt tham gia lớp nhóm.' },
  { value: 'ADDON', label: 'Dịch vụ bổ sung', hint: 'Đo chỉ số, khăn, locker hoặc dịch vụ thêm.' },
];
const unitOptions = ['ngày', 'buổi', 'lượt', 'lần'];
const benefitOptions = [
  { value: 'GYM_ACCESS', label: 'Vào phòng tập' },
  { value: 'PT_SESSION', label: 'Buổi PT' },
  { value: 'GROUP_CLASS', label: 'Lớp nhóm' },
  { value: 'BODY_METRICS', label: 'Đo chỉ số cơ thể' },
];

const emptyForm: PlanForm = { name: '', plan_kind: 'MEMBERSHIP', price: '0', duration_days: '30', status: 'DRAFT', description: '', benefits: [] };
const defaultUnitByType: Record<string, string> = { GYM_ACCESS: 'ngày', PT_SESSION: 'buổi', GROUP_CLASS: 'buổi', BODY_METRICS: 'lần' };
const statusTone = (status: string): 'green' | 'amber' | 'slate' => (status === 'ACTIVE' ? 'green' : status === 'DRAFT' ? 'amber' : 'slate');
const formatVnd = (value: number | undefined) => `${new Intl.NumberFormat('vi-VN').format(Number(value || 0))} đ`;

function PlanKindBadge({ kind, label }: { kind: string; label?: string }) {
  const tone = kind === 'MEMBERSHIP' ? 'blue' : kind === 'PT_PACKAGE' ? 'purple' : kind === 'GROUP_CLASS_PACKAGE' ? 'green' : 'amber';
  return <StatusBadge tone={tone as any}>{label || kind}</StatusBadge>;
}

function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return <label className={`grid gap-1 text-sm font-semibold text-slate-700 ${className}`}>{label}{children}</label>;
}

const fieldClass = 'h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100';

export function PackageManagementPage() {
  const user = authService.getCurrentUser();
  const [plans, setPlans] = useState<ManagerPlan[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<PlanDetail | null>(null);
  const [toast, setToast] = useState('');
  const [q, setQ] = useState('');
  const [kindFilter, setKindFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [openCreate, setOpenCreate] = useState(false);
  const [openEdit, setOpenEdit] = useState(false);
  const [openArchiveConfirm, setOpenArchiveConfirm] = useState(false);
  const [openRestoreConfirm, setOpenRestoreConfirm] = useState(false);
  const [form, setForm] = useState<PlanForm>(emptyForm);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async (focusId?: number) => {
    const res = await managerPlansApi.list();
    setPlans(res.items);
    if (focusId) {
      setSelectedId(focusId);
      return;
    }
    if (res.items[0]) setSelectedId((prev) => prev ?? res.items[0].id);
  };

  useEffect(() => { void load(); }, []);
  useEffect(() => {
    if (!selectedId) return;
    void managerPlansApi.detail(selectedId).then((d) => {
      const listItem = plans.find((p) => p.id === d.id);
      setDetail({ ...d, code: listItem?.code, revenue_total: listItem?.revenue_total });
    });
  }, [selectedId, plans]);

  const filteredPlans = useMemo(() => {
    const kw = q.trim().toLowerCase();
    return plans.filter((p) => {
      if (kindFilter && p.plan_kind !== kindFilter) return false;
      if (statusFilter && p.status !== statusFilter) return false;
      if (!kw) return true;
      return [p.name, p.code, p.plan_kind_label].some((x) => String(x || '').toLowerCase().includes(kw));
    });
  }, [plans, q, kindFilter, statusFilter]);

  useEffect(() => {
    if (filteredPlans.length > 0 && selectedId && !filteredPlans.some((p) => p.id === selectedId)) setSelectedId(filteredPlans[0].id);
  }, [filteredPlans, selectedId]);

  const stats = useMemo(() => ({
    total: plans.length,
    selling: plans.filter((p) => p.status === 'ACTIVE').length,
    activeMembers: plans.reduce((sum, p) => sum + (p.active_members_count || 0), 0),
    draftArchived: plans.filter((p) => p.status === 'DRAFT' || p.status === 'ARCHIVED').length,
    revenue: plans.reduce((sum, p) => sum + Number(p.revenue_total || 0), 0),
  }), [plans]);

  const openCreateModal = () => { setForm(emptyForm); setFormError(''); setOpenCreate(true); };
  const openEditModal = () => {
    if (!detail) return;
    setForm({
      name: detail.name,
      plan_kind: detail.plan_kind,
      price: String(detail.price),
      duration_days: String(detail.duration_days),
      status: detail.status === 'ARCHIVED' ? 'DRAFT' : detail.status,
      description: detail.description || '',
      benefits: (detail.benefits || []).map((b) => ({ entitlement_type: b.entitlement_type, quantity: String(b.quantity), unit: b.unit || 'lần' })),
    });
    setFormError('');
    setOpenEdit(true);
  };

  const validateForm = () => {
    if (!form.name.trim()) return 'Vui lòng nhập tên gói tập.';
    if (Number(form.price) < 0) return 'Giá bán không được âm.';
    if (Number(form.duration_days) <= 0) return 'Thời hạn phải lớn hơn 0 ngày.';
    for (const b of form.benefits) if (Number(b.quantity) <= 0) return 'Số lượng quyền lợi phải lớn hơn 0.';
    if (form.status === 'ACTIVE' && form.benefits.length === 0) return 'Gói đang bán cần có ít nhất một quyền lợi để lễ tân bán đúng dịch vụ.';
    return '';
  };

  const toPayload = () => ({
    name: form.name.trim(),
    plan_kind: form.plan_kind,
    price: Number(form.price || 0),
    duration_days: Number(form.duration_days || 0),
    status: form.status,
    description: form.description.trim(),
    benefits: form.benefits.map((b) => ({ entitlement_type: b.entitlement_type, quantity: Number(b.quantity), unit: b.unit })),
  });

  const submitCreate = async () => {
    const err = validateForm();
    if (err) return setFormError(err);
    setSubmitting(true);
    setFormError('');
    try {
      const res = await managerPlansApi.create(toPayload());
      setOpenCreate(false);
      setToast('Tạo gói tập thành công. Gói đã sẵn sàng theo trạng thái đã chọn.');
      await load(res.id);
    } catch (e) {
      setFormError(e instanceof HttpError ? e.message : 'Không thể tạo gói. Vui lòng thử lại.');
    } finally { setSubmitting(false); }
  };

  const submitEdit = async () => {
    if (!detail) return;
    const err = validateForm();
    if (err) return setFormError(err);
    setSubmitting(true);
    setFormError('');
    try {
      await managerPlansApi.update(detail.id, toPayload());
      setOpenEdit(false);
      setToast('Cập nhật gói tập thành công. Các lần bán mới sẽ dùng cấu hình mới.');
      await load(detail.id);
    } catch (e) {
      setFormError(e instanceof HttpError ? e.message : 'Không thể cập nhật gói. Vui lòng thử lại.');
    } finally { setSubmitting(false); }
  };

  const submitArchive = async () => {
    if (!detail) return;
    setSubmitting(true);
    try {
      await managerPlansApi.archive(detail.id);
      setOpenArchiveConfirm(false);
      setToast('Đã ngừng bán gói tập. Hội viên đã mua vẫn dùng đến hết hạn.');
      await load(detail.id);
    } finally { setSubmitting(false); }
  };

  const submitRestore = async () => {
    if (!detail) return;
    setSubmitting(true);
    setFormError('');
    try {
      await managerPlansApi.update(detail.id, { status: 'ACTIVE' });
      setOpenRestoreConfirm(false);
      setToast('Đã mở bán lại gói tập.');
      await load(detail.id);
    } catch (e) {
      setFormError(e instanceof HttpError ? e.message : 'Không thể mở bán lại gói. Vui lòng thử lại.');
    } finally { setSubmitting(false); }
  };

  const getSuggestedBenefit = (planKind: string, durationDays: string): BenefitFormItem => {
    if (planKind === 'MEMBERSHIP') return { entitlement_type: 'GYM_ACCESS', quantity: String(Math.max(1, Number(durationDays || 0))), unit: 'ngày' };
    if (planKind === 'PT_PACKAGE') return { entitlement_type: 'PT_SESSION', quantity: '1', unit: 'buổi' };
    if (planKind === 'GROUP_CLASS_PACKAGE') return { entitlement_type: 'GROUP_CLASS', quantity: '1', unit: 'buổi' };
    return { entitlement_type: 'BODY_METRICS', quantity: '1', unit: 'lần' };
  };

  const addSuggested = () => setForm({ ...form, benefits: [...form.benefits, getSuggestedBenefit(form.plan_kind, form.duration_days)] });
  const selectedKindHint = kindOptions.find((k) => k.value === form.plan_kind)?.hint;

  if (!user) return null;

  return <DashboardShell topNav={<ManagerTopNav active="packages" user={user} />}>
    <PageHeader
      title="Gói tập"
      description="Thiết lập gói hội viên, gói PT, lớp nhóm và dịch vụ bổ sung để lễ tân bán tại quầy."
      icon={<PackageCheck className="h-7 w-7" />}
      actions={<button onClick={openCreateModal} className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-4 py-3 text-sm font-black text-white shadow-lg shadow-blue-100 hover:bg-blue-700"><Plus className="h-4 w-4" />Tạo gói tập</button>}
    />

    {toast && <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">{toast}</p>}

    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
      <StatCard label="Tổng gói" value={String(stats.total)} helper="Số gói đang quản lý" tone="blue" icon={PackageCheck} />
      <StatCard label="Đang bán" value={String(stats.selling)} helper="Hiển thị ở quầy bán gói" tone="green" icon={Store} />
      <StatCard label="Lượt sử dụng" value={String(stats.activeMembers)} helper="Hội viên đang dùng các gói" tone="purple" icon={TrendingUp} />
      <StatCard label="Cần rà soát" value={String(stats.draftArchived)} helper="Bản nháp hoặc đã ngừng bán" tone="amber" icon={FilePenLine} />
      <StatCard label="Doanh thu từ gói" value={formatVnd(stats.revenue)} helper="Từ hóa đơn đã thu đủ" tone="cyan" icon={DollarSign} />
    </section>

    <SectionCard title="Bộ lọc gói tập" icon={<Search className="h-4 w-4" />} actionLabel="">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-[1.4fr_1fr_1fr_auto]">
        <div className="relative"><Search className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên gói hoặc mã gói..." className={`${fieldClass} pl-10 rounded-full`} /></div>
        <div className="relative"><PackageCheck className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" /><select value={kindFilter} onChange={(e) => setKindFilter(e.target.value)} className={`${fieldClass} pl-10 rounded-full`}><option value="">Tất cả loại gói</option>{kindOptions.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</select></div>
        <div className="relative"><CircleAlert className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" /><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${fieldClass} pl-10 rounded-full`}><option value="">Tất cả trạng thái</option><option value="ACTIVE">Đang bán</option><option value="DRAFT">Bản nháp</option><option value="ARCHIVED">Đã ngừng bán</option></select></div>
        <button onClick={() => { setQ(''); setKindFilter(''); setStatusFilter(''); }} className="h-12 rounded-full border border-slate-200 px-6 text-sm font-black text-slate-700 transition hover:bg-slate-50">Đặt lại</button>
      </div>
    </SectionCard>

    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.08fr_0.92fr]">
      <SectionCard title="Danh sách gói tập" icon={<PackageCheck className="h-4 w-4" />} actionLabel="">
        <div className="max-h-[600px] overflow-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3 text-left">Tên gói</th><th className="px-4 py-3 text-left">Loại</th><th className="px-4 py-3 text-left">Giá bán</th><th className="px-4 py-3 text-left">Thời hạn</th><th className="px-4 py-3 text-left">Đang dùng</th><th className="px-4 py-3 text-left">Trạng thái</th><th className="px-4 py-3 text-right">Thao tác</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{filteredPlans.map((p) => {
              const selected = selectedId === p.id;
              return <tr key={p.id} role="button" tabIndex={0} onClick={() => setSelectedId(p.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedId(p.id); } }} className={`cursor-pointer transition ${selected ? 'bg-blue-50 outline outline-2 -outline-offset-2 outline-blue-400' : 'hover:bg-slate-50'}`}>
                <td className="px-4 py-4"><p className="font-black text-slate-900">{p.name}</p><p className="text-xs text-slate-500">{p.code || 'Chưa có mã gói'}</p></td>
                <td className="px-4 py-4"><PlanKindBadge kind={p.plan_kind} label={p.plan_kind_label} /></td>
                <td className="px-4 py-4 font-bold"><span className="flex items-center gap-1 text-slate-700">{formatVnd(p.price)}</span></td>
                <td className="px-4 py-4"><span className="flex items-center gap-1 text-slate-600">{p.duration_days} ngày</span></td>
                <td className="px-4 py-4 font-bold">{p.active_members_count}</td>
                <td className="px-4 py-4"><StatusBadge tone={statusTone(p.status)}>{statusLabel[p.status] || p.status}</StatusBadge></td>
                <td className="px-4 py-4"><div className="flex justify-end gap-2"><button type="button" title="Xem chi tiết" className="rounded-full border border-blue-200 p-2 text-blue-600 transition hover:bg-blue-100" onClick={(e) => { e.stopPropagation(); setSelectedId(p.id); }}><Eye className="h-4 w-4" /></button>{p.status !== 'ARCHIVED' && <button type="button" title="Ngừng bán" className="rounded-full border border-rose-200 p-2 text-rose-600 transition hover:bg-rose-100" onClick={(e) => { e.stopPropagation(); setSelectedId(p.id); setOpenArchiveConfirm(true); }}><Archive className="h-4 w-4" /></button>}</div></td>
              </tr>;
            })}{filteredPlans.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">Không có gói tập phù hợp bộ lọc.</td></tr>}</tbody>
          </table>
        </div>
        <p className="mt-3 text-sm font-semibold text-slate-500">Hiển thị {filteredPlans.length}/{plans.length} gói. Danh sách có thanh cuộn riêng để trang không bị kéo dài.</p>
      </SectionCard>

      <SectionCard title="Chi tiết gói" icon={<Eye className="h-4 w-4" />} className="xl:sticky xl:top-24 xl:self-start" actionLabel="">
        {!detail ? <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">Chọn một gói ở danh sách để xem chi tiết.</p> : <div className="space-y-5">
          <div className="rounded-[1.5rem] bg-slate-950 p-5 text-white">
            <p className="text-xs font-bold uppercase text-slate-300">{detail.code || 'Gói chưa có mã'}</p>
            <h3 className="mt-1 text-2xl font-black">{detail.name}</h3>
            <div className="mt-3 flex flex-wrap gap-2"><PlanKindBadge kind={detail.plan_kind} label={detail.plan_kind_label} /><StatusBadge tone={statusTone(detail.status)}>{statusLabel[detail.status] || detail.status}</StatusBadge></div>
          </div>
          <section className="grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-2xl bg-blue-50 p-4"><p className="text-xs font-bold text-blue-700">Giá bán</p><p className="font-black text-blue-900 mt-1">{formatVnd(detail.price)}</p></div>
            <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-bold text-slate-500">Thời hạn</p><p className="font-black text-slate-900 mt-1">{detail.duration_days} ngày</p></div>
            <div className="rounded-2xl bg-emerald-50 p-4"><p className="text-xs font-bold text-emerald-700">Đang dùng</p><p className="font-black text-emerald-900 mt-1">{detail.active_members_count} hội viên</p></div>
            <div className="rounded-2xl bg-cyan-50 p-4"><p className="text-xs font-bold text-cyan-700">Doanh thu</p><p className="font-black text-cyan-900 mt-1">{detail.revenue_total !== undefined ? formatVnd(detail.revenue_total) : 'Chưa có dữ liệu'}</p></div>
          </section>
          <section className="space-y-2"><h3 className="text-sm font-black uppercase text-slate-500 flex items-center gap-2"><FilePenLine className="w-4 h-4" />Mô tả bán hàng</h3><p className="rounded-2xl border border-slate-100 bg-white p-4 text-sm text-slate-700">{detail.description || 'Chưa có mô tả. Nên bổ sung mô tả ngắn để lễ tân tư vấn đúng gói.'}</p></section>
          <section className="space-y-2"><h3 className="text-sm font-black uppercase text-slate-500 flex items-center gap-2"><BadgeDollarSign className="w-4 h-4" />Quyền lợi đi kèm</h3>{!detail.benefits?.length ? <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">Chưa cấu hình quyền lợi. Gói này chưa nên mở bán.</p> : <div className="grid grid-cols-1 gap-2">{detail.benefits.map((b, idx) => <article key={b.id || `${b.entitlement_type}-${idx}`} className="rounded-2xl border border-slate-200 bg-white p-4 text-sm flex justify-between items-center"><p className="font-black text-slate-900">{benefitLabel[b.entitlement_type] || b.entitlement_type}</p><span className="rounded-full bg-slate-100 px-3 py-1 font-bold text-slate-700">{b.quantity} {b.unit}</span></article>)}</div>}</section>
          <section className="space-y-2"><h3 className="text-sm font-black uppercase text-slate-500">Hành động quản lý</h3>{detail.status === 'ARCHIVED' ? <div className="flex flex-wrap gap-2"><p className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-700">Gói đã ngừng bán. Gói không hiển thị ở quầy bán mới, hội viên cũ vẫn dùng đến hết hạn.</p><button type="button" className="rounded-full border border-emerald-200 px-5 py-2.5 text-sm font-black text-emerald-700 transition hover:bg-emerald-50" onClick={() => setOpenRestoreConfirm(true)}>Mở bán lại</button></div> : <div className="flex flex-wrap gap-2"><button type="button" onClick={openEditModal} className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-5 py-2.5 text-sm font-black text-blue-700 transition hover:bg-blue-100"><SquarePen className="h-4 w-4" />Chỉnh sửa gói</button><button type="button" className="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-rose-50 px-5 py-2.5 text-sm font-black text-rose-700 transition hover:bg-rose-100" onClick={() => setOpenArchiveConfirm(true)}><Archive className="h-4 w-4" />Ngừng bán</button></div>}</section>
        </div>}
      </SectionCard>
    </div>

    {(openCreate || openEdit) && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
        <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-[2rem] bg-white p-6 shadow-2xl">
          <div className="mb-5 flex items-start justify-between gap-4"><div><h3 className="text-3xl font-black text-slate-950">{openCreate ? 'Tạo gói tập' : 'Chỉnh sửa gói tập'}</h3><p className="mt-1 text-sm font-semibold text-slate-500">Cấu hình gói để lễ tân bán tại quầy và hệ thống tự cấp quyền lợi cho hội viên sau khi thanh toán.</p></div><button className="rounded-2xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-50" onClick={() => { setOpenCreate(false); setOpenEdit(false); }}><X className="h-5 w-5" /></button></div>
          {formError && <p className="mb-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">{formError}</p>}
          {openEdit && <p className="mb-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-700">Thay đổi quyền lợi mẫu chỉ áp dụng cho các lần bán sau. Quyền lợi đã cấp cho hội viên cũ vẫn được giữ nguyên để tránh sai lịch sử sử dụng.</p>}
          <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Tên gói"><input className={fieldClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="VD: Standard 3 tháng, PT 12 buổi..." /></Field>
                <Field label="Loại gói"><select className={fieldClass} value={form.plan_kind} onChange={(e) => { const nextKind = e.target.value; setForm({ ...form, plan_kind: nextKind, benefits: form.benefits.length ? form.benefits : [getSuggestedBenefit(nextKind, form.duration_days)] }); }}>{kindOptions.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</select></Field>
                <Field label="Giá bán"><input type="number" className={fieldClass} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></Field>
                <Field label="Thời hạn sử dụng"><input type="number" className={fieldClass} value={form.duration_days} onChange={(e) => setForm({ ...form, duration_days: e.target.value })} /></Field>
                <Field label="Trạng thái"><select className={fieldClass} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="DRAFT">Bản nháp</option><option value="ACTIVE">Đang bán</option></select></Field>
                <Field label="Gợi ý loại gói"><div className="flex h-12 items-center rounded-2xl bg-slate-50 px-4 text-sm font-semibold text-slate-600">{selectedKindHint}</div></Field>
                <Field label="Mô tả tư vấn tại quầy" className="sm:col-span-2"><textarea className="min-h-[120px] w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100" rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Mô tả ngắn để lễ tân tư vấn đúng đối tượng hội viên." /></Field>
              </div>
              <div className="space-y-3 rounded-[1.5rem] border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-3"><div><p className="font-black text-slate-900">Quyền lợi đi kèm</p><p className="text-sm text-slate-500">Quyền lợi được cấp vào hồ sơ hội viên sau khi hóa đơn bán gói được thanh toán đủ.</p></div><button type="button" onClick={addSuggested} className="rounded-2xl border border-slate-200 px-3 py-2 text-sm font-black hover:bg-slate-50">+ Thêm quyền lợi</button></div>
                {form.benefits.length === 0 ? <p className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-700">Chưa có quyền lợi. Gói đang bán cần ít nhất một quyền lợi.</p> : form.benefits.map((b, idx) => (
                  <div key={`${b.entitlement_type}-${idx}`} className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-3 sm:grid-cols-[1fr_120px_120px_auto]">
                    <select className="h-11 rounded-2xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-blue-400" value={b.entitlement_type} onChange={(e) => { const next = [...form.benefits]; next[idx].entitlement_type = e.target.value; const suggested = defaultUnitByType[e.target.value] || next[idx].unit; next[idx].unit = suggested; if (e.target.value === 'GYM_ACCESS' && form.plan_kind === 'MEMBERSHIP') next[idx].quantity = String(Math.max(1, Number(form.duration_days || 0))); setForm({ ...form, benefits: next }); }}>{benefitOptions.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}</select>
                    <input type="number" min={1} className="h-11 rounded-2xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-blue-400" value={b.quantity} onChange={(e) => { const next = [...form.benefits]; next[idx].quantity = e.target.value; setForm({ ...form, benefits: next }); }} />
                    <select className="h-11 rounded-2xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-blue-400" value={b.unit} onChange={(e) => { const next = [...form.benefits]; next[idx].unit = e.target.value; setForm({ ...form, benefits: next }); }}>{unitOptions.map((u) => <option key={u} value={u}>{u}</option>)}</select>
                    <button type="button" className="rounded-2xl border border-rose-200 px-3 py-2 text-sm font-black text-rose-600 hover:bg-rose-50" onClick={() => setForm({ ...form, benefits: form.benefits.filter((_, i) => i !== idx) })}>Xóa</button>
                  </div>
                ))}
              </div>
          </div>
          <div className="mt-5 flex justify-end gap-2"><button className="rounded-2xl border border-slate-200 px-5 py-3 text-sm font-black text-slate-700 hover:bg-slate-50" onClick={() => { setOpenCreate(false); setOpenEdit(false); }}>Hủy</button><button className="rounded-2xl bg-blue-600 px-5 py-3 text-sm font-black text-white shadow-lg shadow-blue-100 hover:bg-blue-700" disabled={submitting} onClick={openCreate ? submitCreate : submitEdit}>{submitting ? 'Đang lưu...' : 'Lưu gói tập'}</button></div>
        </div>
      </div>
    )}

    {openArchiveConfirm && detail && detail.status !== 'ARCHIVED' && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"><div className="w-full max-w-xl rounded-[1.5rem] bg-white p-6"><h3 className="text-xl font-black">Ngừng bán gói này?</h3><p className="mt-2 text-sm text-slate-600">Gói sẽ không còn xuất hiện ở quầy bán mới. Hội viên đã mua trước đó vẫn tiếp tục sử dụng quyền lợi đến hết hạn.</p><div className="mt-5 flex justify-end gap-2"><button className="rounded-2xl border border-slate-200 px-5 py-3 text-sm font-black text-slate-700 hover:bg-slate-50" onClick={() => setOpenArchiveConfirm(false)}>Hủy</button><button className="rounded-2xl bg-rose-600 px-5 py-3 text-sm font-black text-white" onClick={submitArchive} disabled={submitting}>Xác nhận ngừng bán</button></div></div></div>
    )}
    {openRestoreConfirm && detail && detail.status === 'ARCHIVED' && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"><div className="w-full max-w-xl rounded-[1.5rem] bg-white p-6"><h3 className="text-xl font-black">Mở bán lại gói này?</h3><p className="mt-2 text-sm text-slate-600">Gói sẽ xuất hiện lại ở quầy bán mới. Hãy kiểm tra giá bán, thời hạn và quyền lợi trước khi xác nhận.</p>{formError && <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{formError}</p>}<div className="mt-5 flex justify-end gap-2"><button className="rounded-2xl border border-slate-200 px-5 py-3 text-sm font-black text-slate-700 hover:bg-slate-50" onClick={() => setOpenRestoreConfirm(false)}>Hủy</button><button className="rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-black text-white" onClick={submitRestore} disabled={submitting}>Mở bán lại</button></div></div></div>
    )}
  </DashboardShell>;
}
