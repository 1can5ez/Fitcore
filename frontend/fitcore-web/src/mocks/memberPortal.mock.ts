// Mock data — Member Portal: Schedule & Package

export type MemberScheduleStatus = 'BOOKED' | 'COMPLETED' | 'CANCELLED' | 'WAITLIST' | 'NO_SHOW';
export type MemberScheduleType = 'PT_1ON1' | 'GROUP_CLASS' | 'GYM_CHECKIN';

export interface MemberScheduleItem {
  id: string;
  date: string;
  time: string;
  type: MemberScheduleType;
  title: string;
  trainerOrClass: string;
  room: string;
  status: MemberScheduleStatus;
  bookingId: string;
  benefitType?: 'PT_SESSION' | 'GROUP_CLASS';
  canChange: boolean; // more than 12h away
}

export interface MemberPackageSummary {
  packageName: string;
  packageCode: string;
  startDate: string;
  endDate: string;
  daysLeft: number;
  totalDays: number;
  status: 'ACTIVE' | 'FROZEN' | 'EXPIRED';
  assignedPT: string;
  price: string;
}

export interface MemberBenefit {
  type: 'GYM_ACCESS' | 'PT_SESSION' | 'GROUP_CLASS' | 'BODY_METRICS' | 'GUEST_PASS';
  label: string;
  emoji: string;
  used: number;
  total: number;
  remaining: number;
  unit: string;
  description: string;
}

export interface MemberBenefitUsage {
  date: string;
  activity: string;
  change: string;
  balanceAfter: string;
  note: string;
}

export interface MemberInvoice {
  id: string;
  description: string;
  amount: string;
  status: 'PAID' | 'UNPAID' | 'PARTIAL';
  date: string;
}

export interface MemberReminder {
  icon: string;
  text: string;
  tone: 'blue' | 'amber' | 'green' | 'purple';
}

// ─── Schedule KPIs ──────────────────────────────────────────────────────────────

export const scheduleKpis = {
  upcoming: 4,
  pt1on1: 3,
  groupClass: 1,
  completedThisMonth: 8,
  needsConfirmation: 1,
};

// ─── Schedule items ──────────────────────────────────────────────────────────────

export const memberScheduleItems: MemberScheduleItem[] = [
  {
    id: 'SCH-001',
    date: '17/05/2025',
    time: '18:00',
    type: 'PT_1ON1',
    title: 'Buổi PT cá nhân',
    trainerOrClass: 'Lê Quốc PT',
    room: 'Phòng PT A',
    status: 'BOOKED',
    bookingId: 'BK-24051201',
    benefitType: 'PT_SESSION',
    canChange: true,
  },
  {
    id: 'SCH-002',
    date: '18/05/2025',
    time: '07:00',
    type: 'GROUP_CLASS',
    title: 'Yoga buổi sáng',
    trainerOrClass: 'Yoga buổi sáng',
    room: 'Studio 1',
    status: 'BOOKED',
    bookingId: 'BK-24051203',
    benefitType: 'GROUP_CLASS',
    canChange: true,
  },
  {
    id: 'SCH-003',
    date: '20/05/2025',
    time: '18:00',
    type: 'PT_1ON1',
    title: 'Buổi PT cá nhân',
    trainerOrClass: 'Lê Quốc PT',
    room: 'Phòng PT A',
    status: 'BOOKED',
    bookingId: 'BK-24051206',
    benefitType: 'PT_SESSION',
    canChange: true,
  },
  {
    id: 'SCH-004',
    date: '14/05/2025',
    time: '17:45',
    type: 'GYM_CHECKIN',
    title: 'Check-in tự do',
    trainerOrClass: '—',
    room: 'Phòng gym',
    status: 'COMPLETED',
    bookingId: 'ATL-24051401',
    canChange: false,
  },
  {
    id: 'SCH-005',
    date: '12/05/2025',
    time: '18:10',
    type: 'PT_1ON1',
    title: 'Buổi PT cá nhân',
    trainerOrClass: 'Lê Quốc PT',
    room: 'Phòng PT B',
    status: 'COMPLETED',
    bookingId: 'BK-24051102',
    benefitType: 'PT_SESSION',
    canChange: false,
  },
];

// ─── Today's schedule ────────────────────────────────────────────────────────────

export const todayItems = [
  { time: '18:00', title: 'Buổi PT cá nhân', room: 'Phòng PT A', trainer: 'Lê Quốc PT' },
  { time: '20:00', title: 'Check-in tự do', room: 'Phòng gym', trainer: 'Tùy chọn' },
];

// ─── Completed history ───────────────────────────────────────────────────────────

export const completedHistory = [
  { date: '14/05/2025', title: 'Check-in tự do', status: 'COMPLETED' as const },
  { date: '12/05/2025', title: 'PT cá nhân', status: 'COMPLETED' as const },
  { date: '10/05/2025', title: 'Lớp Yoga', status: 'COMPLETED' as const },
  { date: '08/05/2025', title: 'Check-in tự do', status: 'COMPLETED' as const },
];

// ─── Reminders ───────────────────────────────────────────────────────────────────

export const memberReminders: MemberReminder[] = [
  { icon: '🏋️', text: 'Buổi PT sắp tới lúc 18:00 ngày 17/05/2025', tone: 'blue' },
  { icon: '👕', text: 'Chuẩn bị trang phục tập và nước uống', tone: 'green' },
  { icon: '⏰', text: 'Đến trước 10 phút để check-in QR', tone: 'amber' },
  { icon: '📞', text: 'Nếu cần đổi lịch, liên hệ lễ tân trước giờ tập', tone: 'purple' },
];

// ─── Schedule business rules ─────────────────────────────────────────────────────

export const scheduleBusinessRules: string[] = [
  'Booking chưa trừ quyền lợi ngay khi tạo.',
  'PT_SESSION / Lớp nhóm chỉ trừ khi buổi tập hoặc lớp học hoàn tất.',
  'Hội viên chỉ gửi yêu cầu đổi/hủy, lễ tân hoặc hệ thống xử lý.',
  'Nếu vắng mặt không báo trước có thể tính là no-show.',
  'QR check-in vẫn cần hợp lệ khi vào phòng tập.',
  'Hội viên không được chỉnh sửa quyền lợi còn lại.',
];

// ─── Package summary ─────────────────────────────────────────────────────────────

export const memberPackage: MemberPackageSummary = {
  packageName: 'Premium 12 Tháng',
  packageCode: 'PKG-PREMIUM-12',
  startDate: '01/12/2024',
  endDate: '30/11/2025',
  daysLeft: 199,
  totalDays: 365,
  status: 'ACTIVE',
  assignedPT: 'Lê Quốc PT',
  price: '12.000.000đ',
};

// ─── Benefits ────────────────────────────────────────────────────────────────────

export const memberBenefits: MemberBenefit[] = [
  {
    type: 'GYM_ACCESS',
    label: 'Tập gym tự do',
    emoji: '🏋️',
    used: 166,
    total: 365,
    remaining: 199,
    unit: 'ngày',
    description: 'Truy cập phòng gym mỗi ngày trong thời hạn gói.',
  },
  {
    type: 'PT_SESSION',
    label: 'Buổi PT cá nhân',
    emoji: '💪',
    used: 8,
    total: 12,
    remaining: 4,
    unit: 'buổi',
    description: 'Buổi tập 1-1 với huấn luyện viên Lê Quốc PT.',
  },
  {
    type: 'GROUP_CLASS',
    label: 'Lớp nhóm',
    emoji: '🧘',
    used: 12,
    total: 20,
    remaining: 8,
    unit: 'lượt',
    description: 'Tham gia lớp Yoga, HIIT, Group Fit và nhiều lớp khác.',
  },
  {
    type: 'BODY_METRICS',
    label: 'Đo chỉ số cơ thể',
    emoji: '📊',
    used: 2,
    total: 4,
    remaining: 2,
    unit: 'lần',
    description: 'Đo cân nặng, body fat, cơ bắp với PT.',
  },
  {
    type: 'GUEST_PASS',
    label: 'Thẻ mời bạn',
    emoji: '🎟️',
    used: 1,
    total: 4,
    remaining: 3,
    unit: 'lượt',
    description: 'Mời người thân/bạn bè tham quan và tập thử.',
  },
];

// ─── Benefit usage history ────────────────────────────────────────────────────────

export const benefitUsageHistory: MemberBenefitUsage[] = [
  {
    date: '14/05/2025',
    activity: 'Check-in phòng gym',
    change: '—',
    balanceAfter: 'Còn 199 ngày',
    note: 'Check-in theo ngày, không trừ buổi',
  },
  {
    date: '12/05/2025',
    activity: 'Buổi PT cá nhân',
    change: '−1 buổi PT',
    balanceAfter: 'Còn 4 buổi',
    note: 'Buổi hoàn tất với Lê Quốc PT',
  },
  {
    date: '10/05/2025',
    activity: 'Lớp Yoga',
    change: '−1 lượt lớp nhóm',
    balanceAfter: 'Còn 8 lượt',
    note: 'Yoga buổi sáng — Studio 1',
  },
  {
    date: '09/05/2025',
    activity: 'Đo chỉ số cơ thể',
    change: '−1 lần đo',
    balanceAfter: 'Còn 2 lần',
    note: 'Đo chỉ số định kỳ tháng 5',
  },
  {
    date: '08/05/2025',
    activity: 'Check-in phòng gym',
    change: '—',
    balanceAfter: 'Còn 199 ngày',
    note: 'Check-in theo ngày, không trừ buổi',
  },
];

// ─── Invoices ────────────────────────────────────────────────────────────────────

export const memberInvoices: MemberInvoice[] = [
  {
    id: 'INV-2024-001',
    description: 'Premium 12 Tháng',
    amount: '12.000.000đ',
    status: 'PAID',
    date: '01/12/2024',
  },
  {
    id: 'INV-2025-022',
    description: 'Bổ sung PT x4 buổi',
    amount: '800.000đ',
    status: 'PAID',
    date: '15/03/2025',
  },
  {
    id: 'INV-2025-030',
    description: 'Bổ sung đo chỉ số x2 lần',
    amount: '300.000đ',
    status: 'PAID',
    date: '02/04/2025',
  },
];

// ─── Suggestions ─────────────────────────────────────────────────────────────────

export const memberSuggestions = [
  { emoji: '✅', text: 'Còn 199 ngày, bạn đang duy trì gói tốt.', tone: 'green' as const },
  { emoji: '💪', text: 'Còn 4 buổi PT, nên đặt lịch đều để giữ tiến độ.', tone: 'blue' as const },
  { emoji: '📊', text: 'Còn 2 lần đo chỉ số, nên đo lại trong tháng này.', tone: 'purple' as const },
  { emoji: '🧘', text: 'Còn 8 lượt lớp nhóm, có thể thử Yoga hoặc Mobility Recovery.', tone: 'amber' as const },
];

// ─── Package business rules ───────────────────────────────────────────────────────

export const packageBusinessRules: string[] = [
  'Hội viên chỉ xem quyền lợi, không chỉnh sửa số dư.',
  'Quyền lợi thay đổi sau khi thanh toán, hoàn tất PT/lớp hoặc điều chỉnh bởi nhân sự có quyền.',
  'Check-in phòng gym kiểm tra GYM_ACCESS theo ngày, không trừ buổi PT.',
  'Nếu có thắc mắc về số buổi còn lại, liên hệ lễ tân để kiểm tra lịch sử.',
  'Hóa đơn đã phát sinh không bị xóa, chỉ có thể điều chỉnh/hoàn tiền theo quy định.',
  'Thông tin công nợ nếu có sẽ ảnh hưởng quyền check-in và đặt lịch.',
];

// ─── Status helpers ───────────────────────────────────────────────────────────────

export const scheduleStatusLabel: Record<MemberScheduleStatus, string> = {
  BOOKED: 'Đã đặt',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã hủy',
  WAITLIST: 'Chờ chỗ',
  NO_SHOW: 'Vắng mặt',
};

export const scheduleStatusTone: Record<MemberScheduleStatus, string> = {
  BOOKED: 'bg-blue-100 text-blue-700',
  COMPLETED: 'bg-emerald-100 text-emerald-700',
  CANCELLED: 'bg-slate-100 text-slate-500',
  WAITLIST: 'bg-amber-100 text-amber-700',
  NO_SHOW: 'bg-rose-100 text-rose-700',
};

export const scheduleTypeLabel: Record<MemberScheduleType, string> = {
  PT_1ON1: 'PT cá nhân',
  GROUP_CLASS: 'Lớp nhóm',
  GYM_CHECKIN: 'Check-in tự do',
};
