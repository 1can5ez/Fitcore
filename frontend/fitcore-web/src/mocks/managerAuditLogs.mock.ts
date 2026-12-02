// Mock data — Manager Audit Logs / Nhật ký hệ thống

export type AuditModule =
  | 'AUTH'
  | 'MEMBER'
  | 'PAYMENT'
  | 'ENTITLEMENT'
  | 'ATTENDANCE'
  | 'CARE'
  | 'SHIFT'
  | 'REPORT'
  | 'STAFF';

export type AuditActionType =
  | 'CREATE'
  | 'UPDATE'
  | 'APPROVE'
  | 'REJECT'
  | 'DELETE_ATTEMPT'
  | 'LOGIN'
  | 'LOGOUT'
  | 'EXPORT'
  | 'MANUAL_ADJUSTMENT'
  | 'APPROVE_REFUND'
  | 'CREATE_INVOICE'
  | 'GRANT_FROM_PLAN'
  | 'UPDATE_CARE_TICKET'
  | 'CHECKIN_VALID'
  | 'CHECKIN_REJECTED'
  | 'SUBMIT_SHIFT_CLOSE'
  | 'UPDATE_PERMISSION'
  | 'LOGIN_FAILED'
  | 'MANUAL_ADJUSTMENT_BLOCKED';

export type AuditSeverity = 'INFO' | 'WARNING' | 'HIGH' | 'CRITICAL';
export type AuditResult   = 'Success' | 'Failed' | 'Blocked';
export type ActorRole     = 'MANAGER' | 'RECEPTIONIST' | 'PT' | 'SYSTEM';

export interface AuditDiff {
  field: string;
  before: string;
  after: string;
}

export interface AuditLogRow {
  id: string;
  timestamp: string;
  date: string;
  time: string;
  actorName: string;
  actorRole: ActorRole;
  module: AuditModule;
  action: AuditActionType;
  objectType: string;
  objectId: string;
  objectName: string;
  severity: AuditSeverity;
  result: AuditResult;
  ip: string;
  device: string;
  reason: string;
  note: string;
  reference: string;
  policyTriggered: string;
  diff: AuditDiff[];
  linkedRoutes: { label: string; key: string }[];
}

export interface AuditTimelineItem {
  id: string;
  time: string;
  label: string;
  detail: string;
  severity: AuditSeverity;
  module: AuditModule;
}

export interface AuditModuleStat {
  module: string;
  count: number;
  color: string;
}

export interface AuditAlert {
  id: string;
  title: string;
  detail: string;
  severity: AuditSeverity;
  module: AuditModule;
  suggestion: string;
}

// ─── KPIs ─────────────────────────────────────────────────────────────────────

export const auditKpis = [
  { id: 'today',       label: 'Log hôm nay',              value: '186',  helper: 'Tổng AuditLog trong ngày',          tone: 'blue'   },
  { id: 'manager_act', label: 'Hành động quản lý',         value: '42',   helper: 'Quản lý thực hiện hôm nay',         tone: 'indigo' },
  { id: 'entitlement', label: 'Điều chỉnh quyền lợi',     value: '6',    helper: 'Manual adjustment logs',            tone: 'purple' },
  { id: 'refund',      label: 'Hoàn tiền / Đối soát',      value: '14',   helper: 'Refund + shift close logs',         tone: 'amber'  },
  { id: 'security',    label: 'Cảnh báo bảo mật',          value: '3',    helper: 'Login failed & permission changes', tone: 'red'    },
  { id: 'error',       label: 'Log lỗi cần kiểm tra',     value: '5',    helper: 'CRITICAL / Blocked logs',           tone: 'cyan'   },
] as const;

// ─── AuditLog rows ────────────────────────────────────────────────────────────

export const auditLogRows: AuditLogRow[] = [
  {
    id: 'AL-001',
    timestamp: '12/05/2025 10:12',
    date: '12/05/2025',
    time: '10:12',
    actorName: 'Trần Bảo Ngọc',
    actorRole: 'MANAGER',
    module: 'PAYMENT',
    action: 'APPROVE_REFUND',
    objectType: 'Yêu cầu hoàn tiền',
    objectId: 'REF-24051205',
    objectName: 'Hoàn tiền Gold 6 Tháng — Hội viên FC-000124',
    severity: 'HIGH',
    result: 'Success',
    ip: '192.168.1.10',
    device: 'Chrome / macOS',
    reason: 'Hội viên yêu cầu hoàn tiền do đổi gói',
    note: 'Duyệt hoàn tiền theo maker-checker. Checker: Trần Bảo Ngọc.',
    reference: 'INV-24051101',
    policyTriggered: 'REFUND_APPROVAL_MAKER_CHECKER',
    diff: [
      { field: 'status', before: 'REFUND_PENDING', after: 'REFUND_APPROVED' },
      { field: 'approved_by', before: '—', after: 'Trần Bảo Ngọc' },
      { field: 'approved_at', before: '—', after: '12/05/2025 10:12' },
    ],
    linkedRoutes: [
      { label: 'Xem hóa đơn', key: 'payments' },
      { label: 'Xem Member 360', key: 'members' },
    ],
  },
  {
    id: 'AL-002',
    timestamp: '12/05/2025 09:48',
    date: '12/05/2025',
    time: '09:48',
    actorName: 'Nguyễn Thị Hường',
    actorRole: 'RECEPTIONIST',
    module: 'PAYMENT',
    action: 'CREATE_INVOICE',
    objectType: 'Hóa đơn',
    objectId: 'INV-24051201',
    objectName: 'Gói Premium 12 Tháng — Nguyễn Văn An FC-000123',
    severity: 'INFO',
    result: 'Success',
    ip: '192.168.1.22',
    device: 'Chrome / Windows',
    reason: 'Hội viên đăng ký gói mới',
    note: 'Tạo hóa đơn PAID — đã ghi nhận thanh toán CASH ca sáng.',
    reference: 'SHIFT-A-0512',
    policyTriggered: 'INVOICE_CASH_REQUIRES_OPEN_SHIFT',
    diff: [
      { field: 'status', before: '—', after: 'PAID' },
      { field: 'amount', before: '—', after: '7.200.000đ' },
      { field: 'method', before: '—', after: 'CASH' },
    ],
    linkedRoutes: [
      { label: 'Xem hóa đơn', key: 'payments' },
      { label: 'Xem ca đối soát', key: 'shifts' },
    ],
  },
  {
    id: 'AL-003',
    timestamp: '12/05/2025 09:31',
    date: '12/05/2025',
    time: '09:31',
    actorName: 'Hệ thống',
    actorRole: 'SYSTEM',
    module: 'ENTITLEMENT',
    action: 'GRANT_FROM_PLAN',
    objectType: 'Quyền lợi',
    objectId: 'ENT-001',
    objectName: 'GYM_ACCESS 365 ngày — Nguyễn Văn An FC-000123',
    severity: 'INFO',
    result: 'Success',
    ip: 'system',
    device: 'FitCore Backend',
    reason: 'Invoice PAID trigger auto-grant entitlement',
    note: 'Tự động cấp quyền lợi từ PlanBenefit sau khi invoice PAID.',
    reference: 'INV-24051201',
    policyTriggered: 'AUTO_GRANT_ON_INVOICE_PAID',
    diff: [
      { field: 'status', before: '—', after: 'ACTIVE' },
      { field: 'total', before: '—', after: '365 ngày' },
      { field: 'remaining', before: '—', after: '365 ngày' },
    ],
    linkedRoutes: [
      { label: 'Xem Sổ quyền lợi', key: 'entitlements' },
      { label: 'Xem hóa đơn', key: 'payments' },
    ],
  },
  {
    id: 'AL-004',
    timestamp: '12/05/2025 09:20',
    date: '12/05/2025',
    time: '09:20',
    actorName: 'Lê Hoàng Vy',
    actorRole: 'PT',
    module: 'CARE',
    action: 'UPDATE_CARE_TICKET',
    objectType: 'Care Ticket',
    objectId: 'CT-1024',
    objectName: 'Care ticket — Trần Thị Bích Ngọc FC-000124',
    severity: 'INFO',
    result: 'Success',
    ip: '192.168.1.35',
    device: 'Safari / iOS',
    reason: 'PT cập nhật kết quả follow-up',
    note: 'Đã liên hệ hội viên, hội viên sẽ gia hạn vào tuần tới.',
    reference: 'CARE-FOLLOWUP-0512',
    policyTriggered: 'CARE_TICKET_UPDATE_ALLOWED_FOR_ASSIGNED_PT',
    diff: [
      { field: 'status', before: 'IN_PROGRESS', after: 'IN_PROGRESS' },
      { field: 'result_note', before: '—', after: 'Đã liên hệ — hội viên sẽ gia hạn tuần tới' },
      { field: 'last_updated', before: '—', after: '12/05/2025 09:20' },
    ],
    linkedRoutes: [
      { label: 'Xem CareTicket', key: 'care' },
      { label: 'Xem Member 360', key: 'members' },
    ],
  },
  {
    id: 'AL-005',
    timestamp: '12/05/2025 08:42',
    date: '12/05/2025',
    time: '08:42',
    actorName: 'Trần Thu Lễ Tân',
    actorRole: 'RECEPTIONIST',
    module: 'ATTENDANCE',
    action: 'CHECKIN_VALID',
    objectType: 'Điểm danh',
    objectId: 'ATL-001',
    objectName: 'Check-in hợp lệ — Nguyễn Văn An FC-000123',
    severity: 'INFO',
    result: 'Success',
    ip: '192.168.1.22',
    device: 'Chrome / Windows',
    reason: 'QR hợp lệ, đủ 6 điều kiện',
    note: 'Check-in lúc 08:42, QR token QR-8A2F3C.',
    reference: 'QR-8A2F3C',
    policyTriggered: 'CHECKIN_VALIDATION_CHAIN_6_STEPS',
    diff: [
      { field: 'result', before: 'pending', after: 'VALID' },
      { field: 'checked_at', before: '—', after: '08:42' },
      { field: 'checked_by', before: '—', after: 'Trần Thu Lễ Tân' },
    ],
    linkedRoutes: [
      { label: 'Xem Điểm danh', key: 'attendance' },
      { label: 'Xem Member 360', key: 'members' },
    ],
  },
  {
    id: 'AL-006',
    timestamp: '12/05/2025 08:35',
    date: '12/05/2025',
    time: '08:35',
    actorName: 'Trần Thu Lễ Tân',
    actorRole: 'RECEPTIONIST',
    module: 'ATTENDANCE',
    action: 'CHECKIN_REJECTED',
    objectType: 'Điểm danh',
    objectId: 'ATL-002',
    objectName: 'Check-in từ chối — Hoàng Đức Duy FC-000127',
    severity: 'WARNING',
    result: 'Success',
    ip: '192.168.1.22',
    device: 'Chrome / Windows',
    reason: 'Hội viên có UNPAID invoice',
    note: 'Từ chối do công nợ chưa thanh toán — reject_reason: DEBT.',
    reference: 'INV-UNPAID-0127',
    policyTriggered: 'CHECKIN_REJECT_IF_UNPAID_INVOICE',
    diff: [
      { field: 'result', before: 'pending', after: 'REJECTED' },
      { field: 'reject_reason', before: '—', after: 'DEBT' },
    ],
    linkedRoutes: [
      { label: 'Xem Điểm danh', key: 'attendance' },
      { label: 'Xem hóa đơn', key: 'payments' },
    ],
  },
  {
    id: 'AL-007',
    timestamp: '12/05/2025 08:10',
    date: '12/05/2025',
    time: '08:10',
    actorName: 'Phạm Văn Duy',
    actorRole: 'RECEPTIONIST',
    module: 'SHIFT',
    action: 'SUBMIT_SHIFT_CLOSE',
    objectType: 'Ca trực',
    objectId: 'SHIFT-B-0605',
    objectName: 'Đóng ca B — Phạm Văn Duy 06/05/2025',
    severity: 'WARNING',
    result: 'Success',
    ip: '192.168.1.55',
    device: 'Firefox / Windows',
    reason: 'Kết thúc ca, lệch tiền âm -1.600.000đ',
    note: 'Lệch âm do trả lại hàng — đã nhập lý do, chờ manager duyệt.',
    reference: 'SHIFT-B-0605',
    policyTriggered: 'SHIFT_CLOSE_REQUIRES_REASON_IF_DIFFERENCE',
    diff: [
      { field: 'status', before: 'OPEN', after: 'PENDING_REVIEW' },
      { field: 'difference', before: '—', after: '-1.600.000đ' },
      { field: 'close_reason', before: '—', after: 'Trả lại hàng cho hội viên' },
    ],
    linkedRoutes: [
      { label: 'Xem ca đối soát', key: 'shifts' },
    ],
  },
  {
    id: 'AL-008',
    timestamp: '12/05/2025 07:55',
    date: '12/05/2025',
    time: '07:55',
    actorName: 'Trần Bảo Ngọc',
    actorRole: 'MANAGER',
    module: 'STAFF',
    action: 'UPDATE_PERMISSION',
    objectType: 'Nhân sự',
    objectId: 'EMP-0002',
    objectName: 'Cập nhật quyền — Nguyễn Thị Hường (RECEPTIONIST)',
    severity: 'HIGH',
    result: 'Success',
    ip: '192.168.1.10',
    device: 'Chrome / macOS',
    reason: 'Bổ sung quyền xem báo cáo tài chính',
    note: 'Permission update ngoài giờ hành chính — cần kiểm tra.',
    reference: 'PERMISSION-CHANGE-0002',
    policyTriggered: 'PERMISSION_CHANGE_MUST_LOG_BEFORE_AFTER',
    diff: [
      { field: 'can_view_finance_report', before: 'false', after: 'true' },
      { field: 'updated_by', before: '—', after: 'Trần Bảo Ngọc' },
    ],
    linkedRoutes: [
      { label: 'Xem Nhân sự', key: 'staff' },
    ],
  },
  {
    id: 'AL-009',
    timestamp: '11/05/2025 18:40',
    date: '11/05/2025',
    time: '18:40',
    actorName: 'unknown',
    actorRole: 'SYSTEM',
    module: 'AUTH',
    action: 'LOGIN_FAILED',
    objectType: 'Tài khoản',
    objectId: 'manager01',
    objectName: 'Đăng nhập thất bại — manager01',
    severity: 'WARNING',
    result: 'Failed',
    ip: '203.145.12.88',
    device: 'Unknown / Unknown',
    reason: 'Mật khẩu sai — lần thứ 3 trong 10 phút',
    note: 'IP lạ, không phải mạng nội bộ. Cần xem xét.',
    reference: 'SEC-LOG-0511',
    policyTriggered: 'LOGIN_FAILED_SECURITY_ALERT',
    diff: [
      { field: 'result', before: '—', after: 'FAILED' },
      { field: 'ip', before: '—', after: '203.145.12.88' },
      { field: 'attempt_count', before: '2', after: '3' },
    ],
    linkedRoutes: [],
  },
  {
    id: 'AL-010',
    timestamp: '11/05/2025 18:20',
    date: '11/05/2025',
    time: '18:20',
    actorName: 'Hệ thống',
    actorRole: 'SYSTEM',
    module: 'ENTITLEMENT',
    action: 'MANUAL_ADJUSTMENT_BLOCKED',
    objectType: 'Quyền lợi',
    objectId: 'ENT-004',
    objectName: 'Manual adjustment bị chặn — PT_SESSION',
    severity: 'CRITICAL',
    result: 'Blocked',
    ip: 'system',
    device: 'FitCore Backend',
    reason: 'Thiếu reason bắt buộc khi manual adjustment',
    note: 'Policy yêu cầu reason cho mọi manual adjustment — request bị chặn.',
    reference: 'POLICY-ENT-MANUAL-ADJ',
    policyTriggered: 'MANUAL_ADJUSTMENT_REQUIRES_REASON',
    diff: [
      { field: 'remaining_qty', before: '4', after: '7 (blocked)' },
      { field: 'reason', before: '—', after: 'MISSING (required)' },
    ],
    linkedRoutes: [
      { label: 'Xem Sổ quyền lợi', key: 'entitlements' },
    ],
  },
];

// ─── Timeline items ────────────────────────────────────────────────────────────

export const auditTimeline: AuditTimelineItem[] = [
  { id: 'T-001', time: '10:12', label: 'Duyệt hoàn tiền',        detail: 'REF-24051205 — Trần Bảo Ngọc (MANAGER)',      severity: 'HIGH',    module: 'PAYMENT'     },
  { id: 'T-002', time: '09:48', label: 'Tạo hóa đơn',            detail: 'INV-24051201 — Nguyễn Thị Hường (RECEPTIONIST)', severity: 'INFO', module: 'PAYMENT'     },
  { id: 'T-003', time: '09:31', label: 'Cấp quyền lợi',           detail: 'ENT-001 — Hệ thống AUTO_GRANT',              severity: 'INFO',    module: 'ENTITLEMENT' },
  { id: 'T-004', time: '09:20', label: 'Cập nhật care ticket',    detail: 'CT-1024 — Lê Hoàng Vy (PT)',                  severity: 'INFO',    module: 'CARE'        },
  { id: 'T-005', time: '08:42', label: 'Check-in từ chối',        detail: 'ATL-002 — Hoàng Đức Duy / DEBT',              severity: 'WARNING', module: 'ATTENDANCE'  },
  { id: 'T-006', time: '08:10', label: 'Gửi đóng ca',             detail: 'SHIFT-B-0605 — lệch -1.600.000đ',            severity: 'WARNING', module: 'SHIFT'       },
];

// ─── Module stats ─────────────────────────────────────────────────────────────

export const auditModuleStats: AuditModuleStat[] = [
  { module: 'Thanh toán',       count: 48, color: 'bg-blue-500'    },
  { module: 'Quyền lợi',        count: 36, color: 'bg-violet-500'  },
  { module: 'Điểm danh',        count: 32, color: 'bg-cyan-500'    },
  { module: 'Chăm sóc',         count: 24, color: 'bg-emerald-500' },
  { module: 'Ca trực',          count: 18, color: 'bg-amber-500'   },
  { module: 'Nhân sự / Auth',   count: 28, color: 'bg-rose-500'    },
];

// ─── Audit alerts ─────────────────────────────────────────────────────────────

export const auditAlerts: AuditAlert[] = [
  {
    id: 'AA-001',
    title: '3 lần login failed trong 10 phút',
    detail: 'IP 203.145.12.88 — không phải mạng nội bộ, tài khoản manager01',
    severity: 'CRITICAL',
    module: 'AUTH',
    suggestion: 'Xem xét khóa tài khoản tạm thời và kiểm tra IP',
  },
  {
    id: 'AA-002',
    title: '1 manual adjustment bị chặn do thiếu reason',
    detail: 'ENT-004 PT_SESSION — cố gắng tăng remaining_qty mà không nhập lý do',
    severity: 'HIGH',
    module: 'ENTITLEMENT',
    suggestion: 'Yêu cầu nhân sự nhập reason đầy đủ trước khi điều chỉnh',
  },
  {
    id: 'AA-003',
    title: '2 ca lệch tiền âm chưa giải trình đủ',
    detail: 'SHIFT-B-0605 và SHIFT-A-0805 — close_reason quá ngắn',
    severity: 'HIGH',
    module: 'SHIFT',
    suggestion: 'Liên hệ lễ tân bổ sung giải trình chi tiết',
  },
  {
    id: 'AA-004',
    title: '1 quyền nhân sự được cập nhật ngoài giờ hành chính',
    detail: 'EMP-0002 Nguyễn Thị Hường — can_view_finance_report thay đổi lúc 07:55',
    severity: 'WARNING',
    module: 'STAFF',
    suggestion: 'Xác nhận lại với quản lý về tính hợp lệ của thay đổi',
  },
  {
    id: 'AA-005',
    title: '5 QR rejected DEBT liên tiếp trong hôm nay',
    detail: 'Hoàng Đức Duy FC-000127 — cố check-in 5 lần dù có UNPAID invoice',
    severity: 'WARNING',
    module: 'ATTENDANCE',
    suggestion: 'Tạo care ticket và liên hệ hội viên để xử lý công nợ',
  },
];

// ─── Audit policy rules ────────────────────────────────────────────────────────

export const auditPolicyRules: string[] = [
  'AuditLog là read-only — không chỉnh sửa hoặc xóa từ UI.',
  'Không xóa log; chỉ có thể archive theo chính sách lưu trữ sau này.',
  'Tạo/sửa hóa đơn, duyệt hoàn tiền, đóng ca và duyệt đối soát đều phải ghi log.',
  'Mọi biến động quyền lợi thủ công phải ghi UsageLedger và AuditLog với reason bắt buộc.',
  'Check-in hợp lệ/từ chối đều ghi AttendanceLog; bất thường tạo thêm AuditLog.',
  'Login failed, đổi quyền nhân sự và export báo cáo phải được ghi nhận.',
  'Log cần lưu đủ: actor, action, object, before/after, timestamp, IP/device.',
];

// ─── Linked route map ─────────────────────────────────────────────────────────

export const linkedRouteMap: Record<string, string> = {
  payments:     '/manager/payments',
  members:      '/manager/members',
  entitlements: '/manager/entitlements',
  care:         '/manager/care',
  shifts:       '/manager/shifts',
  attendance:   '/manager/attendance',
  staff:        '/manager/staff',
  reports:      '/manager/reports',
};

// ─── Label helpers ────────────────────────────────────────────────────────────

export const moduleLabel: Record<AuditModule, string> = {
  AUTH:         'Xác thực',
  MEMBER:       'Hội viên',
  PAYMENT:      'Thanh toán',
  ENTITLEMENT:  'Quyền lợi',
  ATTENDANCE:   'Điểm danh',
  CARE:         'Chăm sóc',
  SHIFT:        'Ca trực',
  REPORT:       'Báo cáo',
  STAFF:        'Nhân sự',
};

export const actionLabel: Record<string, string> = {
  CREATE:                     'Tạo mới',
  UPDATE:                     'Cập nhật',
  APPROVE:                    'Phê duyệt',
  REJECT:                     'Từ chối',
  DELETE_ATTEMPT:              'Cố xóa',
  LOGIN:                       'Đăng nhập',
  LOGOUT:                      'Đăng xuất',
  EXPORT:                      'Xuất dữ liệu',
  MANUAL_ADJUSTMENT:           'Điều chỉnh thủ công',
  APPROVE_REFUND:               'Duyệt hoàn tiền',
  CREATE_INVOICE:               'Tạo hóa đơn',
  GRANT_FROM_PLAN:              'Cấp quyền lợi',
  UPDATE_CARE_TICKET:           'Cập nhật care ticket',
  CHECKIN_VALID:                'Check-in hợp lệ',
  CHECKIN_REJECTED:             'Check-in từ chối',
  SUBMIT_SHIFT_CLOSE:           'Gửi đóng ca',
  UPDATE_PERMISSION:            'Đổi quyền nhân sự',
  LOGIN_FAILED:                 'Đăng nhập thất bại',
  MANUAL_ADJUSTMENT_BLOCKED:    'Điều chỉnh bị chặn',
};

export const resultToneMap: Record<AuditResult, string> = {
  Success: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  Failed:  'text-rose-700 bg-rose-50 border-rose-200',
  Blocked: 'text-orange-700 bg-orange-50 border-orange-200',
};
