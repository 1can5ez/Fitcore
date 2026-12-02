// Mock data — PT Schedule & Students

export type PTSessionStatus = 'UPCOMING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW' | 'WAITLIST_AVAILABLE';
export type PTSessionType = 'PT_1ON1' | 'GROUP_CLASS';
export type PTStudentAlertType = 'LOW_ATTENDANCE' | 'PT_NEARLY_EXHAUSTED' | 'NEEDS_PLAN_UPDATE' | 'NO_METRICS';

export interface PTScheduleItem {
  id: string;
  time: string;
  type: PTSessionType;
  memberOrClass: string;
  memberCode?: string;
  room: string;
  status: PTSessionStatus;
  goal?: string;
  enrolledCount?: number;
  capacity?: number;
  waitlistCount?: number;
  bookingId: string;
}

export interface ClassMemberRow {
  name: string;
  memberCode: string;
  status: 'CHECKED_IN' | 'BOOKED' | 'NO_SHOW_RISK';
}

export interface PTStudentRow {
  id: string;
  name: string;
  code: string;
  phone: string;
  goal: string;
  ptSessionsLeft: number;
  lastCheckin: string;
  progress: number;
  alertType?: PTStudentAlertType;
}

export interface BodyMetricSnapshot {
  studentId: string;
  weight: number;
  bodyFat: number;
  muscleMass: number;
  bmi: number;
  measuredAt: string;
}

export interface TrainingPlan {
  name: string;
  currentWeek: number;
  totalWeeks: number;
  sessionsPerWeek: number;
  note: string;
}

export interface PTTask {
  id: string;
  label: string;
  studentName: string;
  type: 'SESSION_RECORD' | 'PLAN_UPDATE' | 'CALL' | 'METRICS';
  urgent: boolean;
}

export interface PTStudentAlert {
  studentId: string;
  studentName: string;
  code: string;
  alertType: PTStudentAlertType;
  message: string;
}

// ─── KPIs: Schedule ─────────────────────────────────────────────────────────────

export const scheduleKpis = {
  todayTotal: 4,
  pt1on1: 3,
  groupClass: 1,
  completed: 1,
  needsRecord: 3,
};

// ─── KPIs: Students ─────────────────────────────────────────────────────────────

export const studentsKpis = {
  totalStudents: 5,
  ptSessionsLeft: 21,
  needsPlanUpdate: 2,
  lowAttendance: 2,
  newMetricsThisWeek: 4,
};

// ─── Schedule items ──────────────────────────────────────────────────────────────

export const scheduleItems: PTScheduleItem[] = [
  {
    id: 'SCH-001',
    time: '08:00',
    type: 'PT_1ON1',
    memberOrClass: 'Nguyễn Văn An',
    memberCode: 'FC-000123',
    room: 'Phòng PT A',
    status: 'COMPLETED',
    goal: 'Tăng cơ',
    bookingId: 'BK-24051201',
  },
  {
    id: 'SCH-002',
    time: '10:00',
    type: 'PT_1ON1',
    memberOrClass: 'Trần Minh Khang',
    memberCode: 'FC-000124',
    room: 'Phòng PT B',
    status: 'UPCOMING',
    goal: 'Giảm cân',
    bookingId: 'BK-24051202',
  },
  {
    id: 'SCH-003',
    time: '14:00',
    type: 'GROUP_CLASS',
    memberOrClass: 'Yoga buổi chiều',
    room: 'Studio 1',
    status: 'UPCOMING',
    enrolledCount: 12,
    capacity: 20,
    waitlistCount: 0,
    bookingId: 'GRP-24051401',
  },
  {
    id: 'SCH-004',
    time: '18:00',
    type: 'PT_1ON1',
    memberOrClass: 'Lê Thị Bình',
    memberCode: 'FC-000125',
    room: 'Phòng PT A',
    status: 'UPCOMING',
    goal: 'Yoga & linh hoạt',
    bookingId: 'BK-24051204',
  },
  {
    id: 'SCH-005',
    time: '19:00',
    type: 'GROUP_CLASS',
    memberOrClass: 'Group Fit 30',
    room: 'Studio 2',
    status: 'WAITLIST_AVAILABLE',
    enrolledCount: 20,
    capacity: 20,
    waitlistCount: 3,
    bookingId: 'GRP-24051901',
  },
];

// ─── Class member lists ──────────────────────────────────────────────────────────

export const classMembersYoga: ClassMemberRow[] = [
  { name: 'Nguyễn Hà Anh', memberCode: 'FC-000130', status: 'CHECKED_IN' },
  { name: 'Võ Thanh Tùng', memberCode: 'FC-000132', status: 'BOOKED' },
  { name: 'Lê Thị Bình', memberCode: 'FC-000125', status: 'BOOKED' },
  { name: 'Phạm Minh Đức', memberCode: 'FC-000126', status: 'NO_SHOW_RISK' },
];

// ─── Today's tasks ───────────────────────────────────────────────────────────────

export const ptTasks: PTTask[] = [
  {
    id: 'TASK-001',
    label: 'Ghi nhận buổi tập 10:00',
    studentName: 'Trần Minh Khang',
    type: 'SESSION_RECORD',
    urgent: true,
  },
  {
    id: 'TASK-002',
    label: 'Cập nhật lộ trình tuần 7/12',
    studentName: 'Nguyễn Văn An',
    type: 'PLAN_UPDATE',
    urgent: false,
  },
  {
    id: 'TASK-003',
    label: 'Gọi vì PT gần hết (1 buổi còn lại)',
    studentName: 'Hoàng Thị Lan',
    type: 'CALL',
    urgent: true,
  },
  {
    id: 'TASK-004',
    label: 'Nhập chỉ số cơ thể mới',
    studentName: 'Phạm Minh Đức',
    type: 'METRICS',
    urgent: false,
  },
];

// ─── Business rules: schedule ────────────────────────────────────────────────────

export const scheduleBusinessRules: string[] = [
  'PT chỉ xem lịch được phân công bởi lễ tân hoặc hệ thống.',
  'PT ghi nhận kết quả buổi tập nhưng không chỉnh trực tiếp quyền lợi.',
  'PT_SESSION chỉ trừ khi buổi PT hoàn tất và được hệ thống xác nhận.',
  'GROUP_CLASS chỉ trừ khi học viên check-in hoặc tham gia lớp hợp lệ.',
  'Hủy/no-show phải ghi lý do để AuditLog và hỗ trợ Churn Care.',
  'Ghi chú PT giúp cập nhật lộ trình và phát hiện học viên cần chăm sóc.',
];

// ─── Students ────────────────────────────────────────────────────────────────────

export const ptStudents: PTStudentRow[] = [
  {
    id: 'STU-001',
    name: 'Nguyễn Văn An',
    code: 'FC-000123',
    phone: '0988 123 456',
    goal: 'Tăng cơ',
    ptSessionsLeft: 4,
    lastCheckin: '14/05/2025',
    progress: 50,
    alertType: undefined,
  },
  {
    id: 'STU-002',
    name: 'Trần Minh Khang',
    code: 'FC-000124',
    phone: '0977 234 567',
    goal: 'Giảm cân',
    ptSessionsLeft: 6,
    lastCheckin: '10/05/2025',
    progress: 35,
    alertType: 'LOW_ATTENDANCE',
  },
  {
    id: 'STU-003',
    name: 'Lê Thị Bình',
    code: 'FC-000125',
    phone: '0966 345 678',
    goal: 'Yoga & linh hoạt',
    ptSessionsLeft: 2,
    lastCheckin: '13/05/2025',
    progress: 70,
    alertType: undefined,
  },
  {
    id: 'STU-004',
    name: 'Phạm Minh Đức',
    code: 'FC-000126',
    phone: '0955 456 789',
    goal: 'Tăng cơ',
    ptSessionsLeft: 8,
    lastCheckin: '12/05/2025',
    progress: 45,
    alertType: undefined,
  },
  {
    id: 'STU-005',
    name: 'Hoàng Thị Lan',
    code: 'FC-000127',
    phone: '0944 567 890',
    goal: 'Giảm cân',
    ptSessionsLeft: 1,
    lastCheckin: '05/05/2025',
    progress: 30,
    alertType: 'PT_NEARLY_EXHAUSTED',
  },
];

// ─── Student body metrics ────────────────────────────────────────────────────────

export const bodyMetrics: BodyMetricSnapshot[] = [
  { studentId: 'STU-001', weight: 72.5, bodyFat: 18.2, muscleMass: 54.3, bmi: 22.1, measuredAt: '12/05/2025' },
  { studentId: 'STU-002', weight: 85.0, bodyFat: 24.5, muscleMass: 58.1, bmi: 26.3, measuredAt: '10/05/2025' },
  { studentId: 'STU-003', weight: 55.0, bodyFat: 22.1, muscleMass: 38.5, bmi: 20.8, measuredAt: '13/05/2025' },
  { studentId: 'STU-004', weight: 79.0, bodyFat: 20.3, muscleMass: 57.2, bmi: 24.4, measuredAt: '09/05/2025' },
  { studentId: 'STU-005', weight: 62.0, bodyFat: 28.0, muscleMass: 40.1, bmi: 24.1, measuredAt: '02/05/2025' },
];

// ─── Training plans (by student) ─────────────────────────────────────────────────

export const trainingPlans: Record<string, TrainingPlan> = {
  'STU-001': { name: 'Tăng cơ — Giai đoạn 2', currentWeek: 6, totalWeeks: 12, sessionsPerWeek: 4, note: 'Cần tăng tạ bài Bench Press lên 5kg tuần tới.' },
  'STU-002': { name: 'Giảm cân — Giai đoạn 1', currentWeek: 4, totalWeeks: 8, sessionsPerWeek: 3, note: 'Cần tăng cardio, giảm cheat meal.' },
  'STU-003': { name: 'Yoga nâng cao — Giai đoạn 1', currentWeek: 9, totalWeeks: 12, sessionsPerWeek: 2, note: 'Tiến triển tốt, sắp chuyển sang cấp độ tiếp theo.' },
  'STU-004': { name: 'Tăng cơ — Giai đoạn 1', currentWeek: 3, totalWeeks: 12, sessionsPerWeek: 4, note: 'Kỹ thuật squat cần cải thiện.' },
  'STU-005': { name: 'Giảm cân — Giai đoạn 1', currentWeek: 7, totalWeeks: 8, sessionsPerWeek: 3, note: 'Buổi PT gần hết — cần tư vấn gia hạn.' },
};

// ─── Upcoming PT sessions per student ────────────────────────────────────────────

export const upcomingSessions: Record<string, { datetime: string; room: string; status: string }[]> = {
  'STU-001': [{ datetime: '17/05/2025 18:00', room: 'Phòng PT A', status: 'BOOKED' }],
  'STU-002': [{ datetime: '17/05/2025 10:00', room: 'Phòng PT B', status: 'BOOKED' }],
  'STU-003': [{ datetime: '17/05/2025 18:00', room: 'Phòng PT A', status: 'BOOKED' }],
  'STU-004': [{ datetime: '19/05/2025 08:00', room: 'Phòng PT B', status: 'BOOKED' }],
  'STU-005': [],
};

// ─── Student alerts ──────────────────────────────────────────────────────────────

export const studentAlerts: PTStudentAlert[] = [
  {
    studentId: 'STU-002',
    studentName: 'Trần Minh Khang',
    code: 'FC-000124',
    alertType: 'LOW_ATTENDANCE',
    message: 'Ít đến phòng 14 ngày',
  },
  {
    studentId: 'STU-005',
    studentName: 'Hoàng Thị Lan',
    code: 'FC-000127',
    alertType: 'PT_NEARLY_EXHAUSTED',
    message: 'PT còn 1 buổi — cần tư vấn gia hạn',
  },
  {
    studentId: 'STU-001',
    studentName: 'Nguyễn Văn An',
    code: 'FC-000123',
    alertType: 'NEEDS_PLAN_UPDATE',
    message: 'Cần cập nhật lộ trình giai đoạn tiếp theo',
  },
];

// ─── Business rules: students ────────────────────────────────────────────────────

export const studentsBusinessRules: string[] = [
  'PT chỉ xem học viên được phân công (assigned_pt = current PT).',
  'PT không xem doanh thu, công nợ toàn hệ thống hoặc đối soát ca.',
  'PT có thể ghi nhận buổi tập, cập nhật lộ trình và chỉ số cơ thể.',
  'Quyền lợi PT_SESSION không chỉnh trực tiếp bởi PT.',
  'Mọi cập nhật quan trọng nên ghi AuditLog/CareLog sau này.',
  'Học viên ít đến phòng hoặc PT gần hết cần chuyển chăm sóc.',
];

// ─── Status/label helpers ────────────────────────────────────────────────────────

export const sessionStatusLabel: Record<PTSessionStatus, string> = {
  UPCOMING: 'Sắp tới',
  IN_PROGRESS: 'Đang diễn ra',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã hủy',
  NO_SHOW: 'Vắng mặt',
  WAITLIST_AVAILABLE: 'Lớp đầy — waitlist',
};

export const sessionStatusTone: Record<PTSessionStatus, string> = {
  UPCOMING: 'bg-blue-100 text-blue-700',
  IN_PROGRESS: 'bg-teal-100 text-teal-700',
  COMPLETED: 'bg-emerald-100 text-emerald-700',
  CANCELLED: 'bg-slate-100 text-slate-500',
  NO_SHOW: 'bg-rose-100 text-rose-700',
  WAITLIST_AVAILABLE: 'bg-amber-100 text-amber-700',
};

export const alertLabel: Record<PTStudentAlertType, string> = {
  LOW_ATTENDANCE: 'Ít đến phòng',
  PT_NEARLY_EXHAUSTED: 'PT gần hết',
  NEEDS_PLAN_UPDATE: 'Cần cập nhật lộ trình',
  NO_METRICS: 'Chưa cập nhật chỉ số',
};

export const alertTone: Record<PTStudentAlertType, string> = {
  LOW_ATTENDANCE: 'bg-amber-100 text-amber-700',
  PT_NEARLY_EXHAUSTED: 'bg-rose-100 text-rose-700',
  NEEDS_PLAN_UPDATE: 'bg-blue-100 text-blue-700',
  NO_METRICS: 'bg-slate-100 text-slate-600',
};

export const classMemberStatusLabel: Record<ClassMemberRow['status'], string> = {
  CHECKED_IN: 'Đã điểm danh',
  BOOKED: 'Đã đặt',
  NO_SHOW_RISK: 'Có nguy cơ vắng',
};
