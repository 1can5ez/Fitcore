import { FormEvent, useEffect, useMemo, useState } from 'react';
import { MessageSquareText, Reply, Search, ShieldCheck } from 'lucide-react';
import { managerFeedbackApi } from '../../api/adapters/managerFeedbackApi';
import type { MemberFeedback } from '../../api/adapters/memberPortalApi';
import { authService } from '../../services/authService';
import { DashboardShell, PageHeader } from '../../shared/components/layout';
import { ManagerTopNav } from '../../shared/components/layout/ManagerTopNav';
import { Alert, EmptyState, SectionCard, StatCard, StatusBadge } from '../../shared/components/business';
import { Button, Input, Select, Textarea } from '../../shared/components/ui';

const formatDateTime = (value?: string | null) => value ? new Date(value).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : '--';
const statusTone = (status: string): 'green' | 'amber' | 'blue' | 'slate' => status === 'CLOSED' ? 'green' : status === 'REPLIED' ? 'blue' : status === 'IN_PROGRESS' ? 'amber' : 'slate';
const priorityTone = (priority: string): 'red' | 'amber' | 'green' => priority === 'URGENT' ? 'red' : priority === 'SUPPORT' ? 'amber' : 'green';

export function ManagerFeedbackPage() {
  const user = authService.getCurrentUser()!;
  const [items, setItems] = useState<MemberFeedback[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<MemberFeedback | null>(null);
  const [summary, setSummary] = useState({ total: 0, open: 0, new: 0, inProgress: 0, replied: 0, closed: 0, urgent: 0 });
  const [filters, setFilters] = useState({ q: '', status: '', category: '', priority: '' });
  const [responseText, setResponseText] = useState('');
  const [statusNext, setStatusNext] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error' | 'info'; text: string } | null>(null);

  const selectedFromList = useMemo(() => items.find((item) => item.id === selectedId) ?? items[0], [items, selectedId]);
  const selected = selectedDetail?.id === selectedFromList?.id ? selectedDetail : selectedFromList;

  const load = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const res = await managerFeedbackApi.list(filters);
      setItems(res.items);
      setSummary(res.summary);
      setSelectedDetail(null);
      setSelectedId((prev) => res.items.find((item) => item.id === prev)?.id ?? res.items[0]?.id ?? null);
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : 'Không tải được góp ý hội viên.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);
  useEffect(() => {
    let ignore = false;
    if (!selectedId) {
      setSelectedDetail(null);
      return undefined;
    }
    managerFeedbackApi.detail(selectedId)
      .then((detail) => { if (!ignore) setSelectedDetail(detail); })
      .catch(() => { if (!ignore) setSelectedDetail(null); });
    return () => { ignore = true; };
  }, [selectedId]);
  useEffect(() => {
    setResponseText(selected?.response || '');
    setStatusNext(selected?.status || '');
  }, [selected?.id, selected?.response, selected?.status]);

  const submitUpdate = async (event: FormEvent) => {
    event.preventDefault();
    if (!selected) return;
    setSaving(true);
    setMessage(null);
    try {
      const updated = await managerFeedbackApi.update(selected.id, { status: statusNext, response: responseText });
      setItems((prev) => prev.map((item) => item.id === updated.id ? updated : item));
      setSelectedDetail(updated);
      setMessage({ tone: 'success', text: 'Đã cập nhật góp ý hội viên.' });
      void load();
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : 'Không thể cập nhật góp ý.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell topNav={<ManagerTopNav active="feedback" user={user} />}>
      <PageHeader title="Góp ý hội viên" icon={<MessageSquareText className="h-7 w-7" />} description="Tiếp nhận phản hồi từ cổng hội viên, phân loại vấn đề và trả lời trực tiếp cho hội viên." />
      {message ? <Alert variant={message.tone} title={message.tone === 'success' ? 'Đã cập nhật' : 'Cần kiểm tra lại'}>{message.text}</Alert> : null}
      {loading ? <Alert title="Đang tải dữ liệu">Hệ thống đang lấy góp ý mới nhất từ hội viên.</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Tổng góp ý" value={`${summary.total}`} helper="trong hệ thống" icon={MessageSquareText} tone="blue" />
        <StatCard label="Đang mở" value={`${summary.open}`} helper="cần theo dõi" icon={ShieldCheck} tone="amber" />
        <StatCard label="Mới" value={`${summary.new}`} helper="chưa xử lý" icon={MessageSquareText} tone="purple" />
        <StatCard label="Khẩn cấp" value={`${summary.urgent}`} helper="ưu tiên cao" icon={Reply} tone="red" />
        <StatCard label="Đã đóng" value={`${summary.closed}`} helper="đã xử lý xong" icon={ShieldCheck} tone="green" />
      </div>

      <SectionCard title="Bộ lọc" icon={<Search className="h-5 w-5" />} actionLabel="">
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
          <label className="block"><span className="mb-1.5 block text-sm font-bold text-slate-700">Tìm kiếm</span><div className="relative"><div className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 pointer-events-none"><Search className="h-4 w-4" /></div><input className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none" placeholder="Tên, mã HV, SĐT, nội dung..." value={filters.q} onChange={(e) => setFilters((prev) => ({ ...prev, q: e.target.value }))} /></div></label>
          <Select label="Trạng thái" value={filters.status} onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}>
            <option value="">Tất cả</option><option value="NEW">Mới</option><option value="IN_PROGRESS">Đang xử lý</option><option value="REPLIED">Đã phản hồi</option><option value="CLOSED">Đã đóng</option>
          </Select>
          <Select label="Nhóm góp ý" value={filters.category} onChange={(e) => setFilters((prev) => ({ ...prev, category: e.target.value }))}>
            <option value="">Tất cả</option><option value="SERVICE">Dịch vụ</option><option value="EQUIPMENT">Thiết bị</option><option value="SCHEDULE">Lịch tập</option><option value="TRAINER">Huấn luyện viên</option><option value="PAYMENT">Thanh toán</option><option value="CLEANLINESS">Vệ sinh</option><option value="OTHER">Khác</option>
          </Select>
          <Select label="Ưu tiên" value={filters.priority} onChange={(e) => setFilters((prev) => ({ ...prev, priority: e.target.value }))}>
            <option value="">Tất cả</option><option value="NORMAL">Bình thường</option><option value="SUPPORT">Cần hỗ trợ</option><option value="URGENT">Khẩn cấp</option>
          </Select>
          <div className="flex items-end"><Button onClick={load} className="rounded-full">Lọc</Button></div>
        </div>
      </SectionCard>

      <div className="grid gap-5 lg:grid-cols-[0.95fr_1.25fr]">
        <SectionCard title="Danh sách góp ý" icon={<MessageSquareText className="h-5 w-5" />} actionLabel="">
          {items.length === 0 ? <EmptyState title="Không có góp ý phù hợp" description="Thử đổi bộ lọc hoặc chờ hội viên gửi góp ý mới." /> : (
            <div className="max-h-[720px] space-y-3 overflow-y-auto pr-1">
              {items.map((item) => (
                <button key={item.id} onClick={() => setSelectedId(item.id)} className={`w-full rounded-2xl border p-4 text-left transition ${selected?.id === item.id ? 'border-blue-300 bg-blue-50' : 'border-slate-100 bg-white hover:bg-slate-50'}`}>
                  <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase text-slate-400">{item.member.fullName} · {item.member.memberCode}</p><h3 className="mt-1 line-clamp-2 font-black text-slate-900">{item.title}</h3></div><StatusBadge tone={statusTone(item.status)}>{item.statusLabel}</StatusBadge></div>
                  <p className="mt-2 line-clamp-2 text-sm font-medium text-slate-500">{item.message}</p>
                  <div className="mt-3 flex flex-wrap gap-2"><StatusBadge tone="blue">{item.categoryLabel}</StatusBadge><StatusBadge tone={priorityTone(item.priority)}>{item.priorityLabel}</StatusBadge><span className="text-xs font-bold text-slate-400">{formatDateTime(item.createdAt)}</span></div>
                </button>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Chi tiết & phản hồi" icon={<Reply className="h-5 w-5" />} actionLabel="">
          {selected ? (
            <form className="space-y-4" onSubmit={submitUpdate}>
              <div className="rounded-3xl bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 p-6 text-white">
                <p className="text-xs font-bold uppercase tracking-wide text-blue-100">{selected.member.fullName} · {selected.member.memberCode} · {selected.member.phone}</p>
                <h2 className="mt-2 text-2xl font-black">{selected.title}</h2>
                <p className="mt-2 text-sm font-semibold text-white/70">Gửi lúc {formatDateTime(selected.createdAt)}</p>
              </div>
              <p className="whitespace-pre-wrap rounded-2xl bg-slate-50 p-4 text-sm font-semibold leading-6 text-slate-700">{selected.message}</p>
              <div className="grid gap-4 sm:grid-cols-3"><StatusBadge tone="blue">{selected.categoryLabel}</StatusBadge><StatusBadge tone={priorityTone(selected.priority)}>{selected.priorityLabel}</StatusBadge><StatusBadge tone={statusTone(selected.status)}>{selected.statusLabel}</StatusBadge></div>
              <Select label="Trạng thái xử lý" value={statusNext} onChange={(e) => setStatusNext(e.target.value)}>
                <option value="NEW">Mới</option><option value="IN_PROGRESS">Đang xử lý</option><option value="REPLIED">Đã phản hồi</option><option value="CLOSED">Đã đóng</option>
              </Select>
              <Textarea label="Phản hồi cho hội viên" rows={6} placeholder="Nhập nội dung phản hồi thân thiện, rõ cách xử lý hoặc hướng dẫn tiếp theo..." value={responseText} onChange={(e) => setResponseText(e.target.value)} />
              <div className="flex flex-wrap justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setStatusNext('CLOSED')} className="rounded-full">Đánh dấu đã đóng</Button><Button type="submit" disabled={saving} className="rounded-full">{saving ? 'Đang lưu...' : 'Lưu phản hồi'}</Button></div>
            </form>
          ) : <EmptyState title="Chưa chọn góp ý" description="Chọn một dòng bên trái để xem nội dung và phản hồi cho hội viên." />}
        </SectionCard>
      </div>
    </DashboardShell>
  );
}
