// Mock data — Member Portal: Payments & Support

// ─── Payments ─────────────────────────────────────────────────────────────────

export type MemberPaymentMethod = 'TRANSFER' | 'CASH' | 'CARD' | 'PROMO';
export type MemberInvoiceStatus = 'PAID' | 'UNPAID' | 'PARTIAL' | 'NOTED';

export interface MemberInvoiceItem {
  description: string;
  amount: string;
}

export interface MemberInvoice {
  id: string;
  description: string;
  date: string;
  paidDate: string;
  amount: string;
  amountRaw: number;
  method: MemberPaymentMethod;
  status: MemberInvoiceStatus;
  branch: string;
  createdBy: string;
  items: MemberInvoiceItem[];
  discount?: string;
  total: string;
  paid: string;
  remaining: string;
}

export interface MemberTransaction {
  date: string;
  method: MemberPaymentMethod;
  description: string;
  amount: string;
}

export interface MemberPaymentSummary {
  memberName: string;
  memberId: string;
  packageName: string;
  debtStatus: string;
  packageTotal: string;
  paid: string;
  remaining: string;
  lastMethod: MemberPaymentMethod;
  note: string;
}

export interface MemberPaymentFAQ {
  question: string;
  answer: string;
}

// ─── Payment KPIs ─────────────────────────────────────────────────────────────

export const paymentKpis = [
  { id: 'total_paid',   label: 'Tổng đã thanh toán',  value: '13.100.000đ', helper: 'Tất cả giao dịch',        tone: 'green'  as const },
  { id: 'invoices',     label: 'Hóa đơn đã thanh toán', value: '3',        helper: 'Trong hồ sơ hội viên',     tone: 'blue'   as const },
  { id: 'debt',         label: 'Công nợ hiện tại',     value: '0đ',         helper: 'Không có công nợ',         tone: 'cyan'   as const },
  { id: 'last_tx',      label: 'Giao dịch gần nhất',   value: '15/03/2025', helper: 'PT bổ sung x4',            tone: 'purple' as const },
  { id: 'refund',       label: 'Hoàn tiền',             value: '0',          helper: 'Yêu cầu đang mở',         tone: 'amber'  as const },
];

// ─── Payment Summary ──────────────────────────────────────────────────────────

export const memberPaymentSummary: MemberPaymentSummary = {
  memberName: 'Nguyễn Văn An',
  memberId: 'FC-000123',
  packageName: 'Premium 12 Tháng',
  debtStatus: 'Không có công nợ',
  packageTotal: '12.000.000đ',
  paid: '12.000.000đ',
  remaining: '0đ',
  lastMethod: 'TRANSFER',
  note: 'Tài khoản của bạn đang đủ điều kiện check-in và đặt lịch.',
};

// ─── Invoices ─────────────────────────────────────────────────────────────────

export const memberInvoices: MemberInvoice[] = [
  {
    id: 'INV-2024-001',
    description: 'Premium 12 Tháng',
    date: '01/12/2024',
    paidDate: '01/12/2024',
    amount: '12.000.000đ',
    amountRaw: 12_000_000,
    method: 'TRANSFER',
    status: 'PAID',
    branch: 'FitCore Q.1',
    createdBy: 'Lễ tân FitCore',
    items: [{ description: 'Premium 12 Tháng x1', amount: '12.000.000đ' }],
    total: '12.000.000đ',
    paid: '12.000.000đ',
    remaining: '0đ',
  },
  {
    id: 'INV-2025-022',
    description: 'Phiên PT bổ sung x4',
    date: '15/03/2025',
    paidDate: '15/03/2025',
    amount: '800.000đ',
    amountRaw: 800_000,
    method: 'CASH',
    status: 'PAID',
    branch: 'FitCore Q.1',
    createdBy: 'Lễ tân FitCore',
    items: [{ description: 'PT cá nhân x4 buổi', amount: '800.000đ' }],
    total: '800.000đ',
    paid: '800.000đ',
    remaining: '0đ',
  },
  {
    id: 'INV-2025-030',
    description: 'Đo chỉ số cơ thể bổ sung',
    date: '02/04/2025',
    paidDate: '02/04/2025',
    amount: '300.000đ',
    amountRaw: 300_000,
    method: 'CARD',
    status: 'PAID',
    branch: 'FitCore Q.1',
    createdBy: 'Lễ tân FitCore',
    items: [{ description: 'Đo chỉ số cơ thể x2 lần', amount: '300.000đ' }],
    total: '300.000đ',
    paid: '300.000đ',
    remaining: '0đ',
  },
  {
    id: 'INV-2025-044',
    description: 'Thẻ mời bạn bổ sung',
    date: '10/05/2025',
    paidDate: '10/05/2025',
    amount: '0đ',
    amountRaw: 0,
    method: 'PROMO',
    status: 'NOTED',
    branch: 'FitCore Q.1',
    createdBy: 'Lễ tân FitCore',
    items: [{ description: 'Guest Pass x2 lượt (khuyến mãi)', amount: '0đ' }],
    discount: 'Khuyến mãi hội viên thân thiết',
    total: '0đ',
    paid: '0đ',
    remaining: '0đ',
  },
];

// ─── Transactions ─────────────────────────────────────────────────────────────

export const memberTransactions: MemberTransaction[] = [
  { date: '01/12/2024', method: 'TRANSFER', description: 'Premium 12 Tháng',      amount: '12.000.000đ' },
  { date: '15/03/2025', method: 'CASH',     description: 'Phiên PT bổ sung x4',   amount: '800.000đ'    },
  { date: '02/04/2025', method: 'CARD',     description: 'Đo chỉ số cơ thể x2',   amount: '300.000đ'    },
];

// ─── Payment FAQs ─────────────────────────────────────────────────────────────

export const paymentFAQs: MemberPaymentFAQ[] = [
  { question: 'Khi nào hóa đơn được cập nhật?', answer: 'Hóa đơn được cập nhật ngay sau khi lễ tân xác nhận thanh toán tại quầy hoặc sau khi hệ thống đối soát chuyển khoản.' },
  { question: 'Chuyển khoản rồi nhưng chưa thấy gói kích hoạt thì làm gì?', answer: 'Liên hệ lễ tân tại quầy hoặc gửi yêu cầu hỗ trợ kèm ảnh chụp màn hình chuyển khoản. FitCore sẽ xác nhận trong vòng 30 phút trong giờ làm việc.' },
  { question: 'Có thể hoàn tiền không?', answer: 'Yêu cầu hoàn tiền cần được gửi đến lễ tân trong vòng 7 ngày kể từ ngày thanh toán và tuân theo quy định hoàn tiền của FitCore.' },
  { question: 'Công nợ ảnh hưởng gì đến check-in?', answer: 'Nếu tài khoản có công nợ quá hạn, quyền QR check-in và đặt lịch có thể bị tạm dừng cho đến khi thanh toán xong.' },
  { question: 'Làm sao tải biên lai?', answer: 'Bấm nút "Tải biên lai" ở bên cạnh hóa đơn tương ứng. Bạn cũng có thể yêu cầu lễ tân in biên lai khi đến quầy.' },
];

// ─── Payment business rules ────────────────────────────────────────────────────

export const paymentBusinessRules: string[] = [
  'Hội viên chỉ xem hóa đơn của chính mình.',
  'Hóa đơn đã phát sinh không bị xóa khỏi lịch sử.',
  'Nếu còn công nợ, quyền check-in hoặc đặt lịch có thể bị hạn chế theo quy định.',
  'Thanh toán tại quầy do lễ tân xác nhận.',
  'Chuyển khoản/thẻ có thể cần thời gian đối soát.',
  'Nếu có thắc mắc, gửi yêu cầu hỗ trợ thay vì sửa dữ liệu trực tiếp.',
];

// ─── Invoice status helpers ────────────────────────────────────────────────────

export const invoiceStatusLabel: Record<MemberInvoiceStatus, string> = {
  PAID:    'Đã thanh toán',
  UNPAID:  'Chưa thanh toán',
  PARTIAL: 'Một phần',
  NOTED:   'Đã ghi nhận',
};

export const invoiceStatusTone: Record<MemberInvoiceStatus, 'green' | 'red' | 'amber' | 'blue'> = {
  PAID:    'green',
  UNPAID:  'red',
  PARTIAL: 'amber',
  NOTED:   'blue',
};

export const methodLabel: Record<MemberPaymentMethod, string> = {
  TRANSFER: 'Chuyển khoản',
  CASH:     'Tiền mặt',
  CARD:     'Thẻ',
  PROMO:    'Khuyến mãi',
};

// ─── Support ──────────────────────────────────────────────────────────────────

export type MemberSupportStatus   = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
export type MemberSupportCategory = 'PACKAGE' | 'SCHEDULE' | 'PAYMENT' | 'QR' | 'ACCOUNT' | 'OTHER';
export type MemberSupportPriority = 'NORMAL' | 'URGENT' | 'EMERGENCY';

export interface MemberSupportTimelineItem {
  time: string;
  actor: string;
  event: string;
}

export interface MemberSupportTicket {
  id: string;
  title: string;
  category: MemberSupportCategory;
  date: string;
  status: MemberSupportStatus;
  priority: MemberSupportPriority;
  lastReply: string;
  assignee: string;
  content: string;
  timeline: MemberSupportTimelineItem[];
}

export interface MemberFAQ {
  question: string;
  answer: string;
}

// ─── Support KPIs ─────────────────────────────────────────────────────────────

export const supportKpis = [
  { id: 'open',         label: 'Yêu cầu đang mở',     value: '2',       helper: 'Chưa đóng',            tone: 'blue'   as const },
  { id: 'resolved',     label: 'Đã xử lý',             value: '8',       helper: 'Tổng cộng',            tone: 'green'  as const },
  { id: 'last_reply',   label: 'Phản hồi gần nhất',    value: 'Hôm nay', helper: 'Lễ tân phản hồi',      tone: 'cyan'   as const },
  { id: 'high_prio',    label: 'Ưu tiên cao',          value: '1',       helper: 'Cần hỗ trợ sớm',       tone: 'amber'  as const },
  { id: 'avg_response', label: 'Thời gian phản hồi TB', value: '2 giờ',  helper: 'Trong giờ hành chính', tone: 'purple' as const },
];

// ─── Support Tickets ──────────────────────────────────────────────────────────

export const supportTickets: MemberSupportTicket[] = [
  {
    id: 'SUP-24051201',
    title: 'Hỏi về số buổi PT còn lại',
    category: 'PACKAGE',
    date: '12/05/2025',
    status: 'IN_PROGRESS',
    priority: 'NORMAL',
    lastReply: 'Lễ tân đã phản hồi',
    assignee: 'Lễ tân FitCore',
    content: 'Tôi muốn xác nhận lại số buổi PT cá nhân còn lại trong gói Premium 12 Tháng. Ứng dụng hiển thị còn 4 buổi nhưng tôi nhớ đã dùng ít hơn.',
    timeline: [
      { time: '12/05/2025 09:00', actor: 'Hội viên', event: 'Tạo yêu cầu hỗ trợ' },
      { time: '12/05/2025 09:45', actor: 'Lễ tân FitCore', event: 'Tiếp nhận yêu cầu' },
      { time: '12/05/2025 10:30', actor: 'Lễ tân FitCore', event: 'Đang kiểm tra lịch sử buổi PT' },
    ],
  },
  {
    id: 'SUP-24051202',
    title: 'QR check-in hết hạn nhanh',
    category: 'QR',
    date: '11/05/2025',
    status: 'RESOLVED',
    priority: 'NORMAL',
    lastReply: 'Đã hướng dẫn làm mới QR',
    assignee: 'Lễ tân FitCore',
    content: 'QR code của tôi hết hạn sau 60 giây và tôi không kịp quét khi vào cửa. Có cách nào làm mới nhanh hơn không?',
    timeline: [
      { time: '11/05/2025 17:00', actor: 'Hội viên', event: 'Tạo yêu cầu hỗ trợ' },
      { time: '11/05/2025 17:20', actor: 'Lễ tân FitCore', event: 'Tiếp nhận yêu cầu' },
      { time: '11/05/2025 17:35', actor: 'Lễ tân FitCore', event: 'Hướng dẫn làm mới QR trong ứng dụng' },
      { time: '11/05/2025 17:40', actor: 'Hệ thống', event: 'Đóng yêu cầu — Đã xử lý' },
    ],
  },
  {
    id: 'SUP-24051203',
    title: 'Cần đổi lịch PT',
    category: 'SCHEDULE',
    date: '10/05/2025',
    status: 'RESOLVED',
    priority: 'URGENT',
    lastReply: 'Đã đổi lịch thành công',
    assignee: 'Lễ tân FitCore',
    content: 'Tôi cần đổi lịch buổi PT ngày 12/05/2025 lúc 18:00 sang ngày 13/05/2025 vì có việc đột xuất.',
    timeline: [
      { time: '10/05/2025 14:00', actor: 'Hội viên', event: 'Tạo yêu cầu hỗ trợ' },
      { time: '10/05/2025 14:15', actor: 'Lễ tân FitCore', event: 'Tiếp nhận và liên hệ PT' },
      { time: '10/05/2025 14:45', actor: 'Lễ tân FitCore', event: 'Đổi lịch thành công sang 13/05/2025' },
      { time: '10/05/2025 15:00', actor: 'Hệ thống', event: 'Đóng yêu cầu — Đã xử lý' },
    ],
  },
  {
    id: 'SUP-24051204',
    title: 'Thắc mắc hóa đơn PT bổ sung',
    category: 'PAYMENT',
    date: '09/05/2025',
    status: 'IN_PROGRESS',
    priority: 'URGENT',
    lastReply: 'Đang kiểm tra hóa đơn',
    assignee: 'Lễ tân FitCore',
    content: 'Hóa đơn INV-2025-022 ghi 800.000đ cho 4 buổi PT nhưng tôi nhớ được báo giá 750.000đ. Nhờ kiểm tra lại.',
    timeline: [
      { time: '09/05/2025 11:00', actor: 'Hội viên', event: 'Tạo yêu cầu hỗ trợ' },
      { time: '09/05/2025 11:30', actor: 'Lễ tân FitCore', event: 'Tiếp nhận yêu cầu' },
      { time: '09/05/2025 13:00', actor: 'Lễ tân FitCore', event: 'Đang đối chiếu báo giá và hóa đơn' },
    ],
  },
];

// ─── Support FAQs ─────────────────────────────────────────────────────────────

export const supportFAQs: MemberFAQ[] = [
  { question: 'Làm mới QR check-in như thế nào?', answer: 'Vào trang Trang chủ → bấm nút QR Check-in → chờ mã mới hiện ra. Mã QR có hiệu lực trong 60 giây.' },
  { question: 'Vì sao không check-in được?', answer: 'Có thể do gói hết hạn, tài khoản có công nợ, đang bị đóng băng hoặc QR đã hết hạn. Liên hệ lễ tân để kiểm tra cụ thể.' },
  { question: 'Làm sao đặt lịch PT?', answer: 'Vào trang Lịch tập → chọn "Đặt lịch mới" → chọn PT và khung giờ phù hợp. Lễ tân cũng có thể đặt giúp bạn tại quầy.' },
  { question: 'Làm sao xem số buổi PT còn lại?', answer: 'Vào trang Gói của tôi → xem mục Quyền lợi còn lại. Số buổi được cập nhật sau mỗi buổi tập hoàn tất.' },
  { question: 'Khi nào bị hạn chế check-in?', answer: 'Tài khoản bị hạn chế check-in khi: gói hết hạn, đang đóng băng, hoặc có công nợ quá hạn chưa thanh toán.' },
  { question: 'Làm sao tải hóa đơn?', answer: 'Vào trang Thanh toán của tôi → chọn hóa đơn → bấm "Tải biên lai". Hoặc đến quầy lễ tân yêu cầu in biên lai.' },
];

// ─── Support status helpers ────────────────────────────────────────────────────

export const supportStatusLabel: Record<MemberSupportStatus, string> = {
  OPEN:        'Đang mở',
  IN_PROGRESS: 'Đang xử lý',
  RESOLVED:    'Đã xử lý',
  CLOSED:      'Đã đóng',
};

export const supportStatusTone: Record<MemberSupportStatus, 'blue' | 'amber' | 'green' | 'slate'> = {
  OPEN:        'blue',
  IN_PROGRESS: 'amber',
  RESOLVED:    'green',
  CLOSED:      'slate',
};

export const categoryLabel: Record<MemberSupportCategory, string> = {
  PACKAGE:  'Gói tập / Quyền lợi',
  SCHEDULE: 'Lịch tập / PT',
  PAYMENT:  'Thanh toán / Hóa đơn',
  QR:       'QR check-in',
  ACCOUNT:  'Tài khoản đăng nhập',
  OTHER:    'Khác',
};

export const priorityLabel: Record<MemberSupportPriority, string> = {
  NORMAL:    'Thường',
  URGENT:    'Cần hỗ trợ sớm',
  EMERGENCY: 'Khẩn cấp',
};

export const priorityTone: Record<MemberSupportPriority, 'slate' | 'amber' | 'red'> = {
  NORMAL:    'slate',
  URGENT:    'amber',
  EMERGENCY: 'red',
};

// ─── Support business rules ────────────────────────────────────────────────────

export const supportBusinessRules: string[] = [
  'Hội viên chỉ tạo yêu cầu cho tài khoản của mình.',
  'Yêu cầu hỗ trợ không tự thay đổi gói, quyền lợi hoặc hóa đơn.',
  'Nhân sự FitCore sẽ kiểm tra và phản hồi sớm nhất có thể.',
  'Các vấn đề liên quan thanh toán cần đối chiếu hóa đơn gốc.',
  'QR check-in cần được làm mới nếu hết hạn 60 giây.',
  'Không chia sẻ mật khẩu hoặc mã QR cho người khác.',
];
