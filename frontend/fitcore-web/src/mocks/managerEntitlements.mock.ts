// ─── Types ───────────────────────────────────────────────────────────────────

export type EntitlementStatus = 'ACTIVE' | 'FROZEN' | 'EXHAUSTED' | 'EXPIRED';
export type EntitlementType =
  | 'GYM_ACCESS'
  | 'PT_SESSION'
  | 'GROUP_CLASS'
  | 'BODY_METRICS'
  | 'GUEST_PASS';

export type LedgerAction =
  | 'GRANT_FROM_PLAN'
  | 'USE_PT_SESSION'
  | 'USE_GROUP_CLASS'
  | 'USE_BODY_METRICS'
  | 'USE_GUEST_PASS'
  | 'MANUAL_ADJUSTMENT'
  | 'MANUAL_GRANT'
  | 'REFUND_REVERSAL'
  | 'FREEZE_HOLD'
  | 'UNFREEZE';

export type GrantSource =
  | 'Gói tập'
  | 'Khuyến mãi'
  | 'Bù buổi'
  | 'Refund reversal'
  | 'Manual grant';

// ─── Entitlement rows ─────────────────────────────────────────────────────────

export interface EntitlementRow {
  id: string;
  memberId: string;
  memberName: string;
  memberCode: string;
  type: EntitlementType;
  totalGranted: number;
  used: number;
  remaining: number;
  unit: string;
  source: string;
  grantSource: GrantSource;
  status: EntitlementStatus;
  effectiveDate: string;
  expiryDate: string;
}

export const entitlementRows: EntitlementRow[] = [
  {
    id: 'ENT-001',
    memberId: 'HV-0042',
    memberName: 'Nguyễn Văn An',
    memberCode: 'FC-000042',
    type: 'PT_SESSION',
    totalGranted: 12,
    used: 8,
    remaining: 4,
    unit: 'buổi',
    source: 'Premium 12 Tháng',
    grantSource: 'Gói tập',
    status: 'ACTIVE',
    effectiveDate: '11/01/2025',
    expiryDate: '11/01/2026',
  },
  {
    id: 'ENT-002',
    memberId: 'HV-0042',
    memberName: 'Nguyễn Văn An',
    memberCode: 'FC-000042',
    type: 'GROUP_CLASS',
    totalGranted: 20,
    used: 12,
    remaining: 8,
    unit: 'lượt',
    source: 'Premium 12 Tháng',
    grantSource: 'Gói tập',
    status: 'ACTIVE',
    effectiveDate: '11/01/2025',
    expiryDate: '11/01/2026',
  },
  {
    id: 'ENT-003',
    memberId: 'HV-0033',
    memberName: 'Trần Thị Bích Ngọc',
    memberCode: 'FC-000033',
    type: 'GUEST_PASS',
    totalGranted: 4,
    used: 1,
    remaining: 3,
    unit: 'lượt',
    source: 'Gold 6 Tháng',
    grantSource: 'Gói tập',
    status: 'FROZEN',
    effectiveDate: '01/03/2025',
    expiryDate: '31/08/2025',
  },
  {
    id: 'ENT-004',
    memberId: 'HV-0071',
    memberName: 'Lê Quang Huy',
    memberCode: 'FC-000071',
    type: 'BODY_METRICS',
    totalGranted: 4,
    used: 2,
    remaining: 2,
    unit: 'lần',
    source: 'Elite 12 Tháng',
    grantSource: 'Gói tập',
    status: 'ACTIVE',
    effectiveDate: '19/02/2025',
    expiryDate: '19/02/2026',
  },
  {
    id: 'ENT-005',
    memberId: 'HV-0104',
    memberName: 'Phạm Minh Châu',
    memberCode: 'FC-000104',
    type: 'GYM_ACCESS',
    totalGranted: 90,
    used: 90,
    remaining: 0,
    unit: 'ngày',
    source: 'Silver 3 Tháng',
    grantSource: 'Gói tập',
    status: 'EXHAUSTED',
    effectiveDate: '01/01/2025',
    expiryDate: '31/03/2025',
  },
  {
    id: 'ENT-006',
    memberId: 'HV-0088',
    memberName: 'Hoàng Đức Duy',
    memberCode: 'FC-000088',
    type: 'PT_SESSION',
    totalGranted: 24,
    used: 23,
    remaining: 1,
    unit: 'buổi',
    source: 'Gold 12 Tháng',
    grantSource: 'Gói tập',
    status: 'ACTIVE',
    effectiveDate: '09/12/2024',
    expiryDate: '09/12/2025',
  },
];

// ─── Usage ledger ─────────────────────────────────────────────────────────────

export interface UsageLedgerEntry {
  id: string;
  entitlementId: string;
  date: string;
  action: LedgerAction;
  delta: number;
  balanceAfter: number;
  actor: string;
  note: string;
  reference: string | null;
}

export const usageLedger: UsageLedgerEntry[] = [
  {
    id: 'UL-001',
    entitlementId: 'ENT-001',
    date: '11/01/2025',
    action: 'GRANT_FROM_PLAN',
    delta: 12,
    balanceAfter: 12,
    actor: 'Hệ thống',
    note: 'Sinh Entitlement từ gói Premium 12 Tháng',
    reference: 'Invoice #INV-24051201',
  },
  {
    id: 'UL-002',
    entitlementId: 'ENT-001',
    date: '18/01/2025',
    action: 'USE_PT_SESSION',
    delta: -1,
    balanceAfter: 11,
    actor: 'PT Trần Minh Tuấn',
    note: 'Buổi PT cá nhân — Ngực/Vai',
    reference: 'Booking #BK-1201',
  },
  {
    id: 'UL-003',
    entitlementId: 'ENT-001',
    date: '25/01/2025',
    action: 'USE_PT_SESSION',
    delta: -1,
    balanceAfter: 10,
    actor: 'PT Trần Minh Tuấn',
    note: 'Buổi PT cá nhân — Lưng/Bicep',
    reference: 'Booking #BK-1208',
  },
  {
    id: 'UL-004',
    entitlementId: 'ENT-001',
    date: '01/02/2025',
    action: 'USE_PT_SESSION',
    delta: -1,
    balanceAfter: 9,
    actor: 'PT Trần Minh Tuấn',
    note: 'Buổi PT cá nhân — Chân/Mông',
    reference: 'Booking #BK-1215',
  },
  {
    id: 'UL-005',
    entitlementId: 'ENT-001',
    date: '10/02/2025',
    action: 'MANUAL_ADJUSTMENT',
    delta: 1,
    balanceAfter: 10,
    actor: 'Nguyễn Hà Anh (Lễ tân)',
    note: 'Bù buổi do kỹ thuật lỗi — phiên 18/01',
    reference: null,
  },
  {
    id: 'UL-006',
    entitlementId: 'ENT-001',
    date: '15/02/2025',
    action: 'USE_PT_SESSION',
    delta: -1,
    balanceAfter: 9,
    actor: 'PT Trần Minh Tuấn',
    note: 'Buổi PT cá nhân — Core/Cardio',
    reference: 'Booking #BK-1225',
  },
  {
    id: 'UL-007',
    entitlementId: 'ENT-001',
    date: '22/02/2025',
    action: 'USE_PT_SESSION',
    delta: -1,
    balanceAfter: 8,
    actor: 'PT Trần Minh Tuấn',
    note: 'Buổi PT cá nhân — Toàn thân',
    reference: 'Booking #BK-1233',
  },
  // ENT-006 ledger
  {
    id: 'UL-101',
    entitlementId: 'ENT-006',
    date: '09/12/2024',
    action: 'GRANT_FROM_PLAN',
    delta: 24,
    balanceAfter: 24,
    actor: 'Hệ thống',
    note: 'Sinh Entitlement từ gói Gold 12 Tháng',
    reference: 'Invoice #INV-24120901',
  },
  {
    id: 'UL-102',
    entitlementId: 'ENT-006',
    date: '20/12/2024',
    action: 'FREEZE_HOLD',
    delta: 0,
    balanceAfter: 24,
    actor: 'Hệ thống',
    note: 'Đóng băng tạm — hội viên yêu cầu freeze 15 ngày',
    reference: null,
  },
  {
    id: 'UL-103',
    entitlementId: 'ENT-006',
    date: '04/01/2025',
    action: 'UNFREEZE',
    delta: 0,
    balanceAfter: 24,
    actor: 'Hệ thống',
    note: 'Mở đóng băng — hết thời gian freeze',
    reference: null,
  },
  {
    id: 'UL-104',
    entitlementId: 'ENT-006',
    date: '10/01/2025',
    action: 'USE_PT_SESSION',
    delta: -1,
    balanceAfter: 23,
    actor: 'PT Nguyễn Bá Trọng',
    note: 'Buổi PT cá nhân — Thi đấu tư thế',
    reference: 'Booking #BK-1205',
  },
  // ENT-003 ledger
  {
    id: 'UL-201',
    entitlementId: 'ENT-003',
    date: '01/03/2025',
    action: 'GRANT_FROM_PLAN',
    delta: 4,
    balanceAfter: 4,
    actor: 'Hệ thống',
    note: 'Sinh Entitlement từ gói Gold 6 Tháng',
    reference: 'Invoice #INV-24030101',
  },
  {
    id: 'UL-202',
    entitlementId: 'ENT-003',
    date: '15/03/2025',
    action: 'USE_GUEST_PASS',
    delta: -1,
    balanceAfter: 3,
    actor: 'Nguyễn Hà Anh (Lễ tân)',
    note: 'Guest pass cho bạn đồng hành',
    reference: 'Booking #BK-1300',
  },
  {
    id: 'UL-203',
    entitlementId: 'ENT-003',
    date: '20/04/2025',
    action: 'FREEZE_HOLD',
    delta: 0,
    balanceAfter: 3,
    actor: 'Hệ thống',
    note: 'Gói bị đóng băng theo yêu cầu hội viên',
    reference: null,
  },
  // ENT-005 ledger
  {
    id: 'UL-301',
    entitlementId: 'ENT-005',
    date: '01/01/2025',
    action: 'GRANT_FROM_PLAN',
    delta: 90,
    balanceAfter: 90,
    actor: 'Hệ thống',
    note: 'Sinh GYM_ACCESS từ gói Silver 3 Tháng',
    reference: 'Invoice #INV-24010101',
  },
  {
    id: 'UL-302',
    entitlementId: 'ENT-005',
    date: '31/03/2025',
    action: 'REFUND_REVERSAL',
    delta: 0,
    balanceAfter: 0,
    actor: 'Hệ thống',
    note: 'Gói hết hạn — EXHAUSTED',
    reference: null,
  },
];

// ─── KPIs ─────────────────────────────────────────────────────────────────────

export const entitlementKpis = [
  {
    id: 'total_active',
    label: 'Tổng quyền lợi active',
    value: '628',
    helper: 'Trên toàn bộ hội viên đang hoạt động',
    tone: 'blue' as const,
  },
  {
    id: 'pt_remaining',
    label: 'PT Session còn lại',
    value: '118',
    helper: 'Tổng buổi PT chưa sử dụng',
    tone: 'green' as const,
  },
  {
    id: 'class_remaining',
    label: 'Group Class còn lại',
    value: '85',
    helper: 'Lượt lớp nhóm chưa dùng',
    tone: 'cyan' as const,
  },
  {
    id: 'guest_remaining',
    label: 'Guest Pass còn lại',
    value: '158',
    helper: 'Lượt khách đồng hành chưa dùng',
    tone: 'purple' as const,
  },
  {
    id: 'pending_adj',
    label: 'Điều chỉnh chờ duyệt',
    value: '6',
    helper: 'Manual adjustment cần quản lý phê duyệt',
    tone: 'amber' as const,
  },
];

// ─── Summary by type ──────────────────────────────────────────────────────────

export interface EntitlementSummary {
  type: EntitlementType;
  label: string;
  totalGranted: number;
  totalUsed: number;
  remaining: number;
  unit: string;
  note?: string;
}

export const entitlementSummary: EntitlementSummary[] = [
  { type: 'PT_SESSION',   label: 'PT Session',   totalGranted: 180, totalUsed: 62,  remaining: 118, unit: 'buổi' },
  { type: 'GROUP_CLASS',  label: 'Group Class',  totalGranted: 120, totalUsed: 35,  remaining: 85,  unit: 'lượt' },
  { type: 'GUEST_PASS',   label: 'Guest Pass',   totalGranted: 245, totalUsed: 87,  remaining: 158, unit: 'lượt' },
  { type: 'BODY_METRICS', label: 'Body Metrics', totalGranted: 95,  totalUsed: 28,  remaining: 67,  unit: 'lần' },
  { type: 'GYM_ACCESS',   label: 'Gym Access',   totalGranted: 0,   totalUsed: 0,   remaining: 0,   unit: 'ngày', note: 'Active: 1.124 hội viên đang có hiệu lực' },
];

// ─── Alerts ───────────────────────────────────────────────────────────────────

export interface EntitlementAlert {
  id: string;
  memberId: string;
  memberName: string;
  type: EntitlementType;
  severity: 'high' | 'medium' | 'info';
  message: string;
}

export const entitlementAlerts: EntitlementAlert[] = [
  {
    id: 'ALT-001',
    memberId: 'HV-0088',
    memberName: 'Hoàng Đức Duy',
    type: 'PT_SESSION',
    severity: 'high',
    message: 'Còn 1 buổi PT_SESSION — sắp hết quyền lợi.',
  },
  {
    id: 'ALT-002',
    memberId: 'HV-0104',
    memberName: 'Phạm Minh Châu',
    type: 'GYM_ACCESS',
    severity: 'high',
    message: 'GYM_ACCESS đã EXHAUSTED — không thể check-in.',
  },
  {
    id: 'ALT-003',
    memberId: 'HV-0033',
    memberName: 'Trần Thị Bích Ngọc',
    type: 'GUEST_PASS',
    severity: 'medium',
    message: 'Gói đang FROZEN — quyền lợi GUEST_PASS bị khoá sử dụng.',
  },
  {
    id: 'ALT-004',
    memberId: 'SYSTEM',
    memberName: 'Hệ thống',
    type: 'PT_SESSION',
    severity: 'info',
    message: '6 điều chỉnh thủ công (MANUAL_ADJUSTMENT) đang chờ quản lý phê duyệt.',
  },
];

// ─── Business rules ───────────────────────────────────────────────────────────

export const entitlementBusinessRules = [
  'Check-in chỉ hợp lệ nếu GYM_ACCESS còn hiệu lực (trong thời hạn gói).',
  'Dùng PT_SESSION / GROUP_CLASS / BODY_METRICS phải trừ quyền lợi qua UsageLedger (delta −1).',
  'Đóng băng gói không xóa quyền lợi, chỉ đặt trạng thái FROZEN — không cho sử dụng.',
  'Hoàn / hủy hợp lệ sẽ ghi ledger delta dương (REFUND_REVERSAL) hoặc âm tùy nghiệp vụ.',
  'Điều chỉnh thủ công (MANUAL_ADJUSTMENT / MANUAL_GRANT) bắt buộc phải có lý do và ghi AuditLog.',
  'Không bao giờ cập nhật trực tiếp remaining_qty — mọi biến động đi qua UsageLedger.',
  'GYM_ACCESS đo theo thời hạn (ngày), không trừ từng lần check-in đơn vị.',
  'Payment PAID mới được sinh Entitlement từ PlanBenefit của gói tập.',
];

// ─── Manual grant preview ─────────────────────────────────────────────────────

export interface ManualGrantPreview {
  action: LedgerAction;
  delta: number;
  balanceBefore: number;
  balanceAfter: number;
  actor: string;
  reason: string;
}

export const manualGrantPreview: ManualGrantPreview = {
  action: 'MANUAL_GRANT',
  delta: 3,
  balanceBefore: 4,
  balanceAfter: 7,
  actor: 'Quản lý hiện tại',
  reason: 'Bù lịch huỷ do sự cố hệ thống tháng 4/2025',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

export const entitlementTypeLabels: Record<EntitlementType, string> = {
  GYM_ACCESS:   'GYM_ACCESS',
  PT_SESSION:   'PT_SESSION',
  GROUP_CLASS:  'GROUP_CLASS',
  BODY_METRICS: 'BODY_METRICS',
  GUEST_PASS:   'GUEST_PASS',
};

export const ledgerActionLabels: Record<LedgerAction, string> = {
  GRANT_FROM_PLAN:   'GRANT_FROM_PLAN',
  USE_PT_SESSION:    'USE_PT_SESSION',
  USE_GROUP_CLASS:   'USE_GROUP_CLASS',
  USE_BODY_METRICS:  'USE_BODY_METRICS',
  USE_GUEST_PASS:    'USE_GUEST_PASS',
  MANUAL_ADJUSTMENT: 'MANUAL_ADJUSTMENT',
  MANUAL_GRANT:      'MANUAL_GRANT',
  REFUND_REVERSAL:   'REFUND_REVERSAL',
  FREEZE_HOLD:       'FREEZE_HOLD',
  UNFREEZE:          'UNFREEZE',
};
