// ─── Types ───────────────────────────────────────────────────────────────────
export type PaymentMethod = 'CASH' | 'TRANSFER' | 'CARD';
export type PaymentStatus = 'PAID' | 'PARTIAL' | 'UNPAID';
export type InvoiceItemType = 'PACKAGE' | 'PT_SESSION' | 'GROUP_CLASS' | 'RENEWAL' | 'OTHER';

// ─── Selected member ─────────────────────────────────────────────────────────
export const selectedMember = {
  id: 'HV-0042',
  code: 'FC-000123',
  name: 'Nguyễn Văn An',
  phone: '0901 234 567',
  email: 'an.nguyen@gmail.com',
  currentPackage: 'Premium 12 Tháng (hết hạn 05/11/2025)',
  status: 'ACTIVE' as const,
  assignedPt: 'Trần Minh Tuấn (PT Senior)',
  debt: 0,
  avatar: 'NA',
};

// ─── Search suggestions ───────────────────────────────────────────────────────
export const memberSuggestions = [
  { id: 'HV-0042', code: 'FC-000123', name: 'Nguyễn Văn An',    phone: '0901 234 567', status: 'ACTIVE' as const },
  { id: 'HV-0071', code: 'FC-000071', name: 'Lê Quang Huy',     phone: '0912 345 678', status: 'ACTIVE' as const },
  { id: 'HV-0088', code: 'FC-000088', name: 'Hoàng Đức Duy',    phone: '0977 456 789', status: 'ACTIVE' as const },
  { id: 'HV-0033', code: 'FC-000033', name: 'Trần Thị Bích Ngọc', phone: '0938 567 890', status: 'ACTIVE' as const },
];

// ─── Available packages / services ───────────────────────────────────────────
export interface ProductItem {
  id: string;
  type: InvoiceItemType;
  name: string;
  unitPrice: number;
  description: string;
}

export const availableProducts: ProductItem[] = [
  { id: 'PKG-001', type: 'PACKAGE',    name: 'Premium 12 Tháng',        unitPrice: 12000000, description: 'Vào phòng tập 365 ngày · Buổi tập với PT 12 buổi · Lớp nhóm 20 lượt · Đo chỉ số cơ thể 5 lần' },
  { id: 'PKG-002', type: 'PACKAGE',    name: 'Elite 12 Tháng',          unitPrice: 18000000, description: 'Vào phòng tập 365 ngày · Buổi tập với PT 24 buổi · Lớp nhóm 40 lượt · Đo chỉ số cơ thể 8 lần' },
  { id: 'PKG-003', type: 'PACKAGE',    name: 'Gold 6 Tháng',            unitPrice: 6500000,  description: 'Vào phòng tập 180 ngày · Buổi tập với PT 6 buổi · Lớp nhóm 10 lượt' },
  { id: 'PKG-004', type: 'PACKAGE',    name: 'Silver 3 Tháng',          unitPrice: 3200000,  description: 'Vào phòng tập 90 ngày · Lớp nhóm 5 lượt' },
  { id: 'PKG-005', type: 'RENEWAL',    name: 'Gia hạn 3 tháng',         unitPrice: 2800000,  description: 'Gia hạn thêm 90 ngày vào gói hiện tại' },
  { id: 'SVC-001', type: 'PT_SESSION', name: 'Buổi tập với PT 10 buổi',      unitPrice: 8500000,  description: '10 buổi PT cá nhân, không giới hạn thời gian' },
  { id: 'SVC-002', type: 'PT_SESSION', name: 'Buổi tập với PT 5 buổi',       unitPrice: 4500000,  description: '5 buổi PT cá nhân, có thể dùng kết hợp' },
  { id: 'SVC-003', type: 'GROUP_CLASS', name: 'Lớp Yoga 1 tháng',       unitPrice: 1200000,  description: 'Không giới hạn lượt vào lớp Yoga trong 30 ngày' },
  { id: 'SVC-004', type: 'OTHER',      name: 'Đo chỉ số cơ thể bổ sung',    unitPrice: 300000,   description: 'Thêm 1 lần đo chỉ số cơ thể chuyên sâu' },
];

// ─── Invoice items (default state) ───────────────────────────────────────────
export interface InvoiceLineItem {
  id: string;
  productId: string;
  name: string;
  type: InvoiceItemType;
  unitPrice: number;
  qty: number;
  discount: number; // absolute VND discount
  subtotal: number;
}

export const defaultInvoiceItems: InvoiceLineItem[] = [
  {
    id: 'line-1',
    productId: 'PKG-001',
    name: 'Premium 12 Tháng',
    type: 'PACKAGE',
    unitPrice: 12000000,
    qty: 1,
    discount: 0,
    subtotal: 12000000,
  },
  {
    id: 'line-2',
    productId: 'SVC-004',
    name: 'Đo chỉ số cơ thể bổ sung',
    type: 'OTHER',
    unitPrice: 300000,
    qty: 1,
    discount: 0,
    subtotal: 300000,
  },
];

// ─── Entitlement preview ──────────────────────────────────────────────────────
export interface EntitlementPreview {
  benefitType: string;
  label: string;
  quantity: number;
  unit: string;
  icon: string;
}

export const entitlementPreview: EntitlementPreview[] = [
  { benefitType: 'GYM_ACCESS',   label: 'Vào phòng tập',      quantity: 365, unit: 'ngày',  icon: 'gym' },
  { benefitType: 'PT_SESSION',   label: 'Buổi tập với PT',      quantity: 12,  unit: 'buổi',  icon: 'pt' },
  { benefitType: 'GROUP_CLASS',  label: 'Lớp nhóm',     quantity: 20,  unit: 'lượt',  icon: 'class' },
  { benefitType: 'BODY_METRICS', label: 'Đo chỉ số cơ thể',    quantity: 6,   unit: 'lần',   icon: 'body' },
];

// ─── Checklist ────────────────────────────────────────────────────────────────
export const invoiceChecklist = [
  { label: 'Hội viên hợp lệ',               ok: true  },
  { label: 'Gói còn kinh doanh',            ok: true  },
  { label: 'Giá bán hợp lệ',               ok: true  },
  { label: 'Phương thức thanh toán hợp lệ', ok: true  },
  { label: 'Ca tiền mặt đang mở',           ok: true  },
  { label: 'Có thể xác nhận hóa đơn',       ok: true  },
];

// ─── Recent invoices ──────────────────────────────────────────────────────────
export type RecentInvoiceStatus = 'PAID' | 'PARTIAL' | 'UNPAID';

export interface RecentInvoice {
  code: string;
  memberName: string;
  memberCode: string;
  product: string;
  total: number;
  paid: number;
  remaining: number;
  status: RecentInvoiceStatus;
  date: string;
  createdBy: string;
}

export const recentInvoices: RecentInvoice[] = [
  {
    code: 'INV-24051231',
    memberName: 'Trần Thị Bích Ngọc',
    memberCode: 'HV-0033',
    product: 'Buổi tập với PT 10 buổi',
    total: 8500000,
    paid: 8500000,
    remaining: 0,
    status: 'PAID',
    date: '12/05/2025',
    createdBy: 'Nguyễn Hà Anh',
  },
  {
    code: 'INV-24051230',
    memberName: 'Lê Quang Huy',
    memberCode: 'HV-0071',
    product: 'Elite 12 Tháng',
    total: 18000000,
    paid: 9000000,
    remaining: 9000000,
    status: 'PARTIAL',
    date: '12/05/2025',
    createdBy: 'Lê Thanh Hà',
  },
  {
    code: 'INV-24051229',
    memberName: 'Hoàng Đức Duy',
    memberCode: 'HV-0088',
    product: 'Gold 6 Tháng',
    total: 6500000,
    paid: 0,
    remaining: 6500000,
    status: 'UNPAID',
    date: '11/05/2025',
    createdBy: 'Nguyễn Hà Anh',
  },
  {
    code: 'INV-24051228',
    memberName: 'Phạm Minh Châu',
    memberCode: 'HV-0104',
    product: 'Gia hạn 3 tháng',
    total: 2800000,
    paid: 2800000,
    remaining: 0,
    status: 'PAID',
    date: '11/05/2025',
    createdBy: 'Lê Thanh Hà',
  },
  {
    code: 'INV-24051227',
    memberName: 'Vũ Thị Lan',
    memberCode: 'HV-0015',
    product: 'Lớp Yoga 1 tháng',
    total: 1200000,
    paid: 1200000,
    remaining: 0,
    status: 'PAID',
    date: '10/05/2025',
    createdBy: 'Nguyễn Hà Anh',
  },
];

// ─── Business notes ───────────────────────────────────────────────────────────
export const businessNotes = [
  'Hóa đơn Đã thanh toán đầy đủ → gói được kích hoạt và quyền lợi được cấp tự động.',
  'Thanh toán tiền mặt phải gắn với ca đang mở để phục vụ đối soát cuối ca.',
  'Chuyển khoản / Thẻ không tính vào tiền mặt trong ca, giao dịch sẽ không tính vào quỹ tiền mặt của ca.',
  'Hóa đơn thanh toán chưa đủ hoặc chưa thanh toán → ghi công nợ, gói chưa kích hoạt đầy đủ.',
  'Sau xác nhận hóa đơn, hệ thống tự ghi nhận nhật ký hệ thống cho hóa đơn mới.',
  'Không xóa hóa đơn đã phát sinh; chỉ cập nhật trạng thái hoặc tạo phiếu điều chỉnh phù hợp.',
];

// ─── Open shift info ──────────────────────────────────────────────────────────
export const openShift = {
  name: 'Ca A',
  time: '06:00 – 14:00',
  receptionist: 'Nguyễn Hà Anh',
  cashOnHand: 15500000,
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
export function formatVnd(n: number): string {
  return n.toLocaleString('vi-VN') + 'đ';
}
