import { FormEvent, type ReactNode, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ClipboardList,
  HeartHandshake,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  TimerReset,
  UserRoundCheck,
  type LucideIcon,
} from 'lucide-react';
import {
  closeReceptionistCareFail,
  closeReceptionistCareSuccess,
  fetchReceptionistCareTicketDetail,
  fetchReceptionistCareTickets,
  fetchReceptionistCareWorkspace,
  logReceptionistCareContact,
  updateReceptionistCareProgress,
  type ReceptionistCareWorkspace,
} from '../../api/adapters/receptionistCareApi';
import type { CareStatus, CareTicketDetail, CareTicketListItem, ContactMethod } from '../../api/types/care';
import { ReceptionistTopNav } from '../../components/receptionist/ReceptionistTopNav';
import { authService } from '../../services/authService';
import { DashboardShell, PageHeader } from '../../shared/components/layout';
import { Button, Card, Input, Select, Textarea } from '../../shared/components/ui';

type ModalKind = 'contact' | 'update' | 'success' | 'fail' | null;

type Filters = {
  q: string;
  status: string;
  reason: string;
  priority: string;
};

const emptyWorkspace: ReceptionistCareWorkspace = {
  summary: { open_tickets: 0, due_today: 0, renewal_soon: 0, qr_support: 0, done_today: 0, debt_tickets: 0 },
  tickets: [],
  due_today: [],
  debt_members: [],
  renewal_members: [],
  qr_members: [],
  recent_logs: [],
};

const statusOptions: Array<[string, string]> = [
  ['', 'Táº¥t cáº£'],
  ['NEW', 'Má»›i'],
  ['IN_PROGRESS', 'Äang xá»­ lÃ½'],
  ['OVERDUE', 'QuÃ¡ háº¡n'],
  ['SUCCESSFUL', 'ÄÃ£ xá»­ lÃ½'],
  ['FAILED', 'KhÃ´ng thÃ nh cÃ´ng'],
];

const reasonOptions: Array<[string, string]> = [
  ['', 'Táº¥t cáº£'],
  ['DEBT', 'CÃ´ng ná»£'],
  ['PACKAGE_EXPIRING', 'GÃ³i sáº¯p háº¿t háº¡n'],
  ['REJECTED_CHECKIN', 'Check-in bá»‹ tá»« chá»‘i'],
  ['NO_CHECKIN', 'Ãt Ä‘áº¿n phÃ²ng'],
  ['ENTITLEMENT_WARNING', 'Quyá»n lá»£i sáº¯p háº¿t'],
  ['ENTITLEMENT_EXHAUSTED', 'Háº¿t quyá»n lá»£i'],
];

const priorityOptions: Array<[string, string]> = [
  ['', 'Táº¥t cáº£'],
  ['LOW', 'Tháº¥p'],
  ['MEDIUM', 'Trung bÃ¬nh'],
  ['HIGH', 'Cao'],
  ['URGENT', 'Gáº¥p'],
];

const statusClass: Record<string, string> = {
  NEW: 'bg-blue-50 text-blue-700 border-blue-100',
  IN_PROGRESS: 'bg-amber-50 text-amber-700 border-amber-100',
  OVERDUE: 'bg-rose-50 text-rose-700 border-rose-100',
  SUCCESSFUL: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  FAILED: 'bg-slate-100 text-slate-600 border-slate-200',
  CLOSED: 'bg-slate-100 text-slate-600 border-slate-200',
};

const priorityClass: Record<string, string> = {
  LOW: 'bg-emerald-50 text-emerald-700',
  MEDIUM: 'bg-amber-50 text-amber-700',
  HIGH: 'bg-orange-50 text-orange-700',
  URGENT: 'bg-rose-50 text-rose-700',
};

const money = (value?: number | string | null) => `${Number(value || 0).toLocaleString('vi-VN')}Ä‘`;

const fmtDate = (value?: string | null) => {
  if (!value) return 'â€”';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'â€”';
  return d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};

function badgeClass(value?: string) {
  return `inline-flex rounded-full border px-2 py-0.5 text-xs font-black ${statusClass[value || ''] || 'bg-slate-50 text-slate-600 border-slate-100'}`;
}

function priorityBadge(value?: string) {
  return `inline-flex rounded-full px-2 py-0.5 text-xs font-black ${priorityClass[value || ''] || 'bg-slate-50 text-slate-600'}`;
}

function scriptFor(reason?: string) {
  const scripts: Record<string, string[]> = {
    DEBT: ['Gá»i nháº¯c sá»‘ tiá»n cÃ²n thiáº¿u vÃ  háº¡n thanh toÃ¡n.', 'XÃ¡c nháº­n phÆ°Æ¡ng thá»©c thu thuáº­n tiá»‡n: tiá»n máº·t, tháº» hoáº·c chuyá»ƒn khoáº£n.', 'Náº¿u há»™i viÃªn háº¹n láº¡i, cáº­p nháº­t láº§n liÃªn há»‡ tiáº¿p theo Ä‘á»ƒ khÃ´ng bá» sÃ³t.'],
    PACKAGE_EXPIRING: ['Nháº¯c ngÃ y háº¿t háº¡n vÃ  quyá»n lá»£i cÃ²n láº¡i.', 'TÆ° váº¥n gÃ³i gia háº¡n phÃ¹ há»£p thÃ³i quen táº­p.', 'Ghi láº¡i nhu cáº§u Ä‘á»ƒ lá»… tÃ¢n hoáº·c quáº£n lÃ½ theo dÃµi.'],
    REJECTED_CHECKIN: ['Kiá»ƒm tra lÃ½ do check-in bá»‹ tá»« chá»‘i.', 'HÆ°á»›ng dáº«n lÃ m má»›i QR hoáº·c xá»­ lÃ½ cÃ´ng ná»£/gÃ³i háº¿t háº¡n náº¿u cÃ³.', 'Náº¿u lá»—i láº·p láº¡i, ghi chÃº Ä‘á»ƒ quáº£n lÃ½ kiá»ƒm tra.'],
    NO_CHECKIN: ['Há»i lÃ½ do há»™i viÃªn Ã­t Ä‘áº¿n phÃ²ng.', 'Gá»£i Ã½ lá»‹ch PT/lá»›p nhÃ³m phÃ¹ há»£p Ä‘á»ƒ quay láº¡i.', 'Nháº¯n PT phá»¥ trÃ¡ch theo dÃµi náº¿u há»™i viÃªn cáº§n há»— trá»£.'],
  };
  return scripts[reason || ''] || ['Gá»i há»™i viÃªn Ä‘á»ƒ xÃ¡c nháº­n nhu cáº§u.', 'Ghi nháº­n káº¿t quáº£ trao Ä‘á»•i.', 'Äáº·t lá»‹ch nháº¯c láº¡i náº¿u há»™i viÃªn chÆ°a chá»‘t.'];
}

export function ReceptionistCarePage() {
  const user = authService.getCurrentUser();
  const [workspace, setWorkspace] = useState<ReceptionistCareWorkspace>(emptyWorkspace);
  const [tickets, setTickets] = useState<CareTicketListItem[]>([]);
  const [selected, setSelected] = useState<CareTicketListItem | null>(null);
  const [detail, setDetail] = useState<CareTicketDetail | null>(null);
  const [filters, setFilters] = useState<Filters>({ q: '', status: '', reason: '', priority: '' });
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');
  const [modal, setModal] = useState<ModalKind>(null);

  const loadWorkspace = async () => {
    setError('');
    const data = await fetchReceptionistCareWorkspace();
    setWorkspace(data);
    setTickets(data.tickets);
    setSelected((current) => current || data.tickets[0] || null);
  };

  const applyFilters = async () => {
    setLoading(true);
    try {
      const data = await fetchReceptionistCareTickets(filters);
      setTickets(data.results);
      setSelected(data.results[0] || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'KhÃ´ng táº£i Ä‘Æ°á»£c phiáº¿u chÄƒm sÃ³c.');
    } finally {
      setLoading(false);
    }
  };

  const refreshAll = async () => {
    setLoading(true);
    try {
      await loadWorkspace();
      if (selected?.id) {
        const nextDetail = await fetchReceptionistCareTicketDetail(selected.id);
        setDetail(nextDetail);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'KhÃ´ng táº£i Ä‘Æ°á»£c dá»¯ liá»‡u chÄƒm sÃ³c.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void refreshAll(); }, []);

  useEffect(() => {
    let active = true;
    if (!selected) { setDetail(null); return; }
    setDetailLoading(true);
    fetchReceptionistCareTicketDetail(selected.id)
      .then((data) => { if (active) setDetail(data); })
      .catch((err) => { if (active) setError(err instanceof Error ? err.message : 'KhÃ´ng táº£i Ä‘Æ°á»£c chi tiáº¿t phiáº¿u.'); })
      .finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [selected?.id]);

  const openTickets = useMemo(() => tickets.filter((t) => ['NEW', 'IN_PROGRESS', 'OVERDUE'].includes(t.status)), [tickets]);
  const summaryCards: Array<{ label: string; value: number; Icon: LucideIcon; gradient: string }> = [
    { label: 'Phieu dang mo', value: workspace.summary.open_tickets, Icon: ClipboardList, gradient: 'from-sky-500 to-blue-600' },
    { label: 'Can goi hom nay', value: workspace.summary.due_today, Icon: Phone, gradient: 'from-amber-500 to-orange-500' },
    { label: 'Sap het han', value: workspace.summary.renewal_soon, Icon: Bell, gradient: 'from-rose-500 to-pink-500' },
    { label: 'Check-in can ho tro', value: workspace.summary.qr_support, Icon: ShieldCheck, gradient: 'from-violet-500 to-purple-600' },
    { label: 'Da xu ly hom nay', value: workspace.summary.done_today, Icon: CheckCircle2, gradient: 'from-emerald-500 to-green-600' },
  ];

  return (
    <DashboardShell topNav={user ? <ReceptionistTopNav active="care" user={user} /> : undefined}>
      <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <PageHeader
          title="ChÄƒm sÃ³c há»™i viÃªn"
          description="Xá»­ lÃ½ phiáº¿u Ä‘Æ°á»£c giao táº¡i quáº§y: cÃ´ng ná»£, gÃ³i sáº¯p háº¿t háº¡n, check-in bá»‹ tá»« chá»‘i vÃ  nháº¯c láº¡i há»™i viÃªn."
          icon={<HeartHandshake className="h-7 w-7" />}
        />
        <button className="inline-flex items-center rounded-full border border-slate-200 bg-white px-5 py-3 text-sm font-black text-slate-700 shadow-sm transition-all hover:bg-slate-50" onClick={() => void refreshAll()}><RefreshCw className="mr-2 h-4 w-4" /> Táº£i láº¡i</button>
      </div>
      {error && <div className="mb-6 rounded-[2rem] border border-rose-200 bg-rose-50 p-6 text-sm font-bold text-rose-700 shadow-sm">{error}</div>}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {summaryCards.map(({ label, value, Icon: StatIcon, gradient }) => {
          return (
            <div key={String(label)} className={`relative min-h-[140px] overflow-hidden rounded-[2rem] bg-gradient-to-br ${gradient} p-6 text-white shadow-lg`}>
              <div className="absolute right-5 top-5 rounded-full bg-white/20 p-4 ring-1 ring-white/30"><StatIcon className="h-6 w-6" /></div>
              <p className="max-w-[150px] text-sm font-bold opacity-90">{label}</p>
              <p className="mt-6 text-3xl font-black">{String(value)}</p>
              <p className="mt-2 text-xs font-semibold opacity-80">Theo dá»¯ liá»‡u phiáº¿u chÄƒm sÃ³c</p>
            </div>
          );
        })}
      </div>

      <div className="mt-6 rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-black text-slate-900">TÃ¬m kiáº¿m & lá»c</h2>
            <p className="mt-2 text-sm font-semibold text-slate-500">Lá»c phiáº¿u theo tráº¡ng thÃ¡i, lÃ½ do vÃ  má»©c Æ°u tiÃªn Ä‘á»ƒ xá»­ lÃ½ nhanh táº¡i quáº§y.</p>
          </div>
          <button className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 transition-all hover:bg-slate-50" onClick={() => { setFilters({ q: '', status: '', reason: '', priority: '' }); void refreshAll(); }}>Äáº·t láº¡i</button>
        </div>
        <div className="mt-6 grid gap-4 xl:grid-cols-[1.6fr_1fr_1fr_1fr_auto]">
          <label className="block text-sm font-bold text-slate-700">TÃ¬m kiáº¿m<div className="relative mt-2"><Search className="absolute left-4 top-3.5 h-5 w-5 text-slate-400" /><input className="h-12 w-full rounded-full border border-slate-200 pl-11 pr-4 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" placeholder="TÃªn há»™i viÃªn, mÃ£ há»™i viÃªn, SÄT, mÃ£ phiáº¿u..." value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} /></div></label>
          <label className="block text-sm font-bold text-slate-700">Tráº¡ng thÃ¡i<select className="mt-2 h-12 w-full rounded-full border border-slate-200 px-4 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>{statusOptions.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label className="block text-sm font-bold text-slate-700">LÃ½ do<select className="mt-2 h-12 w-full rounded-full border border-slate-200 px-4 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" value={filters.reason} onChange={(e) => setFilters({ ...filters, reason: e.target.value })}>{reasonOptions.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label className="block text-sm font-bold text-slate-700">Æ¯u tiÃªn<select className="mt-2 h-12 w-full rounded-full border border-slate-200 px-4 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" value={filters.priority} onChange={(e) => setFilters({ ...filters, priority: e.target.value })}>{priorityOptions.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <button className="self-end rounded-full bg-blue-600 px-6 py-3 font-black text-white shadow-sm transition-all hover:bg-blue-700" onClick={() => void applyFilters()}>Lá»c</button>
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
        <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-black text-slate-900">Phiáº¿u cáº§n xá»­ lÃ½</h2>
              <p className="mt-1 text-xs font-semibold text-slate-500">Æ¯u tiÃªn phiáº¿u quÃ¡ háº¡n vÃ  cÃ´ng ná»£.</p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-black text-slate-600 shadow-inner">{openTickets.length}</span>
          </div>
          <div className="max-h-[620px] space-y-3 overflow-y-auto pr-2">
            {openTickets.map((ticket) => <TicketButton key={ticket.id} ticket={ticket} active={selected?.id === ticket.id} onClick={() => setSelected(ticket)} />)}
            {openTickets.length === 0 && <p className="rounded-2xl border border-slate-100 bg-slate-50 p-6 text-center text-sm font-semibold text-slate-500">KhÃ´ng cÃ³ phiáº¿u má»Ÿ theo bá»™ lá»c.</p>}
          </div>
        </div>
        <TicketDetail detail={detail} loading={detailLoading} onContact={() => setModal('contact')} onUpdate={() => setModal('update')} onSuccess={() => setModal('success')} onFail={() => setModal('fail')} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <QuickList title="CÃ´ng ná»£ cáº§n nháº¯c" icon={<AlertTriangle className="h-5 w-5" />} items={workspace.debt_members.map((m) => ({ id: m.member_code, title: m.member_name, subtitle: `${m.member_code} Â· ${money(m.debt_amount)}`, tone: 'rose' }))} />
        <QuickList title="Sáº¯p háº¿t háº¡n" icon={<TimerReset className="h-5 w-5" />} items={workspace.renewal_members.map((t) => ({ id: String(t.id), title: t.member_name, subtitle: `${t.reason_label} Â· ${fmtDate(t.due_at)}`, tone: 'amber' }))} />
        <QuickList title="Check-in cáº§n há»— trá»£" icon={<ShieldCheck className="h-5 w-5" />} items={workspace.qr_members.map((t) => ({ id: String(t.id), title: t.member_name, subtitle: `${t.reason_label} Â· ${t.latest_note || 'Cáº§n há»— trá»£'}`, tone: 'violet' }))} />
      </div>

      <div className="mt-6 rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2"><MessageCircle className="h-5 w-5 text-indigo-600" /><h2 className="text-xl font-black text-slate-900">Lá»‹ch sá»­ chÄƒm sÃ³c gáº§n Ä‘Ã¢y</h2></div>
        <div className="mt-5 max-h-[360px] divide-y divide-slate-100 overflow-y-auto pr-2">
          {workspace.recent_logs.map((log) => <div key={log.id} className="py-4 text-sm transition-colors hover:bg-slate-50/50"><b className="text-slate-900">{log.action_label || log.action}</b><span className="mx-2 text-slate-300">Â·</span><span className="font-bold text-slate-700">{log.member_name}</span><p className="mt-1 font-semibold text-slate-500">{log.note || 'KhÃ´ng cÃ³ ghi chÃº'}<span className="mx-2 text-slate-300">Â·</span>{fmtDate(log.created_at)}</p></div>)}
          {workspace.recent_logs.length === 0 && <p className="text-sm font-semibold text-slate-500">ChÆ°a cÃ³ lá»‹ch sá»­ chÄƒm sÃ³c.</p>}
        </div>
      </div>

      {modal && detail && <CareActionModal kind={modal} ticket={detail} onClose={() => setModal(null)} onDone={async (next) => { setModal(null); setDetail(next); await refreshAll(); }} />}
    </DashboardShell>
  );
}

function TicketButton({ ticket, active, onClick }: { key?: number | string; ticket: CareTicketListItem; active: boolean; onClick: () => void }) {
  return <button onClick={onClick} className={`w-full rounded-3xl border p-5 text-left transition-all ${active ? 'border-indigo-500 bg-indigo-50 shadow-sm ring-1 ring-indigo-500' : 'border-slate-100 bg-slate-50 hover:bg-white'}`}>
    <div className="flex items-center justify-between gap-2"><span className="font-mono text-xs font-black text-slate-500">{ticket.ticket_code}</span><span className={priorityBadge(ticket.priority)}>{ticket.priority_label}</span></div>
    <p className="mt-3 truncate text-lg font-black text-slate-900">{ticket.member_name}</p>
    <p className="mt-1 text-xs font-bold text-slate-500">{ticket.member_code} Â· {ticket.phone}</p>
    <div className="mt-4 flex flex-wrap gap-2"><span className={badgeClass(ticket.status)}>{ticket.status_label}</span><span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-bold text-slate-600">{ticket.reason_label}</span></div>
    <p className="mt-4 text-xs font-semibold text-slate-500">Háº¡n xá»­ lÃ½: <b className="text-slate-900">{fmtDate(ticket.due_at)}</b></p>
  </button>;
}

function TicketDetail({ detail, loading, onContact, onUpdate, onSuccess, onFail }: { detail: CareTicketDetail | null; loading: boolean; onContact: () => void; onUpdate: () => void; onSuccess: () => void; onFail: () => void }) {
  if (!detail) return <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm"><h2 className="text-xl font-black text-slate-900">Chi tiáº¿t phiáº¿u</h2><p className="mt-2 text-sm font-semibold text-slate-500">Chá»n má»™t phiáº¿u á»Ÿ bÃªn trÃ¡i Ä‘á»ƒ xá»­ lÃ½.</p></div>;
  const open = ['NEW', 'IN_PROGRESS', 'OVERDUE'].includes(detail.status);
  return <div className="sticky top-24 max-h-[720px] overflow-y-auto rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <p className="font-mono text-xs font-black uppercase tracking-wider text-slate-500">{detail.ticket_code}</p>
        <h2 className="mt-1 text-2xl font-black text-slate-900">{detail.member.member_name}</h2>
        <p className="mt-1 text-sm font-bold text-slate-500">{detail.member.member_code} Â· {detail.member.phone}</p>
      </div>
      <div className="rounded-[1.5rem] bg-rose-50 p-4 text-center text-rose-700 shadow-sm"><p className="text-xs font-black uppercase tracking-wider">Äiá»ƒm rá»§i ro</p><p className="mt-1 text-4xl font-black">{detail.risk_score}</p><p className="mt-1 text-xs font-bold">{detail.risk_level_label}</p></div>
    </div>

    <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {[
        ['GÃ³i hiá»‡n táº¡i', detail.member.current_package?.name || 'â€”'],
        ['Tráº¡ng thÃ¡i há»™i viÃªn', detail.member.status],
        ['CÃ´ng ná»£', money(detail.member.debt_amount)],
        ['Check-in gáº§n nháº¥t', fmtDate(detail.last_checkin)],
        ['LÃ½ do chÄƒm sÃ³c', detail.reason_label],
        ['Háº¡n xá»­ lÃ½', fmtDate(detail.due_at)],
        ['NhÃ¢n viÃªn phá»¥ trÃ¡ch', detail.assigned_to_name || 'Tá»± nháº­n khi xá»­ lÃ½'],
        ['Káº¿t quáº£ gáº§n nháº¥t', detail.latest_note || 'ChÆ°a cÃ³'],
      ].map(([label, value]) => <div key={label} className="rounded-2xl border border-slate-100 bg-slate-50 p-4"><p className="text-xs font-black uppercase tracking-wider text-slate-500">{label}</p><b className="mt-1 block text-sm text-slate-900">{value}</b></div>)}
    </div>
    {detail.member.debt_amount > 0 && <div className="mt-5 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-bold text-amber-800"><AlertTriangle className="h-5 w-5 shrink-0" /> Há»™i viÃªn cÃ³ cÃ´ng ná»£. Lá»… tÃ¢n nÃªn xÃ¡c nháº­n hÆ°á»›ng thanh toÃ¡n trÆ°á»›c khi há»— trá»£ dá»‹ch vá»¥ tiáº¿p theo.</div>}
    
    <div className="mt-6 grid gap-6 lg:grid-cols-2">
      <section><h3 className="text-lg font-black text-slate-900">CÃ¡c bÆ°á»›c nÃªn xá»­ lÃ½</h3><ol className="mt-4 space-y-3 text-sm font-semibold text-slate-600">{scriptFor(detail.reason).map((item, index) => <li key={item} className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-black text-indigo-700">{index + 1}</span>{item}</li>)}</ol></section>
      <section><h3 className="text-lg font-black text-slate-900">TÃ­n hiá»‡u cáº§n chÃº Ã½</h3><div className="mt-4 grid grid-cols-2 gap-3 text-sm text-slate-600"><p>NgÃ y chÆ°a Ä‘áº¿n: <b className="text-slate-900">{String(detail.risk_signals.days_since_last_checkin ?? 'â€”')}</b></p><p>GÃ³i cÃ²n: <b className="text-slate-900">{String(detail.risk_signals.package_expiring_days ?? 'â€”')} ngÃ y</b></p><p>Check-in lá»—i: <b className="text-slate-900">{String(detail.risk_signals.rejected_checkins_30d ?? 0)}</b></p><p>PT cÃ²n láº¡i: <b className="text-slate-900">{String(detail.risk_signals.remaining_pt_sessions ?? 0)}</b></p></div></section>
    </div>
    
    <div className="mt-8 flex flex-wrap gap-3">
      <button className="flex items-center rounded-full bg-blue-600 px-6 py-3 font-black text-white shadow-sm transition-all hover:bg-blue-700 disabled:opacity-50" onClick={onContact} disabled={!open}><Phone className="mr-2 h-4 w-4" /> Ghi nháº­n liÃªn há»‡</button>
      <button className="flex items-center rounded-full border border-slate-200 bg-white px-6 py-3 font-black text-slate-700 shadow-sm transition-all hover:bg-slate-50 disabled:opacity-50" onClick={onUpdate} disabled={!open}>Cáº­p nháº­t xá»­ lÃ½</button>
      <button className="flex items-center rounded-full bg-emerald-600 px-6 py-3 font-black text-white shadow-sm transition-all hover:bg-emerald-700 disabled:opacity-50" onClick={onSuccess} disabled={!open}><UserRoundCheck className="mr-2 h-4 w-4" /> HoÃ n táº¥t</button>
      <button className="flex items-center rounded-full border border-rose-200 bg-rose-50 px-6 py-3 font-black text-rose-700 shadow-sm transition-all hover:bg-rose-100 disabled:opacity-50" onClick={onFail} disabled={!open}>KhÃ´ng thÃ nh cÃ´ng</button>
    </div>
    
    <h3 className="mt-8 text-lg font-black text-slate-900">DÃ²ng thá»i gian</h3><div className="mt-4 space-y-4">{detail.timeline_logs.map((log) => <div key={log.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4 text-sm"><b className="text-slate-900">{log.action_label}</b><p className="mt-1 font-semibold text-slate-500">{log.actor || 'Há»‡ thá»‘ng'} <span className="mx-1 text-slate-300">Â·</span> {fmtDate(log.created_at)}</p>{log.note && <p className="mt-2 text-slate-700">{log.note}</p>}</div>)}</div>
    {loading && <p className="mt-4 text-sm font-bold text-slate-500">Äang táº£i chi tiáº¿t...</p>}
  </div>;
}

function CareActionModal({ kind, ticket, onClose, onDone }: { kind: ModalKind; ticket: CareTicketDetail; onClose: () => void; onDone: (detail: CareTicketDetail) => void }) {
  const [note, setNote] = useState('');
  const [status, setStatus] = useState<CareStatus>(ticket.status === 'NEW' ? 'IN_PROGRESS' : ticket.status);
  const [contactMethod, setContactMethod] = useState<ContactMethod>('CALL');
  const [dueAt, setDueAt] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const title = kind === 'contact' ? 'Ghi nháº­n liÃªn há»‡' : kind === 'update' ? 'Cáº­p nháº­t xá»­ lÃ½' : kind === 'success' ? 'HoÃ n táº¥t phiáº¿u' : 'ÄÃ¡nh dáº¥u khÃ´ng thÃ nh cÃ´ng';
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      let next: CareTicketDetail;
      if (kind === 'contact') next = await logReceptionistCareContact(ticket.id, { contact_method: contactMethod, note });
      else if (kind === 'update') next = await updateReceptionistCareProgress(ticket.id, { status, note, due_at: dueAt ? new Date(dueAt).toISOString() : undefined });
      else if (kind === 'success') next = await closeReceptionistCareSuccess(ticket.id, { resolution_note: note });
      else next = await closeReceptionistCareFail(ticket.id, { resolution_note: note });
      onDone(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'KhÃ´ng lÆ°u Ä‘Æ°á»£c thao tÃ¡c.');
    } finally {
      setSaving(false);
    }
  };
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"><form onSubmit={submit} className="w-full max-w-2xl rounded-3xl bg-white p-6 shadow-2xl"><div className="mb-4 flex items-center justify-between"><div><h2 className="text-xl font-black">{title}</h2><p className="text-sm text-slate-500">{ticket.member.member_name} Â· {ticket.ticket_code}</p></div><button type="button" onClick={onClose} className="rounded-full bg-slate-100 px-3 py-1 font-bold">Ã—</button></div>{error && <p className="mb-3 rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">{error}</p>}{kind === 'contact' && <Select label="KÃªnh liÃªn há»‡" value={contactMethod} onChange={(e) => setContactMethod(e.target.value as ContactMethod)}><option value="CALL">Gá»i Ä‘iá»‡n</option><option value="ZALO">Zalo</option><option value="SMS">SMS</option><option value="IN_PERSON">Trao Ä‘á»•i trá»±c tiáº¿p</option><option value="NOTE">Ghi chÃº ná»™i bá»™</option></Select>}{kind === 'update' && <div className="grid gap-3 md:grid-cols-2"><Select label="Tráº¡ng thÃ¡i" value={status} onChange={(e) => setStatus(e.target.value as CareStatus)}><option value="NEW">Má»›i</option><option value="IN_PROGRESS">Äang xá»­ lÃ½</option><option value="OVERDUE">QuÃ¡ háº¡n</option></Select><Input label="Láº§n liÃªn há»‡ tiáº¿p theo" type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} /></div>}<div className="mt-4"><Textarea required label="Ghi chÃº" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ná»™i dung trao Ä‘á»•i, káº¿t quáº£ xá»­ lÃ½ hoáº·c bÆ°á»›c tiáº¿p theo..." rows={4} /></div><div className="mt-6 flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Há»§y</Button><Button type="submit" disabled={saving}>{saving ? 'Äang lÆ°u...' : 'LÆ°u thao tÃ¡c'}</Button></div></form></div>;
}

function QuickList({ title, icon, items }: { title: string; icon: ReactNode; items: Array<{ id: string; title: string; subtitle: string; tone: 'rose' | 'amber' | 'violet' }> }) {
  const toneClass = { rose: 'bg-rose-50 border-rose-100', amber: 'bg-amber-50 border-amber-100', violet: 'bg-violet-50 border-violet-100' };
  return <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm"><div className="flex items-center gap-2 text-slate-900">{icon}<h2 className="text-lg font-black">{title}</h2></div><div className="mt-5 max-h-[260px] space-y-3 overflow-y-auto pr-2">{items.map((item) => <div key={item.id} className={`rounded-2xl border p-4 shadow-sm ${toneClass[item.tone]}`}><b className="block text-slate-900">{item.title}</b><p className="mt-1 text-sm font-semibold text-slate-600">{item.subtitle}</p></div>)}{items.length === 0 && <p className="text-sm font-semibold text-slate-500">ChÆ°a cÃ³ dá»¯ liá»‡u.</p>}</div></div>;
}
