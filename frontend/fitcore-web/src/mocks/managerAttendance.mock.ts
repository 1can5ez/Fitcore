// Mock data — Manager Attendance / Điểm danh

export type AttendanceResult = 'VALID' | 'REJECTED';

export type RejectReason =
  | 'EXPIRED_PACKAGE'
  | 'DEBT'
  | 'FROZEN'
  | 'QR_EXPIRED'
  | 'DUPLICATE'
  | 'MEMBER_NOT_FOUND'
  | null;

export type ValidationRuleKey =
  | 'member_exists'
  | 'package_active'
  | 'gym_access_valid'
  | 'not_frozen'
  | 'no_unpaid_invoice'
  | 'qr_not_expired'
  | 'no_duplicate';

export interface ValidationRule {
  key: ValidationRuleKey;
  label: string;
  pass: boolean;
}

export interface AttendanceRow {
  id: string;
  time: string;
  memberName: string;
  memberCode: string;
  packageName: string;
  result: AttendanceResult;
  rejectReason: RejectReason;
  rejectNote: string;
  branch: string;
  gate: string;
  receptionist: string;
  qrToken: string;
  tokenExpiry: string;
  logId: string;
  memberPhone: string;
  memberStatus: string;
  debt: string;
  gymAccessDaysLeft: number;
}

export interface AttendanceKpi {
  id: string;
  label: string;
  value: string;
  helper: string;
  tone: 'blue' | 'green' | 'red' | 'purple' | 'amber' | 'cyan';
}

export interface RejectReasonStat {
  reason: string;
  count: number;
}

export interface HourlyCheckinStat {
  hour: string;
  count: number;
}

export interface AttendanceAlert {
  id: string;
  memberName: string;
  memberCode: string;
  alertType: string;
  detail: string;
  severity: 'high' | 'medium' | 'low';
}

export interface AttendanceLogEntry {
  id: string;
  time: string;
  result: AttendanceResult;
  rejectReason: RejectReason;
  memberName: string;
  note: string;
}

// ─── KPIs ─────────────────────────────────────────────────────────────────────

export const attendanceKpis: AttendanceKpi[] = [
  { id: 'today',       label: 'Check-in hôm nay',   value: '312',          helper: 'Lượt hợp lệ trong ngày',      tone: 'blue'   },
  { id: 'month',       label: 'Check-in tháng',      value: '9.842',        helper: 'Tổng tháng này',              tone: 'cyan'   },
  { id: 'valid_rate',  label: 'Tỷ lệ hợp lệ',        value: '94.8%',        helper: '363 lượt hợp lệ / 383 tổng', tone: 'green'  },
  { id: 'rejected',    label: 'QR bị từ chối',        value: '51',           helper: 'Tổng từ chối tháng này',     tone: 'red'    },
  { id: 'peak',        label: 'Giờ cao điểm',         value: '18:00–20:00',  helper: '790 lượt/ngày trong khung',  tone: 'amber'  },
  { id: 'duplicate',   label: 'Check-in trùng',       value: '5',            helper: 'Bị từ chối do trùng 4h',     tone: 'purple' },
];

// ─── Attendance rows ───────────────────────────────────────────────────────────

export const attendanceRows: AttendanceRow[] = [
  {
    id: 'ATL-001',
    time: '08:42',
    memberName: 'Nguyễn Văn An',
    memberCode: 'FC-000123',
    packageName: 'Premium 12 Tháng',
    result: 'VALID',
    rejectReason: null,
    rejectNote: 'Check-in QR hợp lệ',
    branch: 'FitCore Q.1',
    gate: 'Cổng A',
    receptionist: 'Trần Thu Lễ Tân',
    qrToken: 'QR-8A2F3C',
    tokenExpiry: '08:43:00',
    logId: 'ATL-2024-001',
    memberPhone: '0901234567',
    memberStatus: 'ACTIVE',
    debt: '0đ',
    gymAccessDaysLeft: 211,
  },
  {
    id: 'ATL-002',
    time: '08:35',
    memberName: 'Hoàng Đức Duy',
    memberCode: 'FC-000127',
    packageName: 'Gold 12 Tháng',
    result: 'REJECTED',
    rejectReason: 'DEBT',
    rejectNote: 'UNPAID invoice — còn nợ 2.500.000đ',
    branch: 'FitCore Q.1',
    gate: 'Cổng A',
    receptionist: 'Trần Thu Lễ Tân',
    qrToken: 'QR-7B1E9D',
    tokenExpiry: '08:36:00',
    logId: 'ATL-2024-002',
    memberPhone: '0912345678',
    memberStatus: 'DEBT',
    debt: '2.500.000đ',
    gymAccessDaysLeft: 180,
  },
  {
    id: 'ATL-003',
    time: '08:21',
    memberName: 'Lê Quang Huy',
    memberCode: 'FC-000125',
    packageName: 'Elite 12 Tháng',
    result: 'VALID',
    rejectReason: null,
    rejectNote: 'Check-in tại quầy — lễ tân xác nhận thủ công',
    branch: 'FitCore Q.1',
    gate: 'Quầy lễ tân',
    receptionist: 'Nguyễn Hải Lễ Tân',
    qrToken: 'MANUAL',
    tokenExpiry: '—',
    logId: 'ATL-2024-003',
    memberPhone: '0923456789',
    memberStatus: 'ACTIVE',
    debt: '0đ',
    gymAccessDaysLeft: 298,
  },
  {
    id: 'ATL-004',
    time: '07:58',
    memberName: 'Phạm Minh Châu',
    memberCode: 'FC-000126',
    packageName: 'Silver 3 Tháng',
    result: 'REJECTED',
    rejectReason: 'EXPIRED_PACKAGE',
    rejectNote: 'Gói hết hạn ngày 10/05/2024 — chưa gia hạn',
    branch: 'FitCore Q.1',
    gate: 'Cổng A',
    receptionist: 'Trần Thu Lễ Tân',
    qrToken: 'QR-5C4D8A',
    tokenExpiry: '07:59:00',
    logId: 'ATL-2024-004',
    memberPhone: '0934567890',
    memberStatus: 'EXPIRED',
    debt: '0đ',
    gymAccessDaysLeft: 0,
  },
  {
    id: 'ATL-005',
    time: '07:44',
    memberName: 'Trần Thị Bích Ngọc',
    memberCode: 'FC-000124',
    packageName: 'Gold 6 Tháng',
    result: 'REJECTED',
    rejectReason: 'FROZEN',
    rejectNote: 'Gói đang bị đóng băng — freeze từ 05/05/2024',
    branch: 'FitCore Q.3',
    gate: 'Cổng B',
    receptionist: 'Phạm Linh Lễ Tân',
    qrToken: 'QR-3E2F1B',
    tokenExpiry: '07:45:00',
    logId: 'ATL-2024-005',
    memberPhone: '0945678901',
    memberStatus: 'FROZEN',
    debt: '0đ',
    gymAccessDaysLeft: 120,
  },
  {
    id: 'ATL-006',
    time: '07:30',
    memberName: 'Nguyễn Hà Anh',
    memberCode: 'FC-000130',
    packageName: 'Premium 12 Tháng',
    result: 'REJECTED',
    rejectReason: 'QR_EXPIRED',
    rejectNote: 'QR token đã hết hạn sau 60 giây — cần làm mới',
    branch: 'FitCore Q.7',
    gate: 'Cổng C',
    receptionist: 'Lê Hùng Lễ Tân',
    qrToken: 'QR-EXP-9A',
    tokenExpiry: '07:29:00',
    logId: 'ATL-2024-006',
    memberPhone: '0956789012',
    memberStatus: 'ACTIVE',
    debt: '0đ',
    gymAccessDaysLeft: 245,
  },
  {
    id: 'ATL-007',
    time: '07:15',
    memberName: 'Võ Thanh Tùng',
    memberCode: 'FC-000131',
    packageName: 'Premium 12 Tháng',
    result: 'REJECTED',
    rejectReason: 'DUPLICATE',
    rejectNote: 'Đã check-in hợp lệ lúc 03:30 — chưa đủ 4 giờ',
    branch: 'FitCore Q.1',
    gate: 'Cổng A',
    receptionist: 'Trần Thu Lễ Tân',
    qrToken: 'QR-DUP-7C',
    tokenExpiry: '07:16:00',
    logId: 'ATL-2024-007',
    memberPhone: '0967890123',
    memberStatus: 'ACTIVE',
    debt: '0đ',
    gymAccessDaysLeft: 310,
  },
];

// ─── Validation rules per row ─────────────────────────────────────────────────

export const validationRulesByRow: Record<string, ValidationRule[]> = {
  'ATL-001': [
    { key: 'member_exists',    label: 'Hội viên tồn tại',                  pass: true },
    { key: 'package_active',   label: 'Gói đang active',                   pass: true },
    { key: 'gym_access_valid', label: 'GYM_ACCESS còn hiệu lực theo ngày', pass: true },
    { key: 'not_frozen',       label: 'Gói không bị đóng băng',            pass: true },
    { key: 'no_unpaid_invoice',label: 'Không có UNPAID invoice',           pass: true },
    { key: 'qr_not_expired',   label: 'QR token còn hạn (< 60s)',          pass: true },
    { key: 'no_duplicate',     label: 'Không check-in trùng trong 4 giờ',  pass: true },
  ],
  'ATL-002': [
    { key: 'member_exists',    label: 'Hội viên tồn tại',                  pass: true },
    { key: 'package_active',   label: 'Gói đang active',                   pass: true },
    { key: 'gym_access_valid', label: 'GYM_ACCESS còn hiệu lực theo ngày', pass: true },
    { key: 'not_frozen',       label: 'Gói không bị đóng băng',            pass: true },
    { key: 'no_unpaid_invoice',label: 'Không có UNPAID invoice',           pass: false },
    { key: 'qr_not_expired',   label: 'QR token còn hạn (< 60s)',          pass: true },
    { key: 'no_duplicate',     label: 'Không check-in trùng trong 4 giờ',  pass: true },
  ],
  'ATL-003': [
    { key: 'member_exists',    label: 'Hội viên tồn tại',                  pass: true },
    { key: 'package_active',   label: 'Gói đang active',                   pass: true },
    { key: 'gym_access_valid', label: 'GYM_ACCESS còn hiệu lực theo ngày', pass: true },
    { key: 'not_frozen',       label: 'Gói không bị đóng băng',            pass: true },
    { key: 'no_unpaid_invoice',label: 'Không có UNPAID invoice',           pass: true },
    { key: 'qr_not_expired',   label: 'QR token còn hạn (< 60s)',          pass: true },
    { key: 'no_duplicate',     label: 'Không check-in trùng trong 4 giờ',  pass: true },
  ],
  'ATL-004': [
    { key: 'member_exists',    label: 'Hội viên tồn tại',                  pass: true },
    { key: 'package_active',   label: 'Gói đang active',                   pass: false },
    { key: 'gym_access_valid', label: 'GYM_ACCESS còn hiệu lực theo ngày', pass: false },
    { key: 'not_frozen',       label: 'Gói không bị đóng băng',            pass: true },
    { key: 'no_unpaid_invoice',label: 'Không có UNPAID invoice',           pass: true },
    { key: 'qr_not_expired',   label: 'QR token còn hạn (< 60s)',          pass: true },
    { key: 'no_duplicate',     label: 'Không check-in trùng trong 4 giờ',  pass: true },
  ],
  'ATL-005': [
    { key: 'member_exists',    label: 'Hội viên tồn tại',                  pass: true },
    { key: 'package_active',   label: 'Gói đang active',                   pass: true },
    { key: 'gym_access_valid', label: 'GYM_ACCESS còn hiệu lực theo ngày', pass: true },
    { key: 'not_frozen',       label: 'Gói không bị đóng băng',            pass: false },
    { key: 'no_unpaid_invoice',label: 'Không có UNPAID invoice',           pass: true },
    { key: 'qr_not_expired',   label: 'QR token còn hạn (< 60s)',          pass: true },
    { key: 'no_duplicate',     label: 'Không check-in trùng trong 4 giờ',  pass: true },
  ],
  'ATL-006': [
    { key: 'member_exists',    label: 'Hội viên tồn tại',                  pass: true },
    { key: 'package_active',   label: 'Gói đang active',                   pass: true },
    { key: 'gym_access_valid', label: 'GYM_ACCESS còn hiệu lực theo ngày', pass: true },
    { key: 'not_frozen',       label: 'Gói không bị đóng băng',            pass: true },
    { key: 'no_unpaid_invoice',label: 'Không có UNPAID invoice',           pass: true },
    { key: 'qr_not_expired',   label: 'QR token còn hạn (< 60s)',          pass: false },
    { key: 'no_duplicate',     label: 'Không check-in trùng trong 4 giờ',  pass: true },
  ],
  'ATL-007': [
    { key: 'member_exists',    label: 'Hội viên tồn tại',                  pass: true },
    { key: 'package_active',   label: 'Gói đang active',                   pass: true },
    { key: 'gym_access_valid', label: 'GYM_ACCESS còn hiệu lực theo ngày', pass: true },
    { key: 'not_frozen',       label: 'Gói không bị đóng băng',            pass: true },
    { key: 'no_unpaid_invoice',label: 'Không có UNPAID invoice',           pass: true },
    { key: 'qr_not_expired',   label: 'QR token còn hạn (< 60s)',          pass: true },
    { key: 'no_duplicate',     label: 'Không check-in trùng trong 4 giờ',  pass: false },
  ],
};

// ─── Reject reason stats ───────────────────────────────────────────────────────

export const rejectReasonStats: RejectReasonStat[] = [
  { reason: 'Hết hạn gói',        count: 21 },
  { reason: 'Công nợ',             count: 16 },
  { reason: 'Đang đóng băng',      count:  9 },
  { reason: 'QR hết hạn',          count:  5 },
  { reason: 'Check-in trùng',      count:  5 },
  { reason: 'Không tìm thấy HV',   count:  2 },
];

// ─── Hourly check-in ──────────────────────────────────────────────────────────

export const hourlyCheckins: HourlyCheckinStat[] = [
  { hour: '06:00–08:00', count: 420 },
  { hour: '08:00–12:00', count: 280 },
  { hour: '12:00–14:00', count: 310 },
  { hour: '14:00–18:00', count: 245 },
  { hour: '18:00–20:00', count: 790 },
  { hour: '20:00–22:00', count: 460 },
];

// ─── Attendance alerts ────────────────────────────────────────────────────────

export const attendanceAlerts: AttendanceAlert[] = [
  {
    id: 'AA-001',
    memberName: 'Hoàng Đức Duy',
    memberCode: 'FC-000127',
    alertType: 'Công nợ',
    detail: 'Bị từ chối 2 lần trong tuần do UNPAID invoice',
    severity: 'high',
  },
  {
    id: 'AA-002',
    memberName: 'Phạm Minh Châu',
    memberCode: 'FC-000126',
    alertType: 'Gói hết hạn',
    detail: 'Không gia hạn sau 7 ngày hết hạn — cần tư vấn',
    severity: 'high',
  },
  {
    id: 'AA-003',
    memberName: 'Trần Thị Bích Ngọc',
    memberCode: 'FC-000124',
    alertType: 'Frozen',
    detail: 'Vẫn cố check-in dù gói đang bị đóng băng',
    severity: 'medium',
  },
  {
    id: 'AA-004',
    memberName: 'Nguyễn Hà Anh',
    memberCode: 'FC-000130',
    alertType: 'QR_EXPIRED nhiều lần',
    detail: 'QR hết hạn 3 lần trong tuần — cần hướng dẫn dùng app',
    severity: 'low',
  },
];

// ─── Recent attendance log ────────────────────────────────────────────────────

export const recentAttendanceLogs: AttendanceLogEntry[] = [
  { id: 'L-001', time: '08:42', result: 'VALID',    rejectReason: null,      memberName: 'Nguyễn Văn An',      note: 'VALID check-in — QR hợp lệ'           },
  { id: 'L-002', time: '08:35', result: 'REJECTED',  rejectReason: 'DEBT',    memberName: 'Hoàng Đức Duy',      note: 'REJECTED DEBT — UNPAID invoice'        },
  { id: 'L-003', time: '08:21', result: 'VALID',    rejectReason: null,      memberName: 'Lê Quang Huy',       note: 'VALID manual check-in — xác nhận quầy' },
  { id: 'L-004', time: '07:30', result: 'REJECTED',  rejectReason: 'QR_EXPIRED', memberName: 'Nguyễn Hà Anh',   note: 'REJECTED QR_EXPIRED — token hết hạn'  },
];

// ─── Reject reason labels ─────────────────────────────────────────────────────

export const rejectReasonLabel: Record<NonNullable<RejectReason>, string> = {
  EXPIRED_PACKAGE:  'Gói hết hạn',
  DEBT:             'Công nợ',
  FROZEN:           'Đóng băng',
  QR_EXPIRED:       'QR hết hạn',
  DUPLICATE:        'Check-in trùng',
  MEMBER_NOT_FOUND: 'KH không tồn tại',
};

// ─── Business rules ───────────────────────────────────────────────────────────

export const attendanceBusinessRules: string[] = [
  'QR token hết hạn sau 60 giây — hội viên cần làm mới trong app.',
  'Check-in hợp lệ phải qua 7 rule: HV tồn tại, gói active, GYM_ACCESS còn ngày, không frozen, không UNPAID, QR còn hạn, không trùng 4h.',
  'GYM_ACCESS không trừ UsageLedger khi check-in; chỉ kiểm tra còn hiệu lực theo ngày.',
  'Check-in hợp lệ → ghi AttendanceLog VALID, checked_by = lễ tân xử lý.',
  'Check-in thất bại → ghi AttendanceLog REJECTED kèm reject_reason cụ thể.',
  'Duplicate check-in trong vòng 4 giờ bị từ chối tự động.',
  'Manager chỉ xem và kiểm tra lịch sử; check-in thực hiện tại quầy lễ tân.',
];
