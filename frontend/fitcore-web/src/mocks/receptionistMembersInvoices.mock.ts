// ─── Types ───────────────────────────────────────────────────────────────────

export type ReceptionistMemberStatus = 'ACTIVE' | 'FROZEN' | 'EXPIRED' | 'DEBT';
export type ReceptionistInvoiceStatus = 'PAID' | 'PARTIAL' | 'UNPAID' | 'REFUND_PENDING';
export type ReceptionistPaymentMethod = 'CASH' | 'TRANSFER' | 'CARD' | 'REFUND';

export interface ReceptionistMemberEntitlement {
  type: string;
  used: number;
  total: number;
}

export interface ReceptionistMemberRow {
  id: string;
  memberCode: string;
  name: string;
  phone: string;
  status: ReceptionistMemberStatus;
  packageName: string;
  debt: number;
  entitlementSummary: string;
  lastCheckin: string;
}

export interface ReceptionistMemberDetail {
  id: string;
  memberCode: string;
  name: string;
  phone: string;
  email: string;
  dob: string;
  gender: string;
  source: string;
  status: ReceptionistMemberStatus;
  packageName: string;
  packageStart: string;
  packageEnd: string;
  daysLeft: number;
  assignedPT: string;
  entitlements: ReceptionistMemberEntitlement[];
  debt: number;
  paymentStatus: string;
  lastCheckin: string;
}

export interface ReceptionistInvoiceRow {
  id: string;
  memberId: string;
  memberName: string;
  content: string;
  total: number;
  collected: number;
  debt: number;
  method: ReceptionistPaymentMethod;
  status: ReceptionistInvoiceStatus;
  shift: string;
}

export interface ReceptionistInvoiceServiceLine {
  service: string;
  qty: number;
  unitPrice: number;
  total: number;
}

export interface ReceptionistInvoiceDetail {
  id: string;
  memberName: string;
  memberCode: string;
  createdAt: string;
  createdBy: string;
  branch: string;
  shift: string;
  status: ReceptionistInvoiceStatus;
  total: number;
  collected: number;
  debt: number;
  method: ReceptionistPaymentMethod;
  paymentNote: string;
  lines: ReceptionistInvoiceServiceLine[];
}

export interface ReceptionistDebtAlert {
  id: string;
  memberName: string;
  memberCode: string;
  amount: number;
  description: string;
  overdueDays?: number;
}

export interface ReceptionistShiftTransaction {
  time: string;
  action: string;
  memberName: string;
  amount?: number;
}

// ─── KPI — Members Page ───────────────────────────────────────────────────────

export const membersKpis = [
  { id: 'active', label: 'Hội viên active', value: '1.045', helper: 'Đang hoạt động', tone: 'green' },
  { id: 'checkin_today', label: 'Check-in hôm nay', value: '312', helper: 'Lượt check-in trong ngày', tone: 'blue' },
  { id: 'expiring', label: 'Sắp hết hạn', value: '24', helper: 'Trong 7 ngày tới', tone: 'amber' },
  { id: 'debt', label: 'Có công nợ', value: '112', helper: 'Cần xử lý', tone: 'red' },
  { id: 'need_support', label: 'Cần hỗ trợ', value: '18', helper: 'Care ticket mở', tone: 'purple' },
] as const;

// ─── Member Rows ──────────────────────────────────────────────────────────────

export const memberRows: ReceptionistMemberRow[] = [
  {
    id: 'MEM-001',
    memberCode: 'FC-000123',
    name: 'Nguyễn Văn An',
    phone: '0901234501',
    status: 'ACTIVE',
    packageName: 'Premium 12 Tháng',
    debt: 0,
    entitlementSummary: 'PT 4/12 · Lớp 8/20',
    lastCheckin: 'Hôm nay 07:42',
  },
  {
    id: 'MEM-002',
    memberCode: 'FC-000124',
    name: 'Trần Thị Bích Ngọc',
    phone: '0901234502',
    status: 'FROZEN',
    packageName: 'Gold 6 Tháng',
    debt: 0,
    entitlementSummary: 'Guest pass 3/4',
    lastCheckin: '2 ngày trước',
  },
  {
    id: 'MEM-003',
    memberCode: 'FC-000125',
    name: 'Lê Quang Huy',
    phone: '0901234503',
    status: 'ACTIVE',
    packageName: 'Elite 12 Tháng',
    debt: 250000,
    entitlementSummary: 'PT 2/10',
    lastCheckin: 'Hôm nay 19:15',
  },
  {
    id: 'MEM-004',
    memberCode: 'FC-000126',
    name: 'Phạm Minh Châu',
    phone: '0901234504',
    status: 'EXPIRED',
    packageName: 'Silver 3 Tháng',
    debt: 0,
    entitlementSummary: 'PT 4/4',
    lastCheckin: '15 ngày trước',
  },
  {
    id: 'MEM-005',
    memberCode: 'FC-000127',
    name: 'Hoàng Đức Duy',
    phone: '0901234505',
    status: 'DEBT',
    packageName: 'Gold 12 Tháng',
    debt: 1450000,
    entitlementSummary: 'PT 1/6',
    lastCheckin: 'Hôm nay 06:30',
  },
];

// ─── Member Details ───────────────────────────────────────────────────────────

export const memberDetails: Record<string, ReceptionistMemberDetail> = {
  'MEM-001': {
    id: 'MEM-001',
    memberCode: 'FC-000123',
    name: 'Nguyễn Văn An',
    phone: '0901234501',
    email: 'an.nguyen@email.com',
    dob: '15/03/1990',
    gender: 'Nam',
    source: 'Bạn bè giới thiệu',
    status: 'ACTIVE',
    packageName: 'Premium 12 Tháng',
    packageStart: '01/06/2024',
    packageEnd: '01/06/2025',
    daysLeft: 211,
    assignedPT: 'Trần Minh PT',
    entitlements: [
      { type: 'GYM_ACCESS', used: 0, total: 365 },
      { type: 'PT_SESSION', used: 8, total: 12 },
      { type: 'GROUP_CLASS', used: 12, total: 20 },
      { type: 'BODY_METRICS', used: 2, total: 4 },
    ],
    debt: 0,
    paymentStatus: 'Đã thanh toán đủ',
    lastCheckin: 'Hôm nay 07:42',
  },
  'MEM-002': {
    id: 'MEM-002',
    memberCode: 'FC-000124',
    name: 'Trần Thị Bích Ngọc',
    phone: '0901234502',
    email: 'ngoc.tran@email.com',
    dob: '20/07/1995',
    gender: 'Nữ',
    source: 'Tự đến',
    status: 'FROZEN',
    packageName: 'Gold 6 Tháng',
    packageStart: '01/03/2025',
    packageEnd: '01/09/2025',
    daysLeft: 45,
    assignedPT: '—',
    entitlements: [
      { type: 'GYM_ACCESS', used: 0, total: 180 },
      { type: 'GUEST_PASS', used: 1, total: 4 },
    ],
    debt: 0,
    paymentStatus: 'Đã thanh toán đủ',
    lastCheckin: '2 ngày trước',
  },
  'MEM-003': {
    id: 'MEM-003',
    memberCode: 'FC-000125',
    name: 'Lê Quang Huy',
    phone: '0901234503',
    email: 'huy.le@email.com',
    dob: '05/11/1988',
    gender: 'Nam',
    source: 'Facebook',
    status: 'ACTIVE',
    packageName: 'Elite 12 Tháng',
    packageStart: '01/12/2024',
    packageEnd: '01/12/2025',
    daysLeft: 180,
    assignedPT: 'Nguyễn Hoàng PT',
    entitlements: [
      { type: 'GYM_ACCESS', used: 0, total: 365 },
      { type: 'PT_SESSION', used: 8, total: 10 },
    ],
    debt: 250000,
    paymentStatus: 'Còn nợ 250.000đ',
    lastCheckin: 'Hôm nay 19:15',
  },
  'MEM-004': {
    id: 'MEM-004',
    memberCode: 'FC-000126',
    name: 'Phạm Minh Châu',
    phone: '0901234504',
    email: 'chau.pham@email.com',
    dob: '12/09/1992',
    gender: 'Nữ',
    source: 'Google Ads',
    status: 'EXPIRED',
    packageName: 'Silver 3 Tháng',
    packageStart: '01/01/2025',
    packageEnd: '01/04/2025',
    daysLeft: 0,
    assignedPT: 'Trần Minh PT',
    entitlements: [
      { type: 'PT_SESSION', used: 4, total: 4 },
    ],
    debt: 0,
    paymentStatus: 'Đã thanh toán đủ',
    lastCheckin: '15 ngày trước',
  },
  'MEM-005': {
    id: 'MEM-005',
    memberCode: 'FC-000127',
    name: 'Hoàng Đức Duy',
    phone: '0901234505',
    email: 'duy.hoang@email.com',
    dob: '28/02/1985',
    gender: 'Nam',
    source: 'Người thân',
    status: 'DEBT',
    packageName: 'Gold 12 Tháng',
    packageStart: '01/01/2025',
    packageEnd: '01/01/2026',
    daysLeft: 120,
    assignedPT: 'Lê Hoàng PT',
    entitlements: [
      { type: 'GYM_ACCESS', used: 0, total: 365 },
      { type: 'PT_SESSION', used: 5, total: 6 },
    ],
    debt: 1450000,
    paymentStatus: 'Còn nợ 1.450.000đ',
    lastCheckin: 'Hôm nay 06:30',
  },
};

// ─── KPI — Invoices Page ──────────────────────────────────────────────────────

export const invoicesKpis = [
  { id: 'today', label: 'Hóa đơn hôm nay', value: '18', helper: 'Phát sinh trong ngày', tone: 'blue' },
  { id: 'paid', label: 'Đã thanh toán', value: '12', helper: 'Hóa đơn PAID', tone: 'green' },
  { id: 'pending', label: 'Chờ thanh toán', value: '4', helper: 'PARTIAL + UNPAID', tone: 'amber' },
  { id: 'debt_amount', label: 'Công nợ phát sinh', value: '3.200.000đ', helper: 'Tổng còn nợ', tone: 'red' },
  { id: 'cash_shift', label: 'Tiền mặt trong ca', value: '15.500.000đ', helper: 'Tiền mặt Ca A hôm nay', tone: 'purple' },
] as const;

// ─── Invoice Rows ─────────────────────────────────────────────────────────────

export const invoiceRows: ReceptionistInvoiceRow[] = [
  {
    id: 'INV-24051201',
    memberId: 'MEM-001',
    memberName: 'Nguyễn Văn An',
    content: 'Premium 12 Tháng',
    total: 12000000,
    collected: 12000000,
    debt: 0,
    method: 'TRANSFER',
    status: 'PAID',
    shift: 'Không gắn ca',
  },
  {
    id: 'INV-24051202',
    memberId: 'MEM-003',
    memberName: 'Lê Quang Huy',
    content: 'Elite 12 Tháng',
    total: 18000000,
    collected: 9000000,
    debt: 9000000,
    method: 'CASH',
    status: 'PARTIAL',
    shift: 'Ca A',
  },
  {
    id: 'INV-24051203',
    memberId: 'MEM-005',
    memberName: 'Hoàng Đức Duy',
    content: 'Gold 12 Tháng',
    total: 9600000,
    collected: 0,
    debt: 9600000,
    method: 'CASH',
    status: 'UNPAID',
    shift: 'Ca A',
  },
  {
    id: 'INV-24051204',
    memberId: 'MEM-002',
    memberName: 'Trần Thị Bích Ngọc',
    content: 'PT Session 10 buổi',
    total: 8500000,
    collected: 8500000,
    debt: 0,
    method: 'CARD',
    status: 'PAID',
    shift: 'Không gắn ca',
  },
  {
    id: 'REF-24051205',
    memberId: 'MEM-006',
    memberName: 'Nguyễn Hữu Phát',
    content: 'Hoàn tiền gói Silver',
    total: -4200000,
    collected: -4200000,
    debt: 0,
    method: 'REFUND',
    status: 'REFUND_PENDING',
    shift: 'Quản lý duyệt',
  },
];

// ─── Invoice Details ──────────────────────────────────────────────────────────

export const invoiceDetails: Record<string, ReceptionistInvoiceDetail> = {
  'INV-24051201': {
    id: 'INV-24051201',
    memberName: 'Nguyễn Văn An',
    memberCode: 'FC-000123',
    createdAt: '12/05/2024 09:15',
    createdBy: 'Lễ tân Minh Anh',
    branch: 'FitCore Quận 1',
    shift: 'Không gắn ca',
    status: 'PAID',
    total: 12000000,
    collected: 12000000,
    debt: 0,
    method: 'TRANSFER',
    paymentNote: 'Chuyển khoản MB Bank - đã xác nhận',
    lines: [
      { service: 'Premium 12 Tháng - GYM_ACCESS 365 ngày', qty: 1, unitPrice: 12000000, total: 12000000 },
    ],
  },
  'INV-24051202': {
    id: 'INV-24051202',
    memberName: 'Lê Quang Huy',
    memberCode: 'FC-000125',
    createdAt: '12/05/2024 08:40',
    createdBy: 'Lễ tân Minh Anh',
    branch: 'FitCore Quận 1',
    shift: 'Ca A',
    status: 'PARTIAL',
    total: 18000000,
    collected: 9000000,
    debt: 9000000,
    method: 'CASH',
    paymentNote: 'Đặt cọc 50% tiền mặt, hẹn thanh toán đủ trước 30/05/2024',
    lines: [
      { service: 'Elite 12 Tháng - GYM_ACCESS 365 ngày', qty: 1, unitPrice: 12000000, total: 12000000 },
      { service: 'Elite 12 Tháng - PT Session 10 buổi', qty: 1, unitPrice: 6000000, total: 6000000 },
    ],
  },
  'INV-24051203': {
    id: 'INV-24051203',
    memberName: 'Hoàng Đức Duy',
    memberCode: 'FC-000127',
    createdAt: '12/05/2024 08:05',
    createdBy: 'Lễ tân Minh Anh',
    branch: 'FitCore Quận 1',
    shift: 'Ca A',
    status: 'UNPAID',
    total: 9600000,
    collected: 0,
    debt: 9600000,
    method: 'CASH',
    paymentNote: 'Hội viên chưa thanh toán, cần xử lý trước khi check-in',
    lines: [
      { service: 'Gold 12 Tháng - GYM_ACCESS 365 ngày', qty: 1, unitPrice: 9600000, total: 9600000 },
    ],
  },
  'INV-24051204': {
    id: 'INV-24051204',
    memberName: 'Trần Thị Bích Ngọc',
    memberCode: 'FC-000124',
    createdAt: '12/05/2024 10:30',
    createdBy: 'Lễ tân Thu Hà',
    branch: 'FitCore Quận 1',
    shift: 'Không gắn ca',
    status: 'PAID',
    total: 8500000,
    collected: 8500000,
    debt: 0,
    method: 'CARD',
    paymentNote: 'Thẻ Visa - giao dịch thành công',
    lines: [
      { service: 'PT Session 10 buổi', qty: 1, unitPrice: 8500000, total: 8500000 },
    ],
  },
  'REF-24051205': {
    id: 'REF-24051205',
    memberName: 'Nguyễn Hữu Phát',
    memberCode: 'FC-000128',
    createdAt: '12/05/2024 11:00',
    createdBy: 'Lễ tân Thu Hà',
    branch: 'FitCore Quận 1',
    shift: 'Quản lý duyệt',
    status: 'REFUND_PENDING',
    total: -4200000,
    collected: -4200000,
    debt: 0,
    method: 'REFUND',
    paymentNote: 'Hoàn tiền gói Silver 3 Tháng - chờ quản lý phê duyệt',
    lines: [
      { service: 'Hoàn tiền gói Silver 3 Tháng', qty: 1, unitPrice: -4200000, total: -4200000 },
    ],
  },
};

// ─── Debt Alerts ──────────────────────────────────────────────────────────────

export const debtAlerts: ReceptionistDebtAlert[] = [
  {
    id: 'DEBT-001',
    memberName: 'Lê Quang Huy',
    memberCode: 'FC-000125',
    amount: 9000000,
    description: 'Thanh toán một phần — còn nợ 50%',
  },
  {
    id: 'DEBT-002',
    memberName: 'Hoàng Đức Duy',
    memberCode: 'FC-000127',
    amount: 9600000,
    description: 'Chưa thanh toán',
  },
  {
    id: 'DEBT-003',
    memberName: 'Phạm Minh Châu',
    memberCode: 'FC-000126',
    amount: 3200000,
    description: 'Quá hạn 2 ngày',
    overdueDays: 2,
  },
];

// ─── Shift Transactions ───────────────────────────────────────────────────────

export const shiftTransactions: ReceptionistShiftTransaction[] = [
  { time: '08:55', action: 'Thu công nợ', memberName: 'Hoàng Đức Duy', amount: 500000 },
  { time: '08:18', action: 'Gia hạn gói', memberName: 'Đỗ Quốc Huy', amount: 4200000 },
  { time: '07:52', action: 'Tạo hóa đơn', memberName: 'Nguyễn Thị Mai', amount: 8500000 },
];

// ─── Attention Members ────────────────────────────────────────────────────────

export const expiringMembers = [
  { name: 'Lê Tuấn Anh', code: 'FC-000130', daysLeft: 3, packageName: 'Gold 6 Tháng' },
  { name: 'Đặng Thùy Linh', code: 'FC-000131', daysLeft: 5, packageName: 'Silver 3 Tháng' },
  { name: 'Ngô Quốc Bảo', code: 'FC-000132', daysLeft: 7, packageName: 'Premium 12 Tháng' },
];

export const debtMembers = [
  { name: 'Hoàng Đức Duy', code: 'FC-000127', amount: 1450000, description: 'Chưa thanh toán' },
  { name: 'Nguyễn Thị Mai', code: 'FC-000133', amount: 800000, description: 'Thanh toán một phần' },
  { name: 'Đỗ Quốc Huy', code: 'FC-000134', amount: 2100000, description: 'Quá hạn 3 ngày' },
];

export const qrErrorMembers = [
  { name: 'Lê Quang Huy', code: 'FC-000125', errorCount: 3, lastError: 'QR hết hạn' },
  { name: 'Nguyễn Hà Anh', code: 'FC-000135', errorCount: 2, lastError: 'Trùng check-in' },
];

// ─── Helper Maps ──────────────────────────────────────────────────────────────

export const memberStatusLabel: Record<ReceptionistMemberStatus, string> = {
  ACTIVE: 'Active',
  FROZEN: 'Đóng băng',
  EXPIRED: 'Hết hạn',
  DEBT: 'Có nợ',
};

export const memberStatusTone: Record<ReceptionistMemberStatus, 'green' | 'blue' | 'orange' | 'red'> = {
  ACTIVE: 'green',
  FROZEN: 'blue',
  EXPIRED: 'orange',
  DEBT: 'red',
};

export const invoiceStatusLabel: Record<ReceptionistInvoiceStatus, string> = {
  PAID: 'Đã TT',
  PARTIAL: 'Một phần',
  UNPAID: 'Chưa TT',
  REFUND_PENDING: 'Chờ hoàn',
};

export const invoiceStatusTone: Record<ReceptionistInvoiceStatus, 'green' | 'amber' | 'red' | 'purple'> = {
  PAID: 'green',
  PARTIAL: 'amber',
  UNPAID: 'red',
  REFUND_PENDING: 'purple',
};

export const paymentMethodLabel: Record<ReceptionistPaymentMethod, string> = {
  CASH: 'Tiền mặt',
  TRANSFER: 'Chuyển khoản',
  CARD: 'Thẻ',
  REFUND: 'Hoàn tiền',
};

// ─── Business Rules — Members Page ───────────────────────────────────────────

export const membersBusinessRules: string[] = [
  'Lễ tân có thể tra cứu và hỗ trợ hội viên tại quầy.',
  'Không chỉnh trực tiếp quyền lợi còn lại.',
  'Gia hạn/bán gói phải đi qua hóa đơn/thanh toán.',
  'Công nợ, frozen, expired có thể ảnh hưởng check-in.',
  'Mọi thao tác quan trọng nên ghi AuditLog sau này.',
];

// ─── Business Rules — Invoices Page ──────────────────────────────────────────

export const invoicesBusinessRules: string[] = [
  'Hóa đơn PAID mới kích hoạt gói/quyền lợi tương ứng.',
  'PARTIAL/UNPAID có thể làm hội viên chưa đủ điều kiện check-in.',
  'Tiền mặt phải gắn với ca đang mở để phục vụ đối soát.',
  'Chuyển khoản/thẻ không tính vào cash drawer.',
  'Lễ tân không duyệt hoàn tiền.',
  'Không xóa hóa đơn đã phát sinh, chỉ đổi trạng thái hoặc tạo điều chỉnh/hoàn tiền.',
];

// ─── Aliases used by ReceptionistInvoicesPage ─────────────────────────────────

export interface InvoiceKpiItem {
  id: string;
  label: string;
  value: string;
  helper: string;
  tone: 'blue' | 'green' | 'red' | 'purple' | 'amber' | 'cyan';
}

export const invoiceKpis: InvoiceKpiItem[] = [
  { id: 'total',   label: 'Tổng hóa đơn',      value: '18',            helper: 'Phát sinh trong ngày',      tone: 'blue'   },
  { id: 'paid',    label: 'Đã thanh toán',       value: '12',            helper: 'Hóa đơn PAID',              tone: 'green'  },
  { id: 'pending', label: 'Chờ thanh toán',      value: '4',             helper: 'PARTIAL + UNPAID',          tone: 'amber'  },
  { id: 'debt',    label: 'Công nợ phát sinh',   value: '3.200.000đ',    helper: 'Tổng còn nợ hôm nay',      tone: 'red'    },
  { id: 'cash',    label: 'Tiền mặt trong ca',   value: '15.500.000đ',   helper: 'Ca A — đang mở',           tone: 'purple' },
];

// invoiceBusinessRules alias
export const invoiceBusinessRules: string[] = invoicesBusinessRules;
