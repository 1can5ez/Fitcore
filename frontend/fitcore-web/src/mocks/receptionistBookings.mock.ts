// Mock data — Receptionist Bookings / Đặt lịch PT & lớp nhóm

export type BookingType = 'PT_1ON1' | 'GROUP_CLASS';
export type BookingStatus = 'BOOKED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW' | 'WAITLIST';

export interface BookingValidationRule {
  key: string;
  label: string;
  pass: boolean;
  note?: string;
}

export interface BookingMember {
  id: string;
  name: string;
  code: string;
  phone: string;
  status: 'ACTIVE' | 'FROZEN' | 'EXPIRED' | 'DEBT';
  currentPackage: string;
  assignedPT: string;
  debt: number;
  lastCheckin: string;
}

export interface BookingEntitlement {
  type: 'PT_SESSION' | 'GROUP_CLASS' | 'GYM_ACCESS' | 'BODY_METRICS';
  label: string;
  used: number;
  total: number;
  remaining: number;
  unit: string;
  remainingDisplay: string;
}

export interface BookingPreview {
  bookingId: string;
  member: string;
  bookingType: BookingType;
  ptOrClass: string;
  datetime: string;
  room: string;
  entitlementUsed: string;
  statusAfter: BookingStatus;
}

export interface TodayScheduleItem {
  time: string;
  member: string;
  type: BookingType;
  ptOrClass: string;
  location: string;
  status: 'COMPLETED' | 'UPCOMING' | 'IN_PROGRESS';
}

export interface RecentBookingRow {
  id: string;
  member: string;
  memberCode: string;
  type: BookingType;
  ptOrClass: string;
  datetime: string;
  status: BookingStatus;
  createdBy: string;
}

export interface BookingConflict {
  member: string;
  memberCode: string;
  issue: string;
  severity: 'warning' | 'error';
  action: string;
}

// ─── KPI ───────────────────────────────────────────────────────────────────────

export const bookingKpis = {
  totalToday: 24,
  pt1on1Today: 12,
  groupClassToday: 8,
  pendingConfirmation: 4,
  conflictsToHandle: 2,
};

// ─── Selected member ────────────────────────────────────────────────────────────

export const selectedMember: BookingMember = {
  id: 'MEM-001',
  name: 'Nguyễn Văn An',
  code: 'FC-000123',
  phone: '0988 123 456',
  status: 'ACTIVE',
  currentPackage: 'Premium 12 Tháng',
  assignedPT: 'Trần Minh Tuấn',
  debt: 0,
  lastCheckin: 'Hôm nay 07:42',
};

// ─── Entitlements ───────────────────────────────────────────────────────────────

export const memberEntitlements: BookingEntitlement[] = [
  {
    type: 'PT_SESSION',
    label: 'Buổi PT cá nhân',
    used: 8,
    total: 12,
    remaining: 4,
    unit: 'buổi',
    remainingDisplay: '4/12 buổi còn lại',
  },
  {
    type: 'GROUP_CLASS',
    label: 'Lớp nhóm',
    used: 12,
    total: 20,
    remaining: 8,
    unit: 'lượt',
    remainingDisplay: '8/20 lượt còn lại',
  },
  {
    type: 'GYM_ACCESS',
    label: 'Truy cập phòng gym',
    used: 166,
    total: 365,
    remaining: 199,
    unit: 'ngày',
    remainingDisplay: 'còn 199 ngày',
  },
  {
    type: 'BODY_METRICS',
    label: 'Đo chỉ số cơ thể',
    used: 2,
    total: 4,
    remaining: 2,
    unit: 'lần',
    remainingDisplay: '2/4 lần còn lại',
  },
];

// ─── Validation rules ───────────────────────────────────────────────────────────

export const ptValidationRules: BookingValidationRule[] = [
  { key: 'member_active', label: 'Hội viên đang hoạt động', pass: true },
  { key: 'no_debt', label: 'Không có công nợ', pass: true },
  { key: 'gym_access', label: 'Quyền vào phòng tập còn hiệu lực', pass: true },
  { key: 'pt_session', label: 'Còn buổi tập với PT', pass: true, note: '4 buổi còn lại' },
  { key: 'pt_available', label: 'PT còn lịch trống', pass: true, note: 'Trần Minh Tuấn — 18:00 trống' },
  { key: 'no_conflict', label: 'Không trùng lịch hội viên', pass: true },
  { key: 'capacity', label: 'Không vượt sức chứa', pass: true },
];

export const groupValidationRules: BookingValidationRule[] = [
  { key: 'member_active', label: 'Hội viên đang hoạt động', pass: true },
  { key: 'no_debt', label: 'Không có công nợ', pass: true },
  { key: 'gym_access', label: 'Quyền vào phòng tập còn hiệu lực', pass: true },
  { key: 'group_class', label: 'Còn lượt lớp nhóm', pass: true, note: '8 lượt còn lại' },
  { key: 'class_available', label: 'Lớp còn chỗ', pass: true, note: '12/20 đã đăng ký' },
  { key: 'no_conflict', label: 'Không trùng lịch hội viên', pass: true },
];

// ─── PT options ─────────────────────────────────────────────────────────────────

export const ptOptions = ['Trần Minh Tuấn', 'Lê Quốc PT', 'Phạm Gia Bảo'];

export const ptTimeSlots = [
  '08:00–09:00',
  '10:00–11:00',
  '14:00–15:00',
  '18:00–19:00',
];

export const ptRooms = ['Phòng PT A', 'Phòng PT B'];

export const ptGoals = ['Tăng cơ', 'Giảm cân', 'Yoga & linh hoạt', 'Phục hồi'];

// ─── Group class options ────────────────────────────────────────────────────────

export interface GroupClassOption {
  name: string;
  enrolled: number;
  capacity: number;
  defaultTime: string;
}

export const groupClassOptions: GroupClassOption[] = [
  { name: 'Yoga buổi sáng', enrolled: 12, capacity: 20, defaultTime: '07:00–08:00' },
  { name: 'Group Fit 30', enrolled: 18, capacity: 20, defaultTime: '09:00–09:30' },
  { name: 'HIIT cơ bản', enrolled: 15, capacity: 20, defaultTime: '19:00–20:00' },
  { name: 'Mobility Recovery', enrolled: 8, capacity: 15, defaultTime: '17:00–18:00' },
];

export const groupStudios = ['Studio 1', 'Studio 2'];

// ─── Today schedule ─────────────────────────────────────────────────────────────

export const todaySchedule: TodayScheduleItem[] = [
  {
    time: '08:00',
    member: 'Nguyễn Văn An',
    type: 'PT_1ON1',
    ptOrClass: 'Trần Minh Tuấn',
    location: 'Phòng PT A',
    status: 'COMPLETED',
  },
  {
    time: '10:00',
    member: 'Trần Minh Khang',
    type: 'PT_1ON1',
    ptOrClass: 'Lê Quốc PT',
    location: 'Phòng PT B',
    status: 'UPCOMING',
  },
  {
    time: '14:00',
    member: 'Yoga buổi chiều',
    type: 'GROUP_CLASS',
    ptOrClass: 'Phạm Gia Bảo',
    location: 'Studio 1',
    status: 'UPCOMING',
  },
  {
    time: '18:00',
    member: 'Lê Thị Bình',
    type: 'PT_1ON1',
    ptOrClass: 'Phạm Gia Bảo',
    location: 'Phòng PT A',
    status: 'UPCOMING',
  },
];

// ─── Recent bookings ────────────────────────────────────────────────────────────

export const recentBookings: RecentBookingRow[] = [
  {
    id: 'BK-24051201',
    member: 'Nguyễn Văn An',
    memberCode: 'FC-000123',
    type: 'PT_1ON1',
    ptOrClass: 'Trần Minh Tuấn',
    datetime: '17/05/2025 18:00',
    status: 'BOOKED',
    createdBy: 'Nguyễn Hà Anh',
  },
  {
    id: 'BK-24051202',
    member: 'Trần Minh Khang',
    memberCode: 'FC-000128',
    type: 'PT_1ON1',
    ptOrClass: 'Lê Quốc PT',
    datetime: '17/05/2025 10:00',
    status: 'COMPLETED',
    createdBy: 'Nguyễn Hà Anh',
  },
  {
    id: 'BK-24051203',
    member: 'Lê Thị Bình',
    memberCode: 'FC-000131',
    type: 'GROUP_CLASS',
    ptOrClass: 'Yoga buổi sáng',
    datetime: '18/05/2025 07:00',
    status: 'BOOKED',
    createdBy: 'Nguyễn Hà Anh',
  },
  {
    id: 'BK-24051204',
    member: 'Phạm Minh Châu',
    memberCode: 'FC-000124',
    type: 'PT_1ON1',
    ptOrClass: 'Trần Minh Tuấn',
    datetime: '16/05/2025 18:00',
    status: 'CANCELLED',
    createdBy: 'Nguyễn Thị Hường',
  },
  {
    id: 'BK-24051205',
    member: 'Võ Thanh Tùng',
    memberCode: 'FC-000132',
    type: 'GROUP_CLASS',
    ptOrClass: 'HIIT cơ bản',
    datetime: '19/05/2025 19:00',
    status: 'WAITLIST',
    createdBy: 'Nguyễn Hà Anh',
  },
];

// ─── Conflicts ──────────────────────────────────────────────────────────────────

export const bookingConflicts: BookingConflict[] = [
  {
    member: 'Phạm Minh Châu',
    memberCode: 'FC-000124',
    issue: 'PT 18:00 bị trùng lịch lớp nhóm',
    severity: 'error',
    action: 'Chọn khung giờ khác',
  },
  {
    member: 'Võ Thanh Tùng',
    memberCode: 'FC-000132',
    issue: 'Lớp HIIT đã đầy, đang vào waitlist',
    severity: 'warning',
    action: 'Xem waitlist',
  },
  {
    member: 'Hoàng Đức Duy',
    memberCode: 'FC-000127',
    issue: 'Không thể đặt do công nợ 1.450.000đ',
    severity: 'error',
    action: 'Xử lý công nợ',
  },
];

// ─── Status helpers ─────────────────────────────────────────────────────────────

export const bookingStatusLabel: Record<BookingStatus, string> = {
  BOOKED: 'Đã đặt',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã hủy',
  NO_SHOW: 'Vắng mặt',
  WAITLIST: 'Chờ chỗ',
};

export const bookingStatusTone: Record<BookingStatus, 'blue' | 'green' | 'red' | 'amber' | 'slate'> = {
  BOOKED: 'blue',
  COMPLETED: 'green',
  CANCELLED: 'slate',
  NO_SHOW: 'red',
  WAITLIST: 'amber',
};

export const bookingTypeLabel: Record<BookingType, string> = {
  PT_1ON1: 'PT 1-1',
  GROUP_CLASS: 'Lớp nhóm',
};

export const scheduleStatusLabel: Record<TodayScheduleItem['status'], string> = {
  COMPLETED: 'Hoàn tất',
  UPCOMING: 'Sắp tới',
  IN_PROGRESS: 'Đang diễn ra',
};

// ─── Business rules ─────────────────────────────────────────────────────────────

export const bookingBusinessRules: string[] = [
  'Booking không trừ quyền lợi ngay khi tạo.',
  'Buổi tập với PT chỉ được ghi nhận khi buổi tập hoàn tất.',
  'Lớp nhóm chỉ được ghi nhận khi buổi học hoàn tất.',
  'Lễ tân không chỉnh trực tiếp quyền lợi còn lại.',
  'Nếu lớp đã đầy, lễ tân có thể đưa hội viên vào danh sách chờ.',
  'Hội viên có công nợ hoặc bị đóng băng thì không cho đặt lịch.',
  'Hủy lịch cần lưu lý do và có thể hoàn lại quyền lợi nếu đã trừ.',
  'Mọi thao tác tạo/sửa/hủy lịch đều được lưu vào nhật ký hệ thống.',
];
