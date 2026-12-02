// Mock data — Manager Operations Reports

export type ReportPeriod = '7D' | '30D' | 'THIS_MONTH' | 'THIS_QUARTER';
export type ReportBranch = 'ALL' | 'Q1' | 'Q3' | 'Q7';
export type ReportType = 'OVERVIEW' | 'FINANCE' | 'MEMBERS' | 'OPERATIONS' | 'CARE';
export type AlertSeverity = 'HIGH' | 'MEDIUM' | 'LOW';

// ─── Executive KPIs ───────────────────────────────────────────────────────────

export interface ExecutiveKpi {
  id: string;
  label: string;
  value: string;
  change: string;
  changePositive: boolean;
  helper: string;
  tone: 'blue' | 'green' | 'red' | 'purple' | 'amber' | 'cyan';
}

export const executiveKpis: ExecutiveKpi[] = [
  { id: 'revenue',   label: 'Doanh thu tháng',  value: '1.248.750.000đ', change: '+12.6%', changePositive: true,  helper: 'So với tháng trước',         tone: 'green'  },
  { id: 'members',   label: 'Hội viên active',   value: '1.245',          change: '+1.84%', changePositive: true,  helper: 'Đang có gói hoạt động',      tone: 'blue'   },
  { id: 'checkin',   label: 'Check-in tháng',    value: '9.842',          change: '+15.3%', changePositive: true,  helper: 'Tổng lượt check-in tháng',   tone: 'cyan'   },
  { id: 'churn',     label: 'Churn rate',         value: '3.2%',           change: '-0.6%',  changePositive: true,  helper: 'Tỷ lệ hội viên rời bỏ',      tone: 'purple' },
  { id: 'debt',      label: 'Công nợ',            value: '32.500.000đ',    change: '+7.1%',  changePositive: false, helper: 'Tổng công nợ chưa thu',       tone: 'amber'  },
  { id: 'shifts',    label: 'Ca lệch tiền',       value: '12',             change: '6 chờ',  changePositive: false, helper: 'Ca cần duyệt đối soát',       tone: 'red'    },
];

// ─── Revenue ──────────────────────────────────────────────────────────────────

export interface RevenueBreakdown {
  category: string;
  amount: number;
  amountLabel: string;
  pct: number;
  tone: string;
}

export const revenueBreakdown: RevenueBreakdown[] = [
  { category: 'Gói tập',       amount: 842_000_000, amountLabel: '842tr',  pct: 67, tone: 'bg-blue-500'   },
  { category: 'PT Session',    amount: 218_000_000, amountLabel: '218tr',  pct: 17, tone: 'bg-violet-500' },
  { category: 'Lớp nhóm',     amount:  96_000_000, amountLabel: '96tr',   pct:  8, tone: 'bg-emerald-500' },
  { category: 'Phụ thu khác', amount:  92_000_000, amountLabel: '92tr',   pct:  7, tone: 'bg-amber-500'  },
];

export const paymentStatusSummary = [
  { status: 'PAID',           label: 'Đã thanh toán',      count: 426, tone: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  { status: 'PARTIAL',        label: 'Thanh toán một phần', count:  18, tone: 'text-amber-700 bg-amber-50 border-amber-200'     },
  { status: 'UNPAID',         label: 'Chưa thanh toán',     count:  12, tone: 'text-rose-700 bg-rose-50 border-rose-200'         },
  { status: 'REFUND_PENDING', label: 'Chờ hoàn tiền',       count:   7, tone: 'text-orange-700 bg-orange-50 border-orange-200'  },
];

// Sparkline data (last 7 days revenue in millions)
export const revenueSpark = [42, 55, 48, 61, 58, 73, 67];

// ─── Members ──────────────────────────────────────────────────────────────────

export interface MembershipReport {
  total: number;
  active: number;
  frozen: number;
  expired: number;
  debt: number;
  newThisMonth: number;
  renewalRate: number;
}

export const membershipReport: MembershipReport = {
  total: 1248,
  active: 1045,
  frozen: 87,
  expired: 65,
  debt: 112,
  newThisMonth: 86,
  renewalRate: 74.3,
};

export const memberGrowth = [
  { label: 'Hội viên mới',    count: 86 },
  { label: 'Gia hạn',         count: 204 },
  { label: 'Đóng băng',       count: 87 },
  { label: 'Hết hạn',         count: 65 },
];

// ─── Check-in ─────────────────────────────────────────────────────────────────

export interface CheckinReport {
  today: number;
  thisMonth: number;
  peakHour: string;
}

export const checkinReport: CheckinReport = {
  today: 312,
  thisMonth: 9842,
  peakHour: '18:00–20:00',
};

export const checkinRejections = [
  { reason: 'Hết hạn gói',    count: 21 },
  { reason: 'Công nợ',        count: 16 },
  { reason: 'Đang đóng băng', count:  9 },
  { reason: 'Check-in trùng', count:  5 },
];

export const checkinByHour = [
  { hour: '06:00–08:00', count: 420 },
  { hour: '08:00–12:00', count: 280 },
  { hour: '12:00–14:00', count: 310 },
  { hour: '14:00–18:00', count: 245 },
  { hour: '18:00–20:00', count: 790 },
  { hour: '20:00–22:00', count: 460 },
];

// ─── Packages & Entitlements ──────────────────────────────────────────────────

export const topPackages = [
  { name: 'Premium 12 Tháng',    revenue: '512tr', pct: 61 },
  { name: 'Gold 6 Tháng',        revenue: '210tr', pct: 25 },
  { name: 'PT Transformation',   revenue: '98tr',  pct:  8 },
  { name: 'Group Fit 30 Buổi',   revenue: '22tr',  pct:  3 },
];

export const entitlementUsage = [
  { type: 'PT_SESSION',    remaining: 118, pct: 73 },
  { type: 'GROUP_CLASS',   remaining:  85, pct: 68 },
  { type: 'GUEST_PASS',    remaining: 158, pct: 89 },
  { type: 'BODY_METRICS',  remaining:  67, pct: 57 },
];

export const packageAlerts = [
  '24 PT_SESSION gần hết quota trainer — cần phân công thêm',
  '65 hội viên đang dùng gói đã archived',
  '6 manual adjustment chờ quản lý duyệt trong Sổ quyền lợi',
];

// ─── Churn Care ───────────────────────────────────────────────────────────────

export interface CareReport {
  riskHigh: number;
  inProgress: number;
  overdue: number;
  successful: number;
  failed: number;
  retentionRate: number;
}

export const careReport: CareReport = {
  riskHigh: 87,
  inProgress: 42,
  overdue: 9,
  successful: 31,
  failed: 11,
  retentionRate: 68.4,
};

export const churnReasons = [
  { reason: 'Ít đến phòng',   count: 38 },
  { reason: 'Sắp hết hạn',    count: 24 },
  { reason: 'Công nợ',        count: 17 },
  { reason: 'Bỏ lịch PT',     count: 12 },
  { reason: 'Không phản hồi', count:  9 },
];

// ─── Shifts & Reconciliation ──────────────────────────────────────────────────

export interface ShiftReport {
  open: number;
  pendingApproval: number;
  totalVariance: string;
  positiveVariance: string;
  negativeVariance: string;
  approvedToday: number;
}

export const shiftReport: ShiftReport = {
  open: 3,
  pendingApproval: 12,
  totalVariance: '-2.950.000đ',
  positiveVariance: '+1.250.000đ',
  negativeVariance: '-4.200.000đ',
  approvedToday: 8,
};

export const pendingShifts = [
  { code: 'SHIFT-B-0605', variance: -1_600_000, label: '-1.600.000đ' },
  { code: 'SHIFT-A-0805', variance: -650_000,   label: '-650.000đ'   },
  { code: 'SHIFT-A-0605', variance:  1_250_000, label: '+1.250.000đ' },
];

// ─── Governance alerts ────────────────────────────────────────────────────────

export interface GovernanceAlert {
  id: string;
  message: string;
  severity: AlertSeverity;
  module: string;
  action: string;
  route: string;
}

export const governanceAlerts: GovernanceAlert[] = [
  { id: 'GA-001', message: '12 hóa đơn chưa thanh toán trong tuần',              severity: 'HIGH',   module: 'Thanh toán',      action: 'Xem Thanh toán',      route: '/manager/payments'     },
  { id: 'GA-002', message: '7 yêu cầu hoàn tiền chờ duyệt',                      severity: 'HIGH',   module: 'Thanh toán',      action: 'Xem Thanh toán',      route: '/manager/payments'     },
  { id: 'GA-003', message: '6 điều chỉnh quyền lợi thủ công chờ quản lý',        severity: 'HIGH',   module: 'Sổ quyền lợi',    action: 'Xem Sổ quyền lợi',   route: '/manager/entitlements' },
  { id: 'GA-004', message: '9 care ticket quá hạn chưa được follow-up',           severity: 'MEDIUM', module: 'Chăm sóc',        action: 'Xem Chăm sóc',        route: '/manager/care'         },
  { id: 'GA-005', message: '3 ca lệch âm chưa giải trình đủ lý do',              severity: 'MEDIUM', module: 'Đối soát ca',     action: 'Xem Đối soát',        route: '/manager/shifts'       },
  { id: 'GA-006', message: '24 PT_SESSION gần hết quota trainer tuần này',        severity: 'LOW',    module: 'Sổ quyền lợi',    action: 'Xem Sổ quyền lợi',   route: '/manager/entitlements' },
];

// ─── Branch report ────────────────────────────────────────────────────────────

export interface BranchReportRow {
  branch: string;
  revenue: string;
  activeMembers: number;
  checkins: number;
  churnRate: string;
  debt: string;
  shiftVariance: string;
  status: 'GOOD' | 'WARN' | 'ALERT';
}

export const branchReport: BranchReportRow[] = [
  {
    branch: 'FitCore Q.1',
    revenue: '645tr',
    activeMembers: 578,
    checkins: 5210,
    churnRate: '2.8%',
    debt: '14.500.000đ',
    shiftVariance: '-350.000đ',
    status: 'WARN',
  },
  {
    branch: 'FitCore Q.3',
    revenue: '382tr',
    activeMembers: 318,
    checkins: 2940,
    churnRate: '3.1%',
    debt: '9.200.000đ',
    shiftVariance: '0đ',
    status: 'GOOD',
  },
  {
    branch: 'FitCore Q.7',
    revenue: '222tr',
    activeMembers: 149,
    checkins: 1692,
    churnRate: '4.6%',
    debt: '8.800.000đ',
    shiftVariance: '-750.000đ',
    status: 'ALERT',
  },
];

// ─── Action recommendations ───────────────────────────────────────────────────

export interface ActionRecommendation {
  id: string;
  title: string;
  reason: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  module: string;
}

export const actionRecommendations: ActionRecommendation[] = [
  { id: 'AR-001', title: 'Tăng lớp nhóm khung 18:00–20:00',            reason: 'Check-in quá tải, 790 lượt/ngày',           priority: 'HIGH',   module: 'Vận hành'     },
  { id: 'AR-002', title: 'Ưu tiên gọi 18 hội viên hôm nay',            reason: 'Care ticket có deadline trong ngày',         priority: 'HIGH',   module: 'Chăm sóc'     },
  { id: 'AR-003', title: 'Duyệt 7 refund pending trước cuối ngày',      reason: 'Ảnh hưởng reconciliation ca tối',           priority: 'HIGH',   module: 'Thanh toán'   },
  { id: 'AR-004', title: 'Kiểm tra 6 manual adjustment quyền lợi',      reason: 'Chờ phê duyệt trong Sổ quyền lợi',         priority: 'MEDIUM', module: 'Quyền lợi'    },
  { id: 'AR-005', title: 'Xử lý ca SHIFT-B-0605 lệch -1.600.000đ',      reason: 'Chờ giải trình và phê duyệt',              priority: 'MEDIUM', module: 'Đối soát'     },
  { id: 'AR-006', title: 'Nhắc nợ nhóm quá hạn trên 7 ngày',           reason: '12 hội viên công nợ chưa thanh toán',       priority: 'LOW',    module: 'Thanh toán'   },
];

// ─── Business rules ───────────────────────────────────────────────────────────

export const reportBusinessRules: string[] = [
  'Báo cáo chỉ tổng hợp dữ liệu, không chỉnh sửa trực tiếp nghiệp vụ.',
  'Doanh thu chỉ tính hóa đơn PAID; PARTIAL/UNPAID tách riêng trong cảnh báo.',
  'Tiền mặt trong ca lấy từ Payment CASH có gắn Shift — không tính CARD/TRANSFER.',
  'Churn rate tính trên hội viên active và care ticket đang theo dõi.',
  'Entitlement balance lấy từ bảng Entitlement; biến động lấy từ UsageLedger.',
  'Cảnh báo phải liên kết về module gốc để xử lý — báo cáo không thay thế module.',
  'Mọi thao tác duyệt/điều chỉnh vẫn thực hiện ở module nghiệp vụ tương ứng.',
];
