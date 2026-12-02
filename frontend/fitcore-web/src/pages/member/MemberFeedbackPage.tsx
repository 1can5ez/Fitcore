import { FormEvent, useEffect, useMemo, useState } from 'react';
import { MessageSquareText, Send, ShieldCheck } from 'lucide-react';
import { memberPortalApi, type MemberFeedback } from '../../api/adapters/memberPortalApi';
import { MemberTopNav } from '../../components/member/MemberTopNav';
import { authService } from '../../services/authService';
import { Alert, EmptyState, SectionCard, StatCard, StatusBadge } from '../../shared/components/business';
import { DashboardShell, PageHeader } from '../../shared/components/layout';
import { Button, Input, Select, Textarea } from '../../shared/components/ui';

const formatDateTime = (value?: string | null) => value ? new Date(value).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : '--';
const statusTone = (status: string): 'green' | 'amber' | 'blue' | 'slate' => status === 'CLOSED' ? 'green' : status === 'REPLIED' ? 'blue' : status === 'IN_PROGRESS' ? 'amber' : 'slate';
const priorityTone = (priority: string): 'red' | 'amber' | 'green' => priority === 'URGENT' ? 'red' : priority === 'SUPPORT' ? 'amber' : 'green';

export function MemberFeedbackPage() {
  const user = authService.getCurrentUser()!;
  const [items, setItems] = useState<MemberFeedback[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [form, setForm] = useState({ title: '', category: 'SERVICE', priority: 'NORMAL', message: '' });

  const load = async () => {
    setLoading(true);
    try {
      const res = await memberPortalApi.feedback();
      setItems(res.items);
      setSelectedId(res.items[0]?.id ?? null);
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : 'Không tải được danh sách góp ý.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const selected = useMemo(() => items.find((item) => item.id === selectedId) ?? items[0], [items, selectedId]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSending(true);
    setMessage(null);
    try {
      const created = await memberPortalApi.createFeedback(form);
      setItems((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setForm({ title: '', category: 'SERVICE', priority: 'NORMAL', message: '' });
      setMessage({ tone: 'success', text: 'Đã gửi góp ý. Quản lý sẽ tiếp nhận và phản hồi trên hệ thống.' });
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : 'Không thể gửi góp ý.' });
    } finally {
      setSending(false);
    }
  };

  return (
    <DashboardShell topNav={<MemberTopNav active="feedback" user={user} />}>
      <PageHeader title="Góp ý" icon={<MessageSquareText className="h-7 w-7" />} description="Gửi phản hồi về dịch vụ, thiết bị, lịch tập, PT hoặc thanh toán. Phản hồi từ quản lý sẽ hiển thị tại đây." />
      {message ? <Alert variant={message.tone} title={message.tone === 'success' ? 'Đã ghi nhận' : message.tone === 'error' ? 'Cần kiểm tra lại' : 'Thông tin'}>{message.text}</Alert> : null}
      {loading ? <Alert title="Đang tải góp ý">Hệ thống đang lấy lịch sử góp ý của bạn.</Alert> : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-[0.95fr_1.25fr]">
        <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <h2 className="mb-6 flex items-center gap-3 text-xl font-black text-slate-900"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50"><Send className="h-5 w-5 text-blue-600" /></div> Gửi góp ý mới</h2>
          <form className="space-y-5" onSubmit={submit}>
            <Input label="Tiêu đề" placeholder="Ví dụ: Máy chạy bộ khu A cần kiểm tra" value={form.title} onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))} required />
            <div className="grid gap-5 sm:grid-cols-2">
              <Select label="Nhóm góp ý" value={form.category} onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}>
                <option value="SERVICE">Dịch vụ</option>
                <option value="EQUIPMENT">Thiết bị</option>
                <option value="SCHEDULE">Lịch tập</option>
                <option value="TRAINER">Huấn luyện viên</option>
                <option value="PAYMENT">Thanh toán</option>
                <option value="CLEANLINESS">Vệ sinh</option>
                <option value="OTHER">Khác</option>
              </Select>
              <Select label="Mức cần hỗ trợ" value={form.priority} onChange={(e) => setForm((prev) => ({ ...prev, priority: e.target.value }))}>
                <option value="NORMAL">Bình thường</option>
                <option value="SUPPORT">Cần hỗ trợ</option>
                <option value="URGENT">Khẩn cấp</option>
              </Select>
            </div>
            <Textarea label="Nội dung" rows={6} placeholder="Mô tả ngắn gọn vấn đề hoặc đề xuất của bạn..." value={form.message} onChange={(e) => setForm((prev) => ({ ...prev, message: e.target.value }))} required />
            <Button type="submit" disabled={sending} className="w-full rounded-full py-3"><Send className="h-4 w-4" /> {sending ? 'Đang gửi...' : 'Gửi góp ý'}</Button>
          </form>
        </div>

        <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <h2 className="mb-6 flex items-center gap-3 text-xl font-black text-slate-900"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50"><MessageSquareText className="h-5 w-5 text-purple-600" /></div> Lịch sử góp ý</h2>
          {items.length === 0 ? (
            <EmptyState title="Chưa có góp ý" description="Các góp ý bạn đã gửi sẽ xuất hiện tại đây cùng trạng thái xử lý." />
          ) : (
            <div className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
              <div className="max-h-[560px] space-y-4 overflow-y-auto pr-2">
                {items.map((item) => (
                  <button key={item.id} onClick={() => setSelectedId(item.id)} className={`w-full rounded-2xl border p-5 text-left transition-all hover:shadow-md ${selected?.id === item.id ? 'border-blue-200 bg-blue-50/50 shadow-sm' : 'border-slate-100 bg-white hover:bg-slate-50'}`}>
                    <div className="flex items-start justify-between gap-4"><h3 className="line-clamp-2 font-bold text-slate-900">{item.title}</h3><StatusBadge tone={statusTone(item.status)}>{item.statusLabel}</StatusBadge></div>
                    <p className="mt-2 line-clamp-2 text-sm font-medium text-slate-500">{item.message}</p>
                    <div className="mt-4 flex flex-wrap gap-2"><StatusBadge tone="blue">{item.categoryLabel}</StatusBadge><StatusBadge tone={priorityTone(item.priority)}>{item.priorityLabel}</StatusBadge></div>
                  </button>
                ))}
              </div>
              {selected ? (
                <article className="rounded-2xl border border-slate-100 bg-slate-50 p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-wider text-slate-500">{formatDateTime(selected.createdAt)}</p><h3 className="mt-2 text-xl font-black text-slate-900">{selected.title}</h3></div><StatusBadge tone={statusTone(selected.status)}>{selected.statusLabel}</StatusBadge></div>
                  <p className="mt-5 whitespace-pre-wrap rounded-2xl bg-white p-5 text-sm font-medium leading-relaxed text-slate-700 border border-slate-100">{selected.message}</p>
                  <div className="mt-5">
                    {selected.response ? <Alert variant="success" title={`Phản hồi từ ${selected.respondedBy || 'FitCore'}`}>{selected.response}</Alert> : <Alert title="Đang chờ phản hồi">Phòng gym đã ghi nhận góp ý và sẽ phản hồi khi có cập nhật.</Alert>}
                  </div>
                </article>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
