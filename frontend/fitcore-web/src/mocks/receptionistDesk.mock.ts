export type CheckInCase = 'VALID' | 'EXPIRED' | 'FROZEN' | 'DEBT' | 'QR_EXPIRED' | 'DUPLICATE';

export const checkInCases: CheckInCase[] = ['VALID', 'EXPIRED', 'FROZEN', 'DEBT', 'QR_EXPIRED', 'DUPLICATE'];

export const caseLabels: Record<CheckInCase, string> = {
  VALID: 'Thành công',
  EXPIRED: 'Gói đã hết hạn',
  FROZEN: 'Đang tạm ngưng gói',
  DEBT: 'Còn công nợ',
  QR_EXPIRED: 'Mã QR đã hết hạn',
  DUPLICATE: 'Đã check-in gần đây',
};

export const deskMetrics = [
  { label: 'Check-in hôm nay', value: '186', hint: '+14 so với hôm qua' },
  { label: 'Thành công', value: '174', hint: '93.5% hợp lệ' },
  { label: 'Bị từ chối', value: '12', hint: 'Cần xử lý tại quầy' },
  { label: 'Ca hiện tại', value: 'Ca A · 06:00 - 14:00', hint: 'Lễ tân: Trần Thu Lễ Tân' },
] as const;

export const mockCheckInByCase = {
  VALID: {
    status: 'VALID',
    input: 'FC-000123',
    member: {
      name: 'Nguyễn Văn An',
      code: 'FC-000123',
      avatar: 'NA',
      currentPackage: 'Premium 12 tháng',
      expiresAt: '11/01/2027',
      debt: '0 đ',
      status: 'Đang hoạt động',
    },
    message: 'Hội viên hợp lệ, có thể xác nhận check-in.',
    benefits: [
      { label: 'Vào phòng tập', value: 'Không giới hạn' },
      { label: 'Buổi tập với PT', value: '4 / 12 buổi' },
      { label: 'Lớp nhóm', value: '8 / 20 lượt' },
      { label: 'Lần đo chỉ số cơ thể', value: '2 / 4 lượt' },
    ],
  },
  EXPIRED: {
    status: 'REJECTED',
    input: 'FC-000126',
    memberName: 'Phạm Minh Châu',
    memberCode: 'FC-000126',
    reason: 'Gói tập đã hết hạn ngày 15/05/2026.',
    nextActions: ['Bán/gia hạn gói', 'Xem hóa đơn'],
  },
  FROZEN: {
    status: 'REJECTED',
    input: 'FC-000124',
    memberName: 'Trần Thị Bích Ngọc',
    memberCode: 'FC-000124',
    reason: 'Hội viên đang trong thời gian đóng băng gói.',
    nextActions: ['Mở băng / gia hạn', 'Đặt lịch tư vấn'],
  },
  DEBT: {
    status: 'REJECTED',
    input: 'FC-000127',
    memberName: 'Hoàng Đức Duy',
    memberCode: 'FC-000127',
    reason: 'Hội viên có công nợ 1.450.000 đ chưa thanh toán.',
    nextActions: ['Xem hóa đơn', 'Thu công nợ'],
  },
  QR_EXPIRED: {
    status: 'REJECTED',
    input: 'QR-EXPIRED-9081',
    memberName: 'Lê Quang Huy',
    memberCode: 'FC-000125',
    reason: 'Mã QR đã hết hạn. Vui lòng yêu cầu hội viên tạo mã mới.',
    nextActions: ['Yêu cầu làm mới QR', 'Nhập SĐT/mã hội viên'],
  },
  DUPLICATE: {
    status: 'REJECTED',
    input: 'FC-000128',
    memberName: 'Đặng Tuấn Kiệt',
    memberCode: 'FC-000128',
    reason: 'Hội viên đã check-in hợp lệ trong vòng 4 giờ gần đây.',
    nextActions: ['Xem lịch sử check-in', 'Đặt lịch dịch vụ'],
  },
} as const;

export type RecentCheckInItem = {
  time: string;
  member: string;
  code: string;
  result: 'Thành công' | 'Từ chối';
  note: string;
};

export const recentCheckIns: RecentCheckInItem[] = [
  { time: '08:42', member: 'Lê Quang Huy', code: 'FC-000125', result: 'Thành công', note: 'Check-in QR hợp lệ' },
  { time: '08:35', member: 'Hoàng Đức Duy', code: 'FC-000127', result: 'Từ chối', note: 'Có công nợ' },
  { time: '08:21', member: 'Nguyễn Văn An', code: 'FC-000123', result: 'Thành công', note: 'Check-in tại quầy' },
] as const;

export const attentionAlerts = [
  '3 hội viên sắp hết hạn trong 3 ngày tới.',
  '2 hội viên bị từ chối do công nợ trong ca hiện tại.',
] as const;

export const quickActions = ['Tạo hội viên', 'Bán/gia hạn gói', 'Đặt lịch', 'Xem hóa đơn', 'Đóng ca'] as const;
