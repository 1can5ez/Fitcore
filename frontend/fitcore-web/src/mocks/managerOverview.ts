export const managerKpis = [
  {
    label: 'Doanh thu tháng',
    value: '1.248.750.000 đ',
    helper: '↑ 12.6% so với tháng trước',
    tone: 'blue',
    icon: 'chart',
  },
  {
    label: 'Hội viên active',
    value: '1.245',
    helper: '↑ 8.4% so với tháng trước',
    tone: 'green',
    icon: 'users',
  },
  {
    label: 'Churn risk cao',
    value: '87',
    helper: '5.3% tổng hội viên',
    tone: 'red',
    icon: 'alert',
  },
  {
    label: 'Ca lệch tiền chờ duyệt',
    value: '12',
    helper: 'Tổng chênh lệch 9.250.000 đ',
    tone: 'purple',
    icon: 'scale',
  },
  {
    label: 'Việc cần duyệt',
    value: '18',
    helper: 'Hóa đơn, ca lệch, ticket...',
    tone: 'amber',
    icon: 'file',
  },
  {
    label: 'Check-in hôm nay',
    value: '312',
    helper: '45.2% hội viên active',
    tone: 'cyan',
    icon: 'qr',
  },
] as const;

export const quickAccessItems = [
  { title: 'Hội viên', description: 'Quản lý hồ sơ, gói tập, quyền lợi hội viên', tone: 'blue', icon: 'users' },
  { title: 'Gói tập', description: 'Tạo & quản lý gói tập, giá & khuyến mãi', tone: 'purple', icon: 'package' },
  { title: 'Nhân sự', description: 'Quản lý nhân viên, phân quyền & ca làm', tone: 'indigo', icon: 'staff' },
  { title: 'Thanh toán', description: 'Hóa đơn, thu chi, hoàn tiền', tone: 'amber', icon: 'wallet' },
  { title: 'Điểm danh', description: 'QR check-in, lịch sử điểm danh', tone: 'orange', icon: 'qr' },
  { title: 'Chăm sóc hội viên', description: 'Ticket, chăm sóc churn, nhắc lịch & CSKH', tone: 'green', icon: 'heart' },
  { title: 'Sổ quyền lợi', description: 'Quản lý entitlement, số dư & từng giao dịch', tone: 'orange', icon: 'ledger' },
  { title: 'Ca trực & Đối soát', description: 'Ca làm, đối soát, chênh lệch tiền', tone: 'violet', icon: 'shift' },
  { title: 'Báo cáo', description: 'Doanh thu, hội viên, churn, công nợ...', tone: 'teal', icon: 'report' },
  { title: 'Nhật ký hệ thống', description: 'Audit log, thao tác, thay đổi dữ liệu', tone: 'violet', icon: 'audit' },
] as const;

export const approvalItems = [
  { type: 'Hoàn tiền', title: 'Hóa đơn hoàn tiền #REF-240512', owner: 'Nguyễn Minh Tuấn', amount: '-850.000 đ', time: '10 phút trước', tone: 'purple' },
  { type: 'Ca lệch tiền', title: 'Ca A (06/05/2024) - Lệch tiền', owner: 'Chênh lệch +1.250.000 đ', amount: '+1.250.000 đ', time: '25 phút trước', tone: 'red' },
  { type: 'Churn care', title: 'Ticket #CR-1024 - Churn risk cao', owner: 'Trần Bảo Ngọc', amount: 'Cần duyệt kịch bản', time: '35 phút trước', tone: 'amber' },
  { type: 'Hoàn tiền', title: 'Hóa đơn hoàn tiền #REF-240511', owner: 'Lê Anh Khoa', amount: '-420.000 đ', time: '1 giờ trước', tone: 'purple' },
  { type: 'Ca lệch tiền', title: 'Ca B (05/05/2024) - Lệch tiền', owner: 'Chênh lệch -800.000 đ', amount: '-800.000 đ', time: '1 giờ trước', tone: 'red' },
] as const;

export const recentActivities = [
  { time: '10:12', actor: 'Nguyễn Thị Hương', action: 'tạo hóa đơn #INV-240506012 cho Trần Bảo Ngọc', event: 'Thanh toán', tone: 'blue' },
  { time: '09:47', actor: 'Lê Minh Quân', action: 'check-in thành công tại chi nhánh FitCore Q.1', event: 'Check-in', tone: 'green' },
  { time: '09:31', actor: 'Hệ thống', action: 'tự động gia hạn gói Premium 12 tháng cho 8 hội viên', event: 'Hệ thống', tone: 'purple' },
  { time: '09:15', actor: 'Phạm Văn Duy', action: 'đối soát ca A (06/05/2024)', event: 'Đối soát', tone: 'orange' },
  { time: '08:58', actor: 'Nguyễn Hà Anh', action: 'tạo ticket CT-1023 (Churn risk)', event: 'Chăm sóc', tone: 'green' },
] as const;

export const attentionMembers = [
  { name: 'Trần Bảo Ngọc', phone: '0869 123 456', status: 'Churn risk cao', packageName: 'Premium 6 tháng', note: 'Hết hạn: 15/05/2024', nextAction: 'Gọi CSKH' },
  { name: 'Lê Minh Quân', phone: '0977 234 567', status: 'Sắp hết hạn', packageName: 'Pro 3 tháng', note: 'Hết hạn: 20/05/2024', nextAction: 'Nhắc gia hạn' },
  { name: 'Phạm Thu Hà', phone: '0901 345 678', status: 'Nợ quá hạn', packageName: 'Yoga 1 tháng', note: 'Quá hạn 12 ngày', nextAction: 'Thu nợ' },
  { name: 'Nguyễn Đức Anh', phone: '0938 456 789', status: 'Sắp hết hạn', packageName: 'Premium 12 tháng', note: 'Hết hạn: 25/05/2024', nextAction: 'Nhắc gia hạn' },
] as const;

export const debtPayments = [
  { member: 'Phạm Thu Hà', phone: '0901 345 678', debt: '1.200.000 đ', overdue: '12 ngày', action: 'Gửi nhắc nợ' },
  { member: 'Nguyễn Hoàng Nam', phone: '0888 765 432', debt: '850.000 đ', overdue: '5 ngày', action: 'Gọi nhắc nợ' },
  { member: 'Đỗ Quang Huy', phone: '0966 868 123', debt: '600.000 đ', overdue: '2 ngày', action: 'Gửi nhắc nợ' },
  { member: 'Vũ Thu Trang', phone: '0912 222 333', debt: '400.000 đ', overdue: '1 ngày', action: 'Gọi nhắc nợ' },
] as const;

export const entitlementSummary = [
  { type: 'Guest Pass', total: 245, used: 87, remaining: 158 },
  { type: 'PT Session', total: 180, used: 62, remaining: 118 },
  { type: 'Locker', total: 120, used: 35, remaining: 85 },
  { type: 'Body Inbody', total: 95, used: 28, remaining: 67 },
] as const;

export const usageLedger = [
  { date: '06/05/2024 10:08', action: 'Dùng Guest Pass', delta: '-1', balanceAfter: '158', actor: 'Nguyễn Thị Hương', note: 'Check-in khách giới thiệu' },
  { date: '06/05/2024 09:57', action: 'Cấp Guest Pass', delta: '+5', balanceAfter: '159', actor: 'Hệ thống', note: 'Tặng theo chương trình' },
  { date: '05/05/2024 16:21', action: 'Dùng PT Session', delta: '-1', balanceAfter: '118', actor: 'Lê Minh Quân', note: 'PT buổi sáng' },
  { date: '05/05/2024 11:03', action: 'Cấp PT Session', delta: '+3', balanceAfter: '119', actor: 'Hệ thống', note: 'Gia hạn gói Pro' },
] as const;

export const shiftReconciliations = [
  { shift: 'Ca A (06:00 - 14:00)', date: '06/05/2024', expected: '15.500.000 đ', actual: '16.750.000 đ', diff: '+1.250.000 đ', reason: 'Phát sinh thu thêm', status: 'Chờ duyệt', reviewer: 'Phạm Văn Duy' },
  { shift: 'Ca B (14:00 - 22:00)', date: '06/05/2024', expected: '18.300.000 đ', actual: '16.700.000 đ', diff: '-1.600.000 đ', reason: 'Hủy gói, hoàn tiền', status: 'Chờ duyệt', reviewer: 'Nguyễn Quang Huy' },
  { shift: 'Ca C (22:00 - 06:00)', date: '05/05/2024', expected: '8.700.000 đ', actual: '8.700.000 đ', diff: '0 đ', reason: '-', status: 'Đã duyệt', reviewer: 'Trần Minh Đức' },
] as const;

export const quickReports = [
  { label: 'Doanh thu', value: '1.248.750.000 đ', trend: '+12.6%', color: 'violet', points: 'M10 50 L22 42 L34 48 L46 31 L58 36 L70 21 L82 28 L94 14' },
  { label: 'Hội viên mới', value: '186', trend: '+9.9%', color: 'teal', points: 'M10 45 L22 44 L34 39 L46 41 L58 35 L70 30 L82 33 L94 18' },
  { label: 'Check-in', value: '9.842', trend: '+15.3%', color: 'blue', points: 'M10 46 L22 37 L34 42 L46 28 L58 34 L70 23 L82 27 L94 19' },
  { label: 'Churn rate', value: '3.2%', trend: '-0.6%', color: 'red', points: 'M10 22 L22 28 L34 24 L46 36 L58 30 L70 42 L82 39 L94 47' },
  { label: 'Công nợ', value: '2.850.000 đ', trend: '+7.1%', color: 'blue', points: 'M10 48 L22 40 L34 43 L46 31 L58 34 L70 25 L82 29 L94 16' },
] as const;

export const auditLogs = [
  { actor: 'Nguyễn Thị Hương', action: 'Cập nhật gói tập', time: '06/05/2024 10:12', target: 'Trần Bảo Ngọc' },
  { actor: 'Phạm Văn Duy', action: 'Duyệt ca lệch tiền', time: '06/05/2024 09:48', target: 'Ca A (06/05/2024)' },
  { actor: 'Hệ thống', action: 'Gia hạn gói tự động', time: '06/05/2024 09:31', target: '8 hội viên' },
  { actor: 'Lê Minh Quân', action: 'Check-in', time: '06/05/2024 09:47', target: 'Chi nhánh Q.1' },
  { actor: 'Nguyễn Hà Anh', action: 'Tạo ticket', time: '06/05/2024 08:58', target: 'CT-1023' },
] as const;
