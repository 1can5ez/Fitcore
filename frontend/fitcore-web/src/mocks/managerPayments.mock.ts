export type PaymentStatus = 'PAID' | 'UNPAID' | 'PARTIAL' | 'REFUND_PENDING' | 'REFUNDED';
export type PaymentMethod = 'CASH' | 'TRANSFER' | 'CARD' | 'REFUND';
export type RefundStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

// ─── KPI ─────────────────────────────────────────────────────────────────────
export const paymentsKpis = [
  { label: 'Doanh thu tháng',        value: '1,24 tỷ đồng',    helper: '+8,4% so tháng trước',      tone: 'green',  icon: 'revenue'  },
  { label: 'Hóa đơn PAID',           value: '426',             helper: 'Trong 30 ngày gần đây',     tone: 'blue',   icon: 'paid'     },
  { label: 'Công nợ còn lại',        value: '32.500.000đ',     helper: '18 hóa đơn chưa thu đủ',   tone: 'red',    icon: 'debt'     },
  { label: 'Chờ thanh toán',         value: '18 hóa đơn',      helper: 'Cần thu trong tuần này',    tone: 'amber',  icon: 'pending'  },
  { label: 'Hoàn tiền chờ duyệt',    value: '7',               helper: '3 yêu cầu quá hạn 2 ngày', tone: 'purple', icon: 'refund'   },
  { label: 'Tiền mặt trong ca',      value: '15.500.000đ',     helper: 'Ca A đang mở',              tone: 'cyan',   icon: 'cash'     },
] as const;

// ─── Invoice rows ─────────────────────────────────────────────────────────────
export interface InvoiceRow {
  id: string;
  code: string;
  memberName: string;
  memberCode: string;
  package: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  shift: string;
  createdBy: string;
  date: string;
}

export const invoiceRows: InvoiceRow[] = [
  {
    id: '1',
    code: 'INV-24051201',
    memberName: 'Nguyễn Văn An',
    memberCode: 'HV-0042',
    package: 'Premium 12 Tháng',
    totalAmount: 12000000,
    paidAmount: 12000000,
    remainingAmount: 0,
    method: 'TRANSFER',
    status: 'PAID',
    shift: 'Ca A',
    createdBy: 'Nguyễn Hà Anh',
    date: '12/05/2025',
  },
  {
    id: '2',
    code: 'INV-24051202',
    memberName: 'Lê Quang Huy',
    memberCode: 'HV-0071',
    package: 'Elite 12 Tháng',
    totalAmount: 18000000,
    paidAmount: 9000000,
    remainingAmount: 9000000,
    method: 'CASH',
    status: 'PARTIAL',
    shift: 'Ca B',
    createdBy: 'Trần Thị Hường',
    date: '12/05/2025',
  },
  {
    id: '3',
    code: 'INV-24051203',
    memberName: 'Hoàng Đức Duy',
    memberCode: 'HV-0088',
    package: 'Gold 12 Tháng',
    totalAmount: 9600000,
    paidAmount: 0,
    remainingAmount: 9600000,
    method: 'CASH',
    status: 'UNPAID',
    shift: '—',
    createdBy: 'Nguyễn Hà Anh',
    date: '11/05/2025',
  },
  {
    id: '4',
    code: 'INV-24051204',
    memberName: 'Trần Thị Bích Ngọc',
    memberCode: 'HV-0033',
    package: 'PT Session 10 buổi',
    totalAmount: 8500000,
    paidAmount: 8500000,
    remainingAmount: 0,
    method: 'CARD',
    status: 'PAID',
    shift: '—',
    createdBy: 'Lê Văn Minh',
    date: '11/05/2025',
  },
  {
    id: '5',
    code: 'REF-24051205',
    memberName: 'Nguyễn Hữu Phát',
    memberCode: 'HV-0059',
    package: 'Hoàn tiền gói Silver',
    totalAmount: -4200000,
    paidAmount: -4200000,
    remainingAmount: 0,
    method: 'REFUND',
    status: 'REFUND_PENDING',
    shift: '—',
    createdBy: 'Trần Bảo Ngọc',
    date: '10/05/2025',
  },
  {
    id: '6',
    code: 'INV-24051206',
    memberName: 'Phạm Minh Châu',
    memberCode: 'HV-0104',
    package: 'Gia hạn 3 tháng',
    totalAmount: 3200000,
    paidAmount: 0,
    remainingAmount: 3200000,
    method: 'CASH',
    status: 'UNPAID',
    shift: '—',
    createdBy: 'Nguyễn Hà Anh',
    date: '10/05/2025',
  },
];

// ─── Detail panel ─────────────────────────────────────────────────────────────
export interface RefundRequest {
  refundCode: string;
  amount: number;
  reason: string;
  requestedBy: string;
  requestedAt: string;
  status: RefundStatus;
}

export interface InvoiceDetail {
  code: string;
  memberName: string;
  memberCode: string;
  memberPhone: string;
  package: string;
  date: string;
  paidAmount: number;
  method: PaymentMethod;
  shift: string;
  createdBy: string;
  status: PaymentStatus;
  refund?: RefundRequest;
}

export const invoiceDetails: Record<string, InvoiceDetail> = {
  '1': {
    code: 'INV-24051201',
    memberName: 'Nguyễn Văn An',
    memberCode: 'HV-0042',
    memberPhone: '0901 234 567',
    package: 'Premium 12 Tháng',
    date: '12/05/2025 09:34',
    paidAmount: 12000000,
    method: 'TRANSFER',
    shift: 'Ca A — 06:00–14:00',
    createdBy: 'Nguyễn Hà Anh',
    status: 'PAID',
  },
  '2': {
    code: 'INV-24051202',
    memberName: 'Lê Quang Huy',
    memberCode: 'HV-0071',
    memberPhone: '0912 345 678',
    package: 'Elite 12 Tháng',
    date: '12/05/2025 14:22',
    paidAmount: 9000000,
    method: 'CASH',
    shift: 'Ca B — 14:00–22:00',
    createdBy: 'Trần Thị Hường',
    status: 'PARTIAL',
  },
  '3': {
    code: 'INV-24051203',
    memberName: 'Hoàng Đức Duy',
    memberCode: 'HV-0088',
    memberPhone: '0977 456 789',
    package: 'Gold 12 Tháng',
    date: '11/05/2025 10:05',
    paidAmount: 0,
    method: 'CASH',
    shift: '—',
    createdBy: 'Nguyễn Hà Anh',
    status: 'UNPAID',
  },
  '4': {
    code: 'INV-24051204',
    memberName: 'Trần Thị Bích Ngọc',
    memberCode: 'HV-0033',
    memberPhone: '0938 567 890',
    package: 'PT Session 10 buổi',
    date: '11/05/2025 11:50',
    paidAmount: 8500000,
    method: 'CARD',
    shift: '—',
    createdBy: 'Lê Văn Minh',
    status: 'PAID',
  },
  '5': {
    code: 'REF-24051205',
    memberName: 'Nguyễn Hữu Phát',
    memberCode: 'HV-0059',
    memberPhone: '0965 678 901',
    package: 'Silver 6 Tháng (gốc)',
    date: '10/05/2025 15:40',
    paidAmount: 4200000,
    method: 'REFUND',
    shift: '—',
    createdBy: 'Trần Bảo Ngọc',
    status: 'REFUND_PENDING',
    refund: {
      refundCode: 'REF-24051205',
      amount: 4200000,
      reason: 'Hội viên bị chấn thương nặng, không thể tiếp tục tập trong 3 tháng còn lại.',
      requestedBy: 'Trần Bảo Ngọc (Lễ tân)',
      requestedAt: '10/05/2025 15:40',
      status: 'PENDING',
    },
  },
  '6': {
    code: 'INV-24051206',
    memberName: 'Phạm Minh Châu',
    memberCode: 'HV-0104',
    memberPhone: '0987 789 012',
    package: 'Gia hạn 3 tháng',
    date: '10/05/2025 08:18',
    paidAmount: 0,
    method: 'CASH',
    shift: '—',
    createdBy: 'Nguyễn Hà Anh',
    status: 'UNPAID',
  },
};

// ─── Công nợ cần xử lý ────────────────────────────────────────────────────────
export const debtItems = [
  {
    memberName: 'Lê Quang Huy',
    memberCode: 'HV-0071',
    invoiceCode: 'INV-24051202',
    amount: 9000000,
    dueDays: 0,
    note: 'Thanh toán một phần — còn nợ 9.000.000đ',
    status: 'PARTIAL' as PaymentStatus,
  },
  {
    memberName: 'Hoàng Đức Duy',
    memberCode: 'HV-0088',
    invoiceCode: 'INV-24051203',
    amount: 9600000,
    dueDays: 1,
    note: 'Quá hạn 1 ngày — chưa thu bất kỳ khoản nào',
    status: 'UNPAID' as PaymentStatus,
  },
  {
    memberName: 'Phạm Minh Châu',
    memberCode: 'HV-0104',
    invoiceCode: 'INV-24051206',
    amount: 3200000,
    dueDays: 2,
    note: 'Quá hạn 2 ngày — hội viên chưa liên hệ lại',
    status: 'UNPAID' as PaymentStatus,
  },
  {
    memberName: 'Nguyễn Thị Thu Hà',
    memberCode: 'HV-0027',
    invoiceCode: 'INV-24050889',
    amount: 6000000,
    dueDays: 12,
    note: 'Quá hạn 12 ngày — đã nhắc 2 lần',
    status: 'UNPAID' as PaymentStatus,
  },
];

// ─── Hoàn tiền chờ duyệt ────────────────────────────────────────────────────
export const pendingRefunds = [
  {
    refundCode: 'REF-24051205',
    memberName: 'Nguyễn Hữu Phát',
    memberCode: 'HV-0059',
    amount: 4200000,
    requestedBy: 'Trần Bảo Ngọc',
    reason: 'Chấn thương — không thể tập 3 tháng còn lại',
    createdAt: '10/05/2025 15:40',
  },
  {
    refundCode: 'REF-24051198',
    memberName: 'Vũ Thị Lan',
    memberCode: 'HV-0015',
    amount: 2800000,
    requestedBy: 'Lê Văn Minh',
    reason: 'Hội viên chuyển công tác xa, không sử dụng được',
    createdAt: '09/05/2025 10:15',
  },
  {
    refundCode: 'REF-24051183',
    memberName: 'Bùi Trọng Hiếu',
    memberCode: 'HV-0093',
    amount: 5600000,
    requestedBy: 'Nguyễn Hà Anh',
    reason: 'PT phụ trách nghỉ việc, hội viên yêu cầu hoàn phần dư',
    createdAt: '07/05/2025 16:30',
  },
];

// ─── Đối soát theo ca ────────────────────────────────────────────────────────
export const shiftReconciliation = [
  {
    shift: 'Ca A — 06:00–14:00',
    date: '12/05/2025',
    receptionist: 'Nguyễn Hà Anh',
    expectedCash: 15500000,
    actualCash: 15500000,
    diff: 0,
    status: 'Khớp' as const,
  },
  {
    shift: 'Ca B — 14:00–22:00',
    date: '11/05/2025',
    receptionist: 'Trần Thị Hường',
    expectedCash: 12200000,
    actualCash: 11800000,
    diff: -400000,
    status: 'Chênh lệch' as const,
  },
  {
    shift: 'Ca C — 06:00–14:00',
    date: '11/05/2025',
    receptionist: 'Lê Văn Minh',
    expectedCash: 8400000,
    actualCash: 8400000,
    diff: 0,
    status: 'Khớp' as const,
  },
];

// ─── Audit log ───────────────────────────────────────────────────────────────
export const paymentAuditLogs = [
  {
    actor: 'Trần Bảo Ngọc',
    action: 'Tạo yêu cầu hoàn tiền',
    target: 'REF-24051205',
    note: 'Chấn thương — hội viên HV-0059',
    time: 'Hôm nay 15:40',
  },
  {
    actor: 'Nguyễn Thị Hường',
    action: 'Tạo hóa đơn',
    target: 'INV-24051202',
    note: 'Bán gói Elite 12 Tháng — thanh toán một phần',
    time: 'Hôm nay 14:22',
  },
  {
    actor: 'Nguyễn Hà Anh',
    action: 'Xác nhận thanh toán',
    target: 'INV-24051201',
    note: 'Chuyển khoản — PAID đầy đủ',
    time: 'Hôm nay 09:34',
  },
  {
    actor: 'Hệ thống',
    action: 'Kích hoạt gói',
    target: 'PKG-000418',
    note: 'MemberPackage ACTIVE sau PAID — HV-0042',
    time: 'Hôm nay 09:34',
  },
  {
    actor: 'manager01',
    action: 'Từ chối hoàn tiền',
    target: 'REF-24051177',
    note: 'Không đủ điều kiện theo chính sách',
    time: 'Hôm qua 17:05',
  },
];

// ─── Business notes ───────────────────────────────────────────────────────────
export const paymentBusinessNotes = [
  'Hóa đơn PAID → kích hoạt MemberPackage và sinh Entitlement tương ứng.',
  'Hóa đơn PARTIAL/UNPAID → gói chưa active, hội viên không check-in được.',
  'Thanh toán CASH phải gắn với Shift đang mở để phục vụ đối soát cuối ca.',
  'CARD/TRANSFER không cần Shift — Payment.shift = null là hợp lệ.',
  'Duyệt hoàn tiền bắt buộc tạo AuditLog — chỉ MANAGER có quyền duyệt.',
  'Không xóa hóa đơn đã phát sinh thanh toán — chỉ đổi trạng thái hoặc tạo REF.',
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
export function formatVnd(amount: number): string {
  const abs = Math.abs(amount).toLocaleString('vi-VN');
  return amount < 0 ? `-${abs}đ` : `${abs}đ`;
}
