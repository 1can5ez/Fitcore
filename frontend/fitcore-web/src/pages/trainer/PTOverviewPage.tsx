import {
  Activity,
  AlertCircle,
  AlertTriangle,
  BarChart3,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  Circle,
  ClipboardList,
  Clock,
  HeartHandshake,
  Info,
  MessageSquare,
  Phone,
  Scale,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { PTTopNav } from '../../components/trainer/PTTopNav';
import { type AssignedMember, ptOverviewMock } from '../../mocks/ptOverview.mock';
import { authService } from '../../services/authService';
import { StatCard } from '../../shared/components/business/StatCard';

// ─── lookup maps ──────────────────────────────────────────────────────────────

const SESSION_STATUS_STYLE = {
  COMPLETED: 'bg-emerald-100 text-emerald-700',
  UPCOMING: 'bg-blue-100 text-blue-700',
  NO_SHOW: 'bg-rose-100 text-rose-700',
} as const;

const SESSION_STATUS_LABEL = {
  COMPLETED: 'Hoàn tất',
  UPCOMING: 'Sắp tới',
  NO_SHOW: 'Vắng mặt',
} as const;

const SESSION_TYPE_STYLE = {
  PT: 'bg-purple-100 text-purple-700',
  GROUP: 'bg-cyan-100 text-cyan-700',
} as const;

const SESSION_TYPE_LABEL = {
  PT: 'PT 1-1',
  GROUP: 'Lớp nhóm',
} as const;

const CARE_STATUS_STYLE = {
  NEW: 'bg-amber-100 text-amber-700',
  IN_PROGRESS: 'bg-blue-100 text-blue-700',
  SUCCESSFUL: 'bg-emerald-100 text-emerald-700',
  FAILED: 'bg-rose-100 text-rose-700',
} as const;

const CARE_STATUS_LABEL = {
  NEW: 'Mới',
  IN_PROGRESS: 'Đang xử lý',
  SUCCESSFUL: 'Thành công',
  FAILED: 'Không thành công',
} as const;

// ─── static today tasks (derived from mock) ───────────────────────────────────

const TODAY_TASKS = [
  { id: 'tt1', text: 'Ghi nhận buổi tập 10:00', member: 'Trần Minh Khang', priority: 'high' as const },
  { id: 'tt2', text: 'Cập nhật lộ trình tuần 7/12', member: 'Nguyễn Văn An', priority: 'medium' as const },
  { id: 'tt3', text: 'Gọi điện hỏi thăm', member: 'Trần Minh Khang', priority: 'high' as const },
];

// ─── helpers ──────────────────────────────────────────────────────────────────

function formatDate(dateStr: string) {
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

function formatDateShort(dateStr: string) {
  const [, m, d] = dateStr.split('-');
  return `${d}/${m}`;
}

// ─── sub-components ───────────────────────────────────────────────────────────

function SectionHeader({
  title,
  icon,
  actionLabel,
}: {
  title: string;
  icon: ReactNode;
  actionLabel?: string;
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
        <span className="text-slate-500">{icon}</span>
        {title}
      </h2>
      {actionLabel && (
        <button className="flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700">
          {actionLabel}
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

function MemberDetailPanel({ member }: { member: AssignedMember }) {
  const planPct = Math.round((member.workoutPlan.week / member.workoutPlan.totalWeeks) * 100);

  return (
    <section className="rounded-3xl border-2 border-blue-200 bg-white p-5 shadow-sm shadow-blue-100/60 ring-1 ring-blue-300/20">
      {/* header */}
      <div className="mb-4 flex items-center gap-2 text-sm font-extrabold text-slate-700">
        <UserCheck className="h-4 w-4 text-blue-500" />
        <span>Học viên đang chọn</span>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-xl font-black text-white">
          {member.fullName.charAt(0)}
        </div>
        <div>
          <p className="font-extrabold text-slate-900">{member.fullName}</p>
          <p className="text-xs font-semibold text-slate-400">
            {member.memberCode} · {member.age} tuổi
          </p>
        </div>
      </div>

      {/* pills */}
      <div className="mt-3 flex flex-wrap gap-2">
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
          {member.package}
        </span>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
          {member.goal}
        </span>
        <span className="rounded-full bg-purple-50 px-3 py-1 text-xs font-bold text-purple-700">
          {member.ptSessionsLeft} buổi PT còn lại
        </span>
      </div>

      {/* upcoming PT + last checkin */}
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {member.upcomingPt ? (
          <div className="flex items-center gap-2 rounded-2xl bg-blue-50 px-4 py-3">
            <CalendarCheck className="h-4 w-4 shrink-0 text-blue-500" />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-blue-400">PT sắp tới</p>
              <p className="text-xs font-bold text-blue-700">
                {formatDate(member.upcomingPt.date)} {member.upcomingPt.time}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-2xl bg-slate-50 px-4 py-3">
            <AlertCircle className="h-4 w-4 shrink-0 text-slate-400" />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">PT sắp tới</p>
              <p className="text-xs font-semibold text-slate-500">Chưa có lịch</p>
            </div>
          </div>
        )}
        <div className="flex items-center gap-2 rounded-2xl bg-slate-50 px-4 py-3">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Check-in gần nhất</p>
            <p className="text-xs font-bold text-slate-700">{formatDate(member.lastCheckin)}</p>
          </div>
        </div>
      </div>

      {/* body metrics */}
      <div className="mt-4">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Chỉ số — {formatDate(member.bodyMetrics.updatedAt)}
        </p>
        <div className="grid grid-cols-3 gap-2">
          {[
            { Icon: Scale, label: 'Cân nặng', value: `${member.bodyMetrics.weight} kg`, color: 'text-blue-500' },
            { Icon: Activity, label: 'Mỡ cơ thể', value: `${member.bodyMetrics.bodyFat}%`, color: 'text-purple-500' },
            { Icon: TrendingUp, label: 'Cơ bắp', value: `${member.bodyMetrics.muscleMass} kg`, color: 'text-emerald-500' },
          ].map(({ Icon, label, value, color }) => (
            <div key={label} className="flex flex-col items-center gap-1 rounded-2xl bg-slate-50 p-2.5 text-center">
              <Icon className={`h-4 w-4 ${color}`} />
              <p className="text-[10px] font-semibold text-slate-400">{label}</p>
              <p className="text-xs font-black text-slate-800">{value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* workout plan */}
      <div className="mt-4">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Kế hoạch tập</p>
        <div className="rounded-2xl border border-purple-200 bg-purple-50 p-3">
          <p className="text-sm font-bold text-purple-800">{member.workoutPlan.name}</p>
          <p className="mt-0.5 text-xs font-semibold text-purple-600">
            Tuần {member.workoutPlan.week}/{member.workoutPlan.totalWeeks}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-purple-200">
              <div className="h-full rounded-full bg-purple-500 transition-all" style={{ width: `${planPct}%` }} />
            </div>
            <span className="shrink-0 text-[10px] font-black text-purple-600">{planPct}%</span>
          </div>
        </div>
      </div>

      {/* recent note */}
      {member.recentNote && (
        <div className="mt-4">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Ghi chú PT gần đây</p>
          <p className="rounded-2xl bg-amber-50 px-4 py-3 text-xs font-medium italic leading-relaxed text-amber-800">
            "{member.recentNote}"
          </p>
        </div>
      )}

      {/* action buttons */}
      <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
        <button className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-blue-700">
          <ClipboardList className="h-3.5 w-3.5" />
          Cập nhật lộ trình
        </button>
        <button className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-700">
          <BarChart3 className="h-3.5 w-3.5" />
          Ghi chỉ số
        </button>
        <button className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50">
          <MessageSquare className="h-3.5 w-3.5" />
          Tạo ghi chú
        </button>
      </div>
    </section>
  );
}

// ─── main page ────────────────────────────────────────────────────────────────

export function PTOverviewPage() {
  const user = authService.getCurrentUser();
  const {
    profile,
    kpi,
    todaySchedule,
    assignedMembers,
    plansNeedUpdate,
    recentBodyMetrics,
    careTickets,
  } = ptOverviewMock;

  // default to first member so panel is always visible
  const [selectedMember, setSelectedMember] = useState<AssignedMember>(
    () => assignedMembers[0],
  );

  if (!user) return null;

  return (
    <div className="min-h-screen bg-[#EEF3F8]">
      <PTTopNav active="overview" user={user} />

      <main className="mx-auto max-w-[1400px] space-y-5 px-4 py-6 lg:px-6">

        {/* ── Hero ────────────────────────────────────────────────────────── */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600 p-6 text-white shadow-xl shadow-emerald-500/20 sm:p-8">
          <div className="absolute right-0 top-0 h-64 w-64 -translate-y-16 translate-x-16 rounded-full bg-white/10" />
          <div className="absolute bottom-0 left-0 h-40 w-40 translate-y-12 -translate-x-8 rounded-full bg-white/5" />
          <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-white/80">Xin chào,</p>
              <h1 className="mt-0.5 text-2xl font-black tracking-tight sm:text-3xl">{profile.fullName}</h1>
              <p className="mt-1 text-sm font-medium text-white/75">
                Theo dõi lịch dạy, học viên phụ trách, tiến trình tập và chăm sóc hội viên.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {profile.specialties.map((s) => (
                  <span key={s} className="rounded-full bg-white/20 px-3 py-0.5 text-xs font-semibold text-white">
                    {s}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex flex-col items-start gap-2 sm:items-end">
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-white/25 px-3 py-1 text-xs font-bold text-white">PT</span>
                <span className="rounded-full bg-emerald-200/30 px-3 py-1 text-xs font-bold text-white">
                  Đang hoạt động
                </span>
                <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white/90">
                  {profile.code}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap gap-2">
                <button className="flex items-center gap-1.5 rounded-xl bg-white/20 px-4 py-2 text-xs font-bold text-white ring-1 ring-white/20 transition-colors hover:bg-white/30">
                  <CalendarCheck className="h-3.5 w-3.5" />
                  Xem lịch hôm nay
                </button>
                <button className="flex items-center gap-1.5 rounded-xl bg-white/20 px-4 py-2 text-xs font-bold text-white ring-1 ring-white/20 transition-colors hover:bg-white/30">
                  <Activity className="h-3.5 w-3.5" />
                  Cập nhật chỉ số
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ── KPI Row ─────────────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
          <StatCard label="Buổi dạy hôm nay" value={String(kpi.todaySessions)} helper="PT & lớp nhóm" icon={CalendarCheck} tone="blue" />
          <StatCard label="Học viên phụ trách" value={String(kpi.assignedMembers)} helper="Được phân công" icon={Users} tone="green" />
          <StatCard label="Buổi PT tuần này" value={String(kpi.weekSessions)} helper="Tuần 20/2025" icon={UserCheck} tone="purple" />
          <StatCard label="Kế hoạch cần cập nhật" value={String(kpi.plansNeedUpdate)} helper="Cần xem xét" icon={ClipboardList} tone="amber" />
          <StatCard label="Chỉ số đã cập nhật" value={String(kpi.metricsUpdated)} helper="Tuần này" icon={Activity} tone="cyan" />
          <StatCard label="Care ticket chờ xử lý" value={String(kpi.careTicketsPending)} helper="Cần theo dõi" icon={HeartHandshake} tone="red" />
        </div>

        {/* ── Main 2-column layout ─────────────────────────────────────────── */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">

          {/* ── Left col (3/5) ───────────────────────────────────────────── */}
          <div className="flex flex-col gap-5 lg:col-span-3">

            {/* Today's schedule */}
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/60">
              <SectionHeader
                title="Lịch dạy hôm nay"
                icon={<CalendarCheck className="h-5 w-5" />}
                actionLabel="Xem toàn bộ lịch"
              />
              <ul className="space-y-3">
                {todaySchedule.map((session) => (
                  <li
                    key={session.id}
                    className={`flex items-center gap-4 rounded-2xl px-4 py-3 transition-colors ${
                      session.status === 'COMPLETED' ? 'bg-slate-50 opacity-70' : 'bg-slate-50 hover:bg-blue-50'
                    }`}
                  >
                    <div className="w-14 shrink-0 text-center">
                      <span className="text-base font-black tabular-nums text-slate-700">{session.time}</span>
                    </div>
                    <div
                      className={`h-8 w-0.5 shrink-0 rounded-full ${
                        session.status === 'COMPLETED' ? 'bg-emerald-300' : 'bg-blue-300'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-bold text-slate-800">{session.memberName}</p>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${SESSION_TYPE_STYLE[session.type]}`}>
                          {SESSION_TYPE_LABEL[session.type]}
                        </span>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${SESSION_STATUS_STYLE[session.status]}`}>
                          {SESSION_STATUS_LABEL[session.status]}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs font-semibold text-slate-500">
                        {session.room}
                        {session.memberCode ? ` · ${session.memberCode}` : ''}
                      </p>
                    </div>
                    {session.status === 'UPCOMING' && (
                      <button className="shrink-0 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700">
                        Ghi nhận
                      </button>
                    )}
                    {session.status === 'COMPLETED' && (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                    )}
                  </li>
                ))}
              </ul>
            </section>

            {/* Assigned members table */}
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/60">
              <SectionHeader
                title="Học viên của tôi"
                icon={<Users className="h-5 w-5" />}
                actionLabel="Xem tất cả"
              />
              <p className="mb-3 text-xs font-semibold text-slate-400">
                {assignedMembers.length} học viên được phân công · Bấm vào hàng để xem chi tiết bên phải.
              </p>
              <div className="overflow-x-auto rounded-2xl">
                <table className="w-full min-w-[460px] text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50 text-left text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="px-4 py-3">Học viên</th>
                      <th className="px-4 py-3">Mục tiêu</th>
                      <th className="px-4 py-3">PT còn lại</th>
                      <th className="px-4 py-3">Check-in</th>
                      <th className="px-4 py-3">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {assignedMembers.map((m) => {
                      const isSelected = selectedMember.id === m.id;
                      return (
                        <tr
                          key={m.id}
                          onClick={() => setSelectedMember(m)}
                          className={`cursor-pointer border-b border-slate-50 transition-colors last:border-0 ${
                            isSelected
                              ? 'bg-blue-50 outline outline-1 outline-blue-200'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              {isSelected && (
                                <div className="h-2 w-2 shrink-0 rounded-full bg-blue-500" />
                              )}
                              <div className={isSelected ? '' : 'pl-4'}>
                                <p className={`font-bold ${isSelected ? 'text-blue-700' : 'text-slate-800'}`}>
                                  {m.fullName}
                                </p>
                                <p className="text-[10px] text-slate-400">{m.memberCode}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold text-slate-600">{m.goal}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                m.ptSessionsLeft <= 2
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-purple-100 text-purple-700'
                              }`}
                            >
                              {m.ptSessionsLeft} buổi
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold text-slate-600">
                            {formatDate(m.lastCheckin)}
                          </td>
                          <td className="px-4 py-3">
                            {m.alert ? (
                              <span className="flex items-center gap-1 text-xs font-bold text-amber-600">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                {m.alert}
                              </span>
                            ) : (
                              <span className="text-xs font-semibold text-emerald-600">Bình thường</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Việc cần làm hôm nay */}
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/60">
              <SectionHeader
                title="Việc cần làm hôm nay"
                icon={<ClipboardList className="h-5 w-5" />}
              />
              <ul className="space-y-2">
                {TODAY_TASKS.map((task) => (
                  <li
                    key={task.id}
                    className="flex items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3"
                  >
                    <Circle
                      className={`h-4 w-4 shrink-0 ${
                        task.priority === 'high' ? 'text-rose-400' : 'text-amber-400'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-800">{task.text}</p>
                      <p className="text-xs font-semibold text-slate-400">{task.member}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        task.priority === 'high'
                          ? 'bg-rose-100 text-rose-600'
                          : 'bg-amber-100 text-amber-600'
                      }`}
                    >
                      {task.priority === 'high' ? 'Ưu tiên' : 'Bình thường'}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Business note (moved into left col to balance layout) */}
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/60">
              <div className="flex items-center gap-2 text-sm font-extrabold text-slate-700">
                <BookOpen className="h-4 w-4 text-slate-400" />
                Lưu ý nghiệp vụ PT
              </div>
              <ul className="mt-3 space-y-1.5">
                {[
                  'PT chỉ xem và cập nhật học viên được phân công.',
                  'Buổi PT hoàn tất sẽ được ghi nhận để trừ quyền lợi PT_SESSION khi kết nối backend.',
                  'Mọi cập nhật lộ trình tập và chỉ số cơ thể cần ghi nhận đầy đủ để quản lý theo dõi.',
                  'Không xem doanh thu, công nợ toàn hệ thống hoặc đối soát ca.',
                ].map((note) => (
                  <li key={note} className="flex items-start gap-2 text-xs font-medium text-slate-500">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                    {note}
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* ── Right col (2/5) ─────────────────────────────────────────── */}
          <div className="flex flex-col gap-5 lg:col-span-2">

            {/* Member detail panel — always visible, defaults to first member */}
            <MemberDetailPanel member={selectedMember} />

            {/* Care tickets */}
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/60">
              <SectionHeader
                title="Chăm sóc học viên"
                icon={<HeartHandshake className="h-5 w-5" />}
                actionLabel="Xem tất cả"
              />
              {careTickets.length === 0 ? (
                <p className="rounded-2xl bg-slate-50 py-5 text-center text-sm font-semibold text-slate-400">
                  Không có phiếu chăm sóc
                </p>
              ) : (
                <ul className="space-y-3">
                  {careTickets.map((ct) => (
                    <li key={ct.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-800">{ct.memberName}</p>
                          <p className="mt-0.5 text-[10px] font-semibold text-slate-400">{ct.memberCode}</p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${CARE_STATUS_STYLE[ct.status]}`}>
                          {CARE_STATUS_LABEL[ct.status]}
                        </span>
                      </div>
                      <p className="mt-2 text-xs font-semibold text-slate-600">{ct.reason}</p>
                      {ct.note && (
                        <p className="mt-1 text-xs italic text-slate-400">{ct.note}</p>
                      )}
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1 text-xs font-semibold text-slate-400">
                          <Clock className="h-3 w-3" />
                          Hạn: {formatDate(ct.dueDate)}
                        </span>
                        <div className="flex gap-1.5">
                          <button className="flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1 text-[10px] font-bold text-slate-600 hover:bg-slate-100">
                            <Phone className="h-3 w-3" />
                            Gọi
                          </button>
                          <button className="flex items-center gap-1 rounded-xl bg-blue-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-blue-700">
                            Cập nhật
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Workout plans needing update */}
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/60">
              <SectionHeader
                title="Lộ trình cần cập nhật"
                icon={<ClipboardList className="h-5 w-5" />}
              />
              {plansNeedUpdate.length === 0 ? (
                <p className="rounded-2xl bg-slate-50 py-5 text-center text-sm font-semibold text-slate-400">
                  Không có lộ trình cần cập nhật
                </p>
              ) : (
                <ul className="space-y-3">
                  {plansNeedUpdate.map((plan) => {
                    const pct = Math.round((plan.currentWeek / plan.totalWeeks) * 100);
                    return (
                      <li key={plan.memberId} className="rounded-2xl bg-amber-50 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-800">{plan.memberName}</p>
                            <p className="mt-0.5 text-xs font-semibold text-slate-500">{plan.planName}</p>
                          </div>
                          <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-700">
                            Tuần {plan.currentWeek}/{plan.totalWeeks}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-amber-200">
                            <div className="h-full rounded-full bg-amber-500" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="shrink-0 text-[10px] font-black text-amber-600">{pct}%</span>
                        </div>
                        <p className="mt-2 flex items-center gap-1 text-xs font-semibold text-amber-700">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          {plan.reason}
                        </p>
                        <button className="mt-2 flex items-center gap-1 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-600">
                          <ClipboardList className="h-3.5 w-3.5" />
                          Cập nhật lộ trình
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Recent body metrics */}
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/60">
              <SectionHeader
                title="Chỉ số cơ thể gần đây"
                icon={<Activity className="h-5 w-5" />}
                actionLabel="Ghi chỉ số mới"
              />
              <ul className="space-y-2">
                {recentBodyMetrics.map((bm) => (
                  <li
                    key={bm.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-800">{bm.memberName}</p>
                      <p className="text-[10px] font-semibold text-slate-400">
                        {formatDateShort(bm.date)} · {bm.memberCode}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 text-xs font-bold">
                      <span className="text-blue-600">{bm.weight}kg</span>
                      <span className="text-purple-600">{bm.bodyFat}%</span>
                      <span className="text-emerald-600">{bm.muscleMass}kg</span>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-center text-[10px] font-semibold text-slate-400">
                Cân nặng · Mỡ cơ thể · Cơ bắp
              </p>
            </section>
          </div>
        </div>

      </main>
    </div>
  );
}
