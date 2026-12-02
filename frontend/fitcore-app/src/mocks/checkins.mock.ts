export const demoCheckInCases = {
  VALID: {
    memberId: 'HV-001', code: 'FC-000123', name: 'Nguyễn Văn An',
    status: 'VALID', packageName: 'Premium 12 Tháng', expiry: '01/11/2026',
    debt: 0, assignedPT: 'Lê Quốc PT',
    benefits: [
      { type: 'GYM_ACCESS', label: 'Vào phòng tập', total: 365, used: 154 },
      { type: 'PT_SESSION', label: 'Buổi tập với HLV', total: 12, used: 8 },
      { type: 'GROUP_CLASS', label: 'Buổi lớp nhóm', total: 20, used: 12 },
      { type: 'BODY_METRICS', label: 'Buổi đo chỉ số', total: 4, used: 2 },
    ],
  },
  EXPIRED: {
    memberId: 'HV-008', code: 'FC-000167', name: 'Võ Thanh Hà',
    status: 'REJECTED', rejectReason: 'EXPIRED',
    rejectMessage: 'Gói tập đã hết hạn từ 30 ngày trước',
    suggestions: ['Gia hạn gói', 'Mua gói mới'],
  },
  FROZEN: {
    memberId: 'HV-004', code: 'FC-000104', name: 'Phạm Minh Châu',
    status: 'REJECTED', rejectReason: 'FROZEN',
    rejectMessage: 'Gói đang đóng băng — chưa thể vào phòng tập',
    suggestions: ['Kích hoạt lại gói', 'Xem thông tin gói'],
  },
  DEBT: {
    memberId: 'HV-005', code: 'FC-000088', name: 'Hoàng Đức Duy',
    status: 'REJECTED', rejectReason: 'DEBT',
    rejectMessage: 'Còn 1.450.000đ chưa thanh toán',
    suggestions: ['Xem hóa đơn', 'Ghi nhận thu tiền'],
  },
  QR_EXPIRED: {
    memberId: 'HV-001', code: 'FC-000123', name: 'Nguyễn Văn An',
    status: 'REJECTED', rejectReason: 'QR_EXPIRED',
    rejectMessage: 'Mã QR đã hết hạn (quá 60 giây) — đề nghị hội viên làm mới mã',
    suggestions: ['Nhập thủ công mã hội viên', 'Yêu cầu làm mới QR'],
  },
  DUPLICATE: {
    memberId: 'HV-009', code: 'FC-000201', name: 'Trần Thị Bích Ngọc',
    status: 'REJECTED', rejectReason: 'DUPLICATE',
    rejectMessage: 'Đã check-in lúc 07:42 hôm nay — cần cách nhau ít nhất 4 giờ',
    suggestions: ['Xem lịch sử check-in', 'Liên hệ quản lý'],
  },
};
