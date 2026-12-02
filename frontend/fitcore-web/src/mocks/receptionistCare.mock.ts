// Mock data — Receptionist Care Page

// ─── Types ────────────────────────────────────────────────────────────────────

export type ReceptionistCareStatus = 'NEW' | 'IN_PROGRESS' | 'WAITING' | 'DONE';
export type ReceptionistCareType = 'DEBT' | 'QR' | 'RENEWAL' | 'SCHEDULE' | 'PACKAGE';
export type ReceptionistCarePriority = 'NORMAL' | 'HIGH' | 'URGENT';

export interface ReceptionistCareTicket {
  id: string;
  memberName: string;
  memberCode: string;
  phone: string;
  type: ReceptionistCareType;
  reason: string;
  status: ReceptionistCareStatus;
  priority: ReceptionistCarePriority;
  deadline: string;
  assignedTo: string;
}

export interface ReceptionistCareDetail {
  id: string;
  memberName: string;
  memberCode: string;
  phone: string;
  packageName: string;
  memberStatus: string;
  debt: number;
  lastCheckin: string;
  type: ReceptionistCareType;
  reason: string;
  status: ReceptionistCareStatus;
  priority: ReceptionistCarePriority;
  deadline: string;
  assignedTo: string;
  source: string;
}

export interface ReceptionistCareScript {
  type: ReceptionistCareType;
  steps: string[];
}

export interface ReceptionistCareTask {
  id: string;
  action: string;
  memberName: string;
  memberCode: string;
  deadline: string;
  type: ReceptionistCareType;
}

export interface ReceptionistCareLog {
  time: string;
  actor: string;
  action: string;
  memberName: string;
}

// ─── KPIs ─────────────────────────────────────────────────────────────────────

export const careKpis = [
  { id: 'open',      label: 'Ticket đang mở',      value: '18', helper: 'Cần xử lý',          tone: 'blue'   as const },
  { id: 'call',      label: 'Cần gọi hôm nay',     value: '7',  helper: 'Gọi trước cuối ngày', tone: 'amber'  as const },
  { id: 'expiring',  label: 'Sắp hết hạn',          value: '24', helper: 'Trong 7 ngày tới',   tone: 'red'    as const },
  { id: 'qr',        label: 'QR lỗi cần hỗ trợ',   value: '5',  helper: 'Lỗi nhiều lần',       tone: 'purple' as const },
  { id: 'done',      label: 'Đã xử lý hôm nay',    value: '12', helper: 'Ticket hoàn tất',     tone: 'green'  as const },
];

// ─── Ticket rows ──────────────────────────────────────────────────────────────

export const careTickets: ReceptionistCareTicket[] = [
  {
    id: 'RC-24051201',
    memberName: 'Hoàng Đức Duy',
    memberCode: 'FC-000127',
    phone: '0901234507',
    type: 'DEBT',
    reason: 'Chưa thanh toán 1.450.000đ',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    deadline: 'Hôm nay 17:00',
    assignedTo: 'Nguyễn Hà Anh',
  },
  {
    id: 'RC-24051202',
    memberName: 'Lê Quang Huy',
    memberCode: 'FC-000125',
    phone: '0901234503',
    type: 'QR',
    reason: 'QR hết hạn nhiều lần',
    status: 'NEW',
    priority: 'NORMAL',
    deadline: 'Hôm nay 18:00',
    assignedTo: 'Nguyễn Hà Anh',
  },
  {
    id: 'RC-24051203',
    memberName: 'Lê Tuấn Anh',
    memberCode: 'FC-000130',
    phone: '0901234510',
    type: 'RENEWAL',
    reason: 'Gói hết hạn trong 3 ngày',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    deadline: 'Hôm nay 16:00',
    assignedTo: 'Nguyễn Hà Anh',
  },
  {
    id: 'RC-24051204',
    memberName: 'Trần Minh Khang',
    memberCode: 'FC-000124',
    phone: '0901234502',
    type: 'SCHEDULE',
    reason: 'Cần đổi lịch PT',
    status: 'WAITING',
    priority: 'NORMAL',
    deadline: 'Ngày mai',
    assignedTo: 'Nguyễn Thị Hường',
  },
  {
    id: 'RC-24051205',
    memberName: 'Phạm Minh Châu',
    memberCode: 'FC-000126',
    phone: '0901234506',
    type: 'PACKAGE',
    reason: 'Hỏi về số buổi PT còn lại',
    status: 'DONE',
    priority: 'NORMAL',
    deadline: 'Hoàn tất',
    assignedTo: 'Nguyễn Hà Anh',
  },
];

// ─── Ticket details ────────────────────────────────────────────────────────────

export const careDetails: Record<string, ReceptionistCareDetail> = {
  'RC-24051201': {
    id: 'RC-24051201',
    memberName: 'Hoàng Đức Duy',
    memberCode: 'FC-000127',
    phone: '0901234507',
    packageName: 'Gold 12 Tháng',
    memberStatus: 'DEBT',
    debt: 1450000,
    lastCheckin: '3 ngày trước',
    type: 'DEBT',
    reason: 'Chưa thanh toán 1.450.000đ',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    deadline: 'Hôm nay 17:00',
    assignedTo: 'Nguyễn Hà Anh',
    source: 'Tại quầy',
  },
  'RC-24051202': {
    id: 'RC-24051202',
    memberName: 'Lê Quang Huy',
    memberCode: 'FC-000125',
    phone: '0901234503',
    packageName: 'Elite 12 Tháng',
    memberStatus: 'ACTIVE',
    debt: 0,
    lastCheckin: 'Hôm nay 19:15',
    type: 'QR',
    reason: 'QR hết hạn nhiều lần — 3 lần trong tuần',
    status: 'NEW',
    priority: 'NORMAL',
    deadline: 'Hôm nay 18:00',
    assignedTo: 'Nguyễn Hà Anh',
    source: 'Hệ thống',
  },
  'RC-24051203': {
    id: 'RC-24051203',
    memberName: 'Lê Tuấn Anh',
    memberCode: 'FC-000130',
    phone: '0901234510',
    packageName: 'Gold 6 Tháng',
    memberStatus: 'ACTIVE',
    debt: 0,
    lastCheckin: 'Hôm qua 08:10',
    type: 'RENEWAL',
    reason: 'Gói hết hạn trong 3 ngày',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    deadline: 'Hôm nay 16:00',
    assignedTo: 'Nguyễn Hà Anh',
    source: 'Hệ thống',
  },
  'RC-24051204': {
    id: 'RC-24051204',
    memberName: 'Trần Minh Khang',
    memberCode: 'FC-000124',
    phone: '0901234502',
    packageName: 'Pro 6 Tháng',
    memberStatus: 'ACTIVE',
    debt: 0,
    lastCheckin: '2 ngày trước',
    type: 'SCHEDULE',
    reason: 'Cần đổi lịch PT — PT báo bận',
    status: 'WAITING',
    priority: 'NORMAL',
    deadline: 'Ngày mai',
    assignedTo: 'Nguyễn Thị Hường',
    source: 'Member Support',
  },
  'RC-24051205': {
    id: 'RC-24051205',
    memberName: 'Phạm Minh Châu',
    memberCode: 'FC-000126',
    phone: '0901234506',
    packageName: 'Silver 3 Tháng',
    memberStatus: 'EXPIRED',
    debt: 0,
    lastCheckin: '15/04/2025',
    type: 'PACKAGE',
    reason: 'Hỏi về số buổi PT còn lại',
    status: 'DONE',
    priority: 'NORMAL',
    deadline: 'Hoàn tất',
    assignedTo: 'Nguyễn Hà Anh',
    source: 'Tại quầy',
  },
};

// ─── Care scripts ──────────────────────────────────────────────────────────────

export const careScripts: Record<ReceptionistCareType, ReceptionistCareScript> = {
  DEBT: {
    type: 'DEBT',
    steps: [
      'Gọi nhắc thanh toán — báo số tiền cụ thể.',
      'Gửi thông tin tài khoản chuyển khoản nếu cần.',
      'Ghi nhận hẹn thanh toán theo lời hội viên.',
      'Nếu hội viên không phản hồi, chuyển Quản lý xử lý.',
    ],
  },
  QR: {
    type: 'QR',
    steps: [
      'Hướng dẫn hội viên làm mới mã QR trong app.',
      'Kiểm tra xem app member đã cập nhật chưa.',
      'Thử dùng mã hội viên check-in thủ công.',
      'Tạo ghi chú nếu lỗi lặp lại nhiều lần.',
    ],
  },
  RENEWAL: {
    type: 'RENEWAL',
    steps: [
      'Gọi nhắc gói sắp hết hạn — thông báo ngày hết hạn cụ thể.',
      'Tư vấn gói phù hợp với nhu cầu hội viên.',
      'Chuyển sang màn Bán/gia hạn gói nếu hội viên đồng ý.',
      'Ghi lại kết quả cuộc gọi vào care log.',
    ],
  },
  SCHEDULE: {
    type: 'SCHEDULE',
    steps: [
      'Kiểm tra lịch PT còn trống trong màn Đặt lịch.',
      'Đề xuất 2–3 khung giờ thay thế phù hợp.',
      'Chuyển sang màn Đặt lịch nếu hội viên đồng ý.',
      'Ghi chú yêu cầu đặc biệt nếu có.',
    ],
  },
  PACKAGE: {
    type: 'PACKAGE',
    steps: [
      'Kiểm tra quyền lợi còn lại trong màn Hội viên.',
      'Giải thích lịch sử sử dụng quyền lợi.',
      'Nếu hội viên tranh chấp số liệu, chuyển Quản lý xử lý.',
      'Ghi chú nội dung đã giải thích vào care log.',
    ],
  },
};

// ─── Today tasks ──────────────────────────────────────────────────────────────

export const careTasks: ReceptionistCareTask[] = [
  { id: 'TASK-001', action: 'Gọi nhắc thanh toán',    memberName: 'Hoàng Đức Duy',  memberCode: 'FC-000127', deadline: 'Trước 17:00', type: 'DEBT'     },
  { id: 'TASK-002', action: 'Nhắc gia hạn gói',       memberName: 'Lê Tuấn Anh',    memberCode: 'FC-000130', deadline: 'Trước 16:00', type: 'RENEWAL'  },
  { id: 'TASK-003', action: 'Hỗ trợ làm mới QR',      memberName: 'Lê Quang Huy',   memberCode: 'FC-000125', deadline: 'Trước 18:00', type: 'QR'       },
  { id: 'TASK-004', action: 'Gọi lại đổi lịch PT',    memberName: 'Trần Minh Khang', memberCode: 'FC-000124', deadline: 'Ngày mai',   type: 'SCHEDULE' },
];

// ─── Quick care members ────────────────────────────────────────────────────────

export const expiringCareMembers = [
  { name: 'Lê Tuấn Anh',     code: 'FC-000130', daysLeft: 3 },
  { name: 'Đặng Thùy Linh',  code: 'FC-000131', daysLeft: 5 },
  { name: 'Ngô Quốc Bảo',    code: 'FC-000132', daysLeft: 7 },
];

export const debtCareMembers = [
  { name: 'Hoàng Đức Duy',   code: 'FC-000127', amount: 1450000 },
  { name: 'Nguyễn Thị Mai',  code: 'FC-000133', amount: 850000  },
];

export const qrCareMembers = [
  { name: 'Lê Quang Huy',    code: 'FC-000125', errorCount: 3, reason: 'QR hết hạn'       },
  { name: 'Nguyễn Hà Anh',   code: 'FC-000135', errorCount: 2, reason: 'Trùng check-in' },
];

// ─── Care log ─────────────────────────────────────────────────────────────────

export const careLogs: ReceptionistCareLog[] = [
  { time: '09:10', actor: 'Nguyễn Hà Anh',     action: 'Gọi Hoàng Đức Duy — không nghe máy',            memberName: 'Hoàng Đức Duy'   },
  { time: '08:55', actor: 'Nguyễn Hà Anh',     action: 'Hỗ trợ Lê Quang Huy làm mới QR',               memberName: 'Lê Quang Huy'    },
  { time: '08:40', actor: 'Nguyễn Thị Hường',  action: 'Tạo ticket đổi lịch cho Trần Minh Khang',       memberName: 'Trần Minh Khang' },
  { time: '08:15', actor: 'Hệ thống',           action: 'Tự động tạo nhắc gia hạn cho Lê Tuấn Anh',     memberName: 'Lê Tuấn Anh'    },
];

// ─── Business rules ────────────────────────────────────────────────────────────

export const careBusinessRules: string[] = [
  'Lễ tân chỉ xử lý ticket được phân công hoặc ticket phát sinh tại quầy.',
  'Lễ tân không chỉnh trực tiếp quyền lợi còn lại.',
  'Công nợ, frozen, expired có thể ảnh hưởng check-in/đặt lịch.',
  'Ticket cần quản lý duyệt phải đánh dấu "Cần quản lý xử lý".',
  'Ticket liên quan lịch PT có thể chuyển sang màn Đặt lịch.',
  'Mọi cập nhật chăm sóc nên ghi CareLog/AuditLog sau này.',
];

// ─── Status / type / priority helpers ─────────────────────────────────────────

export const careStatusLabel: Record<ReceptionistCareStatus, string> = {
  NEW:         'Mới',
  IN_PROGRESS: 'Đang xử lý',
  WAITING:     'Chờ phản hồi',
  DONE:        'Đã xử lý',
};

export const careStatusTone: Record<ReceptionistCareStatus, 'blue' | 'amber' | 'purple' | 'green'> = {
  NEW:         'blue',
  IN_PROGRESS: 'amber',
  WAITING:     'purple',
  DONE:        'green',
};

export const careTypeLabel: Record<ReceptionistCareType, string> = {
  DEBT:     'Công nợ',
  QR:       'QR check-in',
  RENEWAL:  'Gia hạn',
  SCHEDULE: 'Lịch tập',
  PACKAGE:  'Hỗ trợ gói',
};

export const careTypeTone: Record<ReceptionistCareType, 'red' | 'orange' | 'amber' | 'blue' | 'slate'> = {
  DEBT:     'red',
  QR:       'orange',
  RENEWAL:  'amber',
  SCHEDULE: 'blue',
  PACKAGE:  'slate',
};

export const carePriorityLabel: Record<ReceptionistCarePriority, string> = {
  NORMAL: 'Thường',
  HIGH:   'Cao',
  URGENT: 'Khẩn',
};

export const carePriorityTone: Record<ReceptionistCarePriority, 'slate' | 'amber' | 'red'> = {
  NORMAL: 'slate',
  HIGH:   'amber',
  URGENT: 'red',
};
