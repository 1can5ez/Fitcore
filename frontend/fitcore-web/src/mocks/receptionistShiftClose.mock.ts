// Mock data — Receptionist Shift Close / Đóng ca

export type ShiftCloseStatus = 'OPEN' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
export type PaymentMethod = 'CASH' | 'CARD' | 'TRANSFER';
export type TransactionType = 'COLLECT' | 'REFUND';

export interface ShiftTransaction {
  id: string;
  invoiceCode: string;
  memberName: string;
  memberCode: string;
  type: string;
  amount: number;
  amountLabel: string;
  method: PaymentMethod;
  status: string;
  note: string;
  affectsExpected: boolean;
}

export interface ShiftCloseSummary {
  shiftCode: string;
  staffName: string;
  staffRole: string;
  branch: string;
  openTime: string;
  closeTime: string;
  status: ShiftCloseStatus;
  openingCash: number;
  openingCashLabel: string;
  openNote: string;
  totalInvoices: number;
  expectedCash: number;
  expectedCashLabel: string;
  cardTransfer: number;
  cardTransferLabel: string;
  refundPending: number;
  refundPendingLabel: string;
  cashInvoiceCount: number;
  cashRefundAmount: number;
  cashRefundLabel: string;
}

export interface RecentShiftRow {
  shiftCode: string;
  date: string;
  timeRange: string;
  expected: string;
  actual: string;
  variance: string;
  varianceAmount: number;
  status: ShiftCloseStatus;
}

// ─── Current shift ─────────────────────────────────────────────────────────────

export const currentShift: ShiftCloseSummary = {
  shiftCode:         'SHIFT-A-1205',
  staffName:         'Nguyễn Hà Anh',
  staffRole:         'RECEPTIONIST',
  branch:            'FitCore Q.1',
  openTime:          '06:00',
  closeTime:         '14:00',
  status:            'OPEN',
  openingCash:       2_000_000,
  openingCashLabel:  '2.000.000đ',
  openNote:          'Ca sáng, quầy chính',
  totalInvoices:     18,
  expectedCash:      15_500_000,
  expectedCashLabel: '15.500.000đ',
  cardTransfer:      7_850_000,
  cardTransferLabel: '7.850.000đ',
  refundPending:     850_000,
  refundPendingLabel: '850.000đ',
  cashInvoiceCount:  7,
  cashRefundAmount:  850_000,
  cashRefundLabel:   '850.000đ',
};

// ─── Transactions ──────────────────────────────────────────────────────────────

export const shiftTransactions: ShiftTransaction[] = [
  {
    id: 'TX-001',
    invoiceCode: 'INV-24051202',
    memberName: 'Lê Quang Huy',
    memberCode: 'FC-000125',
    type: 'Thu gói Elite',
    amount: 9_250_000,
    amountLabel: '9.250.000đ',
    method: 'CASH',
    status: 'PAID',
    note: 'Elite 12 Tháng — thanh toán đầy đủ',
    affectsExpected: true,
  },
  {
    id: 'TX-002',
    invoiceCode: 'INV-24051203',
    memberName: 'Hoàng Đức Duy',
    memberCode: 'FC-000127',
    type: 'Thu bổ sung',
    amount: 500_000,
    amountLabel: '500.000đ',
    method: 'CASH',
    status: 'PAID',
    note: 'Thanh toán nợ cũ',
    affectsExpected: true,
  },
  {
    id: 'TX-003',
    invoiceCode: 'INV-24051204',
    memberName: 'Trần Thị Bích Ngọc',
    memberCode: 'FC-000124',
    type: 'PT Session',
    amount: 2_400_000,
    amountLabel: '2.400.000đ',
    method: 'TRANSFER',
    status: 'PAID',
    note: 'Chuyển khoản VietinBank — không tính cash',
    affectsExpected: false,
  },
  {
    id: 'TX-004',
    invoiceCode: 'INV-24051205',
    memberName: 'Nguyễn Văn An',
    memberCode: 'FC-000123',
    type: 'Premium 12 Tháng',
    amount: 12_000_000,
    amountLabel: '12.000.000đ',
    method: 'CARD',
    status: 'PAID',
    note: 'Thẻ Visa — không tính cash',
    affectsExpected: false,
  },
  {
    id: 'TX-005',
    invoiceCode: 'REF-24051206',
    memberName: 'Nguyễn Hữu Phát',
    memberCode: 'FC-000132',
    type: 'Hoàn tiền',
    amount: -850_000,
    amountLabel: '-850.000đ',
    method: 'CASH',
    status: 'REFUND_PENDING',
    note: 'Chờ quản lý duyệt hoàn tiền',
    affectsExpected: false,
  },
];

// ─── Recent shifts ─────────────────────────────────────────────────────────────

export const recentShifts: RecentShiftRow[] = [
  {
    shiftCode: 'SHIFT-A-1105',
    date: '11/05/2025',
    timeRange: '06:00–14:00',
    expected: '14.200.000đ',
    actual: '14.200.000đ',
    variance: '0đ',
    varianceAmount: 0,
    status: 'APPROVED',
  },
  {
    shiftCode: 'SHIFT-A-1005',
    date: '10/05/2025',
    timeRange: '06:00–14:00',
    expected: '13.800.000đ',
    actual: '13.650.000đ',
    variance: '-150.000đ',
    varianceAmount: -150_000,
    status: 'APPROVED',
  },
  {
    shiftCode: 'SHIFT-A-0905',
    date: '09/05/2025',
    timeRange: '06:00–14:00',
    expected: '15.000.000đ',
    actual: '15.000.000đ',
    variance: '0đ',
    varianceAmount: 0,
    status: 'APPROVED',
  },
];

// ─── Status helpers ────────────────────────────────────────────────────────────

export const shiftStatusLabel: Record<ShiftCloseStatus, string> = {
  OPEN:           'Đang mở',
  PENDING_REVIEW: 'Chờ duyệt',
  APPROVED:       'Đã duyệt',
  REJECTED:       'Bị từ chối',
};

export const shiftStatusTone: Record<ShiftCloseStatus, string> = {
  OPEN:           'text-blue-700 bg-blue-50 border-blue-200',
  PENDING_REVIEW: 'text-amber-700 bg-amber-50 border-amber-200',
  APPROVED:       'text-emerald-700 bg-emerald-50 border-emerald-200',
  REJECTED:       'text-rose-700 bg-rose-50 border-rose-200',
};

export const methodLabel: Record<PaymentMethod, string> = {
  CASH:     'Tiền mặt',
  CARD:     'Thẻ',
  TRANSFER: 'Chuyển khoản',
};

// ─── Business rules ────────────────────────────────────────────────────────────

export const shiftCloseBusinessRules: string[] = [
  'Lễ tân chỉ gửi đối soát — không được tự duyệt ca.',
  'Tiền mặt phải gắn với ca đang mở để tính expected_cash.',
  'CARD và chuyển khoản không tính vào cash drawer.',
  'Nếu chênh lệch khác 0 bắt buộc nhập lý do giải trình.',
  'Sau khi gửi, ca chuyển sang trạng thái PENDING_REVIEW.',
  'Quản lý duyệt/từ chối ở màn Ca trực & Đối soát.',
  'Không xóa ca đã đóng; chỉ cập nhật trạng thái và lưu lý do.',
];
