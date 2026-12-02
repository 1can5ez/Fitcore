// Mock data — Manager Shift Reconciliation / Ca trực & Đối soát

export type ShiftStatus = 'OPEN' | 'CLOSED' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
export type ShiftPeriod = 'A' | 'B' | 'C';
export type PaymentMethod = 'CASH' | 'CARD' | 'TRANSFER';
export type TxStatus = 'PAID' | 'REFUND_PENDING';

export interface ShiftKpi {
  id: string;
  label: string;
  value: string;
  helper: string;
  tone: 'blue' | 'green' | 'red' | 'purple' | 'amber' | 'cyan';
}

export interface ShiftRow {
  id: string;
  shiftCode: string;
  date: string;
  period: ShiftPeriod;
  startTime: string;
  endTime: string;
  staffName: string;
  branch: string;
  expectedCash: number;
  actualCash: number;
  variance: number;
  reason: string;
  status: ShiftStatus;
  approver?: string;
  closedAt?: string;
  cashTxCount: number;
  refundTotal: number;
  notes: string;
}

export interface ShiftTransaction {
  id: string;
  invoiceCode: string;
  memberName: string;
  type: string;
  amount: number;
  method: PaymentMethod;
  status: TxStatus;
}

export interface ShiftVarianceItem {
  id: string;
  shiftCode: string;
  variance: number;
  reason: string;
  pendingStatus: 'PENDING_REVIEW' | 'AWAITING_REASON';
}

export interface ShiftAuditLog {
  id: string;
  actor: string;
  action: string;
  shiftCode: string;
  note: string;
  createdAt: string;
}

// ─── KPI ──────────────────────────────────────────────────────────────────────

export const shiftKpis: ShiftKpi[] = [
  { id: 'open',     label: 'Ca đang mở',          value: '3',            helper: 'Đang trong ca làm việc',              tone: 'blue'   },
  { id: 'pending',  label: 'Ca chờ đối soát',      value: '12',           helper: 'Cần quản lý xem xét duyệt',          tone: 'amber'  },
  { id: 'total_var',label: 'Tổng lệch tiền',       value: '-2.950.000đ',  helper: 'Tổng chênh lệch chưa duyệt',         tone: 'red'    },
  { id: 'var_pos',  label: 'Lệch dương',           value: '+1.250.000đ',  helper: 'Ca có dư hơn kỳ vọng',              tone: 'green'  },
  { id: 'var_neg',  label: 'Lệch âm',              value: '-4.200.000đ',  helper: 'Ca thiếu so với kỳ vọng',           tone: 'red'    },
  { id: 'approved', label: 'Đã duyệt hôm nay',     value: '8',            helper: 'Ca được duyệt trong ngày',           tone: 'cyan'   },
];

// ─── Shift rows ───────────────────────────────────────────────────────────────

export const shiftRows: ShiftRow[] = [
  {
    id: 'SH-001',
    shiftCode: 'SHIFT-A-0605',
    date: '06/05/2026',
    period: 'A',
    startTime: '06:00',
    endTime: '14:00',
    staffName: 'Nguyễn Thị Hường',
    branch: 'FitCore Q.1',
    expectedCash: 15_500_000,
    actualCash: 16_750_000,
    variance: 1_250_000,
    reason: 'Phát sinh thu thêm',
    status: 'PENDING_REVIEW',
    closedAt: '06/05/2026 14:05',
    cashTxCount: 7,
    refundTotal: 0,
    notes: 'Có thêm 1 hội viên thanh toán tiền mặt ngoài kế hoạch.',
  },
  {
    id: 'SH-002',
    shiftCode: 'SHIFT-B-0605',
    date: '06/05/2026',
    period: 'B',
    startTime: '14:00',
    endTime: '22:00',
    staffName: 'Phạm Văn Duy',
    branch: 'FitCore Q.1',
    expectedCash: 18_300_000,
    actualCash: 16_700_000,
    variance: -1_600_000,
    reason: 'Hủy gói, hoàn tiền',
    status: 'PENDING_REVIEW',
    closedAt: '06/05/2026 22:03',
    cashTxCount: 9,
    refundTotal: 1_600_000,
    notes: 'Hội viên Lê Văn Tùng yêu cầu hoàn gói Elite do chấn thương.',
  },
  {
    id: 'SH-003',
    shiftCode: 'SHIFT-C-0605',
    date: '06/05/2026',
    period: 'C',
    startTime: '22:00',
    endTime: '06:00',
    staffName: 'Lê Minh Quân',
    branch: 'FitCore Q.3',
    expectedCash: 8_700_000,
    actualCash: 8_700_000,
    variance: 0,
    reason: 'Khớp tiền',
    status: 'APPROVED',
    approver: 'Trần Bảo Ngọc',
    closedAt: '07/05/2026 06:02',
    cashTxCount: 4,
    refundTotal: 0,
    notes: '',
  },
  {
    id: 'SH-004',
    shiftCode: 'SHIFT-A-0705',
    date: '07/05/2026',
    period: 'A',
    startTime: '06:00',
    endTime: '14:00',
    staffName: 'Nguyễn Hà Anh',
    branch: 'FitCore Q.7',
    expectedCash: 14_200_000,
    actualCash: 13_450_000,
    variance: -750_000,
    reason: 'Thiếu tiền mặt',
    status: 'REJECTED',
    approver: 'Trần Bảo Ngọc',
    closedAt: '07/05/2026 14:08',
    cashTxCount: 6,
    refundTotal: 0,
    notes: 'Quản lý yêu cầu bổ sung biên lai tiền mặt bị thiếu.',
  },
  {
    id: 'SH-005',
    shiftCode: 'SHIFT-B-0705',
    date: '07/05/2026',
    period: 'B',
    startTime: '14:00',
    endTime: '22:00',
    staffName: 'Nguyễn Thị Hường',
    branch: 'FitCore Q.1',
    expectedCash: 21_000_000,
    actualCash: 21_000_000,
    variance: 0,
    reason: 'Khớp tiền',
    status: 'APPROVED',
    approver: 'Trần Bảo Ngọc',
    closedAt: '07/05/2026 22:01',
    cashTxCount: 11,
    refundTotal: 0,
    notes: '',
  },
];

// ─── Transactions in shift (for SHIFT-A-0605) ─────────────────────────────────

export const shiftTransactions: ShiftTransaction[] = [
  {
    id: 'TX-001',
    invoiceCode: 'INV-24051202',
    memberName: 'Lê Quang Huy',
    type: 'Thu gói Elite',
    amount: 9_250_000,
    method: 'CASH',
    status: 'PAID',
  },
  {
    id: 'TX-002',
    invoiceCode: 'INV-24051203',
    memberName: 'Hoàng Đức Duy',
    type: 'Thu bổ sung',
    amount: 500_000,
    method: 'CASH',
    status: 'PAID',
  },
  {
    id: 'TX-003',
    invoiceCode: 'REF-24051205',
    memberName: 'Nguyễn Hữu Phát',
    type: 'Hoàn tiền',
    amount: -850_000,
    method: 'CASH',
    status: 'REFUND_PENDING',
  },
  {
    id: 'TX-004',
    invoiceCode: 'INV-24051207',
    memberName: 'Trần Bích Ngọc',
    type: 'PT Session',
    amount: 2_400_000,
    method: 'TRANSFER',
    status: 'PAID',
  },
];

// ─── Variance items pending ────────────────────────────────────────────────────

export const shiftVarianceItems: ShiftVarianceItem[] = [
  { id: 'VI-001', shiftCode: 'SHIFT-B-0605', variance: -1_600_000, reason: 'Hủy gói, hoàn tiền',      pendingStatus: 'PENDING_REVIEW'  },
  { id: 'VI-002', shiftCode: 'SHIFT-A-0805', variance: -650_000,   reason: 'Chờ bổ sung lý do',        pendingStatus: 'AWAITING_REASON' },
  { id: 'VI-003', shiftCode: 'SHIFT-A-0605', variance: 1_250_000,  reason: 'Phát sinh thu thêm',       pendingStatus: 'PENDING_REVIEW'  },
];

// ─── Audit log ────────────────────────────────────────────────────────────────

export const shiftAuditLogs: ShiftAuditLog[] = [
  { id: 'AL-001', actor: 'Trần Bảo Ngọc', action: 'APPROVE_SHIFT_CLOSE',     shiftCode: 'SHIFT-C-0605', note: 'Khớp tiền, duyệt tự động',             createdAt: '07/05/2026 06:10' },
  { id: 'AL-002', actor: 'Trần Bảo Ngọc', action: 'REJECT_SHIFT_CLOSE',      shiftCode: 'SHIFT-A-0705', note: 'Thiếu tiền mặt, cần kiểm tra biên lai', createdAt: '07/05/2026 14:30' },
  { id: 'AL-003', actor: 'Phạm Văn Duy',  action: 'SUBMIT_SHIFT_CLOSE',      shiftCode: 'SHIFT-B-0605', note: 'Gửi đối soát ca B 06/05',               createdAt: '06/05/2026 22:05' },
  { id: 'AL-004', actor: 'Hệ thống',      action: 'CALCULATE_EXPECTED_CASH', shiftCode: 'SHIFT-B-0605', note: 'Tính expected_cash từ 9 giao dịch CASH', createdAt: '06/05/2026 22:00' },
];

// ─── Business rules ───────────────────────────────────────────────────────────

export const shiftBusinessRules: string[] = [
  'Thanh toán CASH phải gắn ca đang mở để tính expected_cash.',
  'CARD / TRANSFER không tính vào cash drawer — chỉ để đối chiếu.',
  'actual_cash do nhân sự nhập thủ công khi đóng ca.',
  'variance = actual_cash − expected_cash; khác 0 bắt buộc nhập lý do.',
  'Người đóng ca không được tự duyệt đối soát (maker-checker).',
  'Quản lý duyệt hoặc từ chối phải ghi AuditLog đầy đủ.',
  'Không xóa ca đã đóng — chỉ cập nhật trạng thái và lưu lý do.',
];
