export type StaffRole = 'MANAGER' | 'RECEPTIONIST' | 'PT';
export type StaffStatus = 'ACTIVE' | 'LOCKED' | 'OFFLINE';

export const staffKpis = [
  { label: 'Tổng nhân sự', value: '42', helper: '+3 trong tháng', tone: 'blue', icon: 'users' },
  { label: 'Lễ tân', value: '12', helper: '4 đang trực', tone: 'green', icon: 'receptionist' },
  { label: 'PT', value: '24', helper: '18 có lịch hôm nay', tone: 'purple', icon: 'pt' },
  { label: 'Quản lý', value: '6', helper: '2 quản lý chi nhánh', tone: 'cyan', icon: 'manager' },
  { label: 'Tài khoản khóa', value: '3', helper: 'Cần rà soát quyền', tone: 'red', icon: 'locked' },
  { label: 'Ca hôm nay', value: '31', helper: '7 ca tối', tone: 'amber', icon: 'shift' },
] as const;

export const staffRows = [
  {
    code: 'NV-0007',
    name: 'Trần Minh Tuấn',
    role: 'PT' as StaffRole,
    title: 'PT Senior',
    phone: '0901 222 333',
    email: 'tuan.tran@fitcore.vn',
    branch: 'Chi nhánh Q.1',
    shiftToday: '06:00 - 14:00',
    status: 'ACTIVE' as StaffStatus,
    performance: '8/10 lịch hoàn tất',
    selected: true,
  },
  {
    code: 'NV-0012',
    name: 'Nguyễn Hà Anh',
    role: 'RECEPTIONIST' as StaffRole,
    title: 'Lễ tân ca sáng',
    phone: '0938 456 789',
    email: 'haanh.nguyen@fitcore.vn',
    branch: 'Chi nhánh Q.1',
    shiftToday: '06:00 - 14:00',
    status: 'ACTIVE' as StaffStatus,
    performance: '26 check-in, 4 hóa đơn',
    selected: false,
  },
  {
    code: 'NV-0001',
    name: 'Nguyễn Minh Quản',
    role: 'MANAGER' as StaffRole,
    title: 'Quản lý vận hành',
    phone: '0988 111 000',
    email: 'manager01@fitcore.vn',
    branch: 'Toàn hệ thống',
    shiftToday: '08:00 - 17:00',
    status: 'ACTIVE' as StaffStatus,
    performance: '5 duyệt đối soát',
    selected: false,
  },
  {
    code: 'NV-0021',
    name: 'Lê Hoàng Vy',
    role: 'PT' as StaffRole,
    title: 'PT Yoga & Mobility',
    phone: '0912 765 432',
    email: 'vy.le@fitcore.vn',
    branch: 'Chi nhánh Q.3',
    shiftToday: '14:00 - 22:00',
    status: 'OFFLINE' as StaffStatus,
    performance: 'Chưa check-in ca',
    selected: false,
  },
  {
    code: 'NV-0034',
    name: 'Phạm Gia Bảo',
    role: 'PT' as StaffRole,
    title: 'PT Strength',
    phone: '0977 222 111',
    email: 'bao.pham@fitcore.vn',
    branch: 'Chi nhánh Q.7',
    shiftToday: 'Nghỉ hôm nay',
    status: 'LOCKED' as StaffStatus,
    performance: 'Tạm khóa do nghỉ dài ngày',
    selected: false,
  },
] as const;

export const staff360 = {
  code: 'NV-0007',
  name: 'Trần Minh Tuấn',
  role: 'PT' as StaffRole,
  title: 'PT Senior',
  phone: '0901 222 333',
  email: 'tuan.tran@fitcore.vn',
  branch: 'Chi nhánh Q.1',
  status: 'ACTIVE' as StaffStatus,
  joinedAt: '12/02/2023',
  lastLogin: 'Hôm nay, 05:52',
  accountNote: 'MFA đã bật, mật khẩu đổi 19 ngày trước.',
  permissions: ['Xem học viên được phân công', 'Cập nhật giáo án', 'Ghi nhận body metrics', 'Xử lý care ticket được giao'],
  shift: {
    time: '06:00 - 14:00',
    checkin: '05:54',
    location: 'Chi nhánh Q.1',
    status: 'Đang trong ca',
  },
  performance: [
    { label: 'Lịch PT hôm nay', value: '10' },
    { label: 'Đã hoàn tất', value: '8' },
    { label: 'Care ticket', value: '3' },
    { label: 'Đánh giá TB', value: '4.8/5' },
  ],
} as const;

export const rolePermissions = [
  { role: 'MANAGER', scope: 'Toàn hệ thống', allowed: 'Tạo/sửa/vô hiệu hóa nhân sự, duyệt đối soát, xem báo cáo, phân quyền.', restricted: 'Không xóa dữ liệu đã phát sinh nghiệp vụ.' },
  { role: 'RECEPTIONIST', scope: 'Quầy lễ tân', allowed: 'Tạo hóa đơn, check-in, tạo hội viên, đóng ca.', restricted: 'Không được duyệt đối soát hoặc phân quyền.' },
  { role: 'PT', scope: 'Huấn luyện', allowed: 'Xem học viên/lịch tập được phân công, cập nhật giáo án và chỉ số.', restricted: 'Không xem dữ liệu tài chính hoặc hội viên ngoài phân công.' },
] as const;

export const staffAttention = [
  { title: 'Tài khoản khóa', value: 'Phạm Gia Bảo', meta: 'LOCKED · Nghỉ dài ngày · cần rà soát quyền', tone: 'red' },
  { title: 'Chưa check-in ca', value: 'Lê Hoàng Vy', meta: 'Ca 14:00 - 22:00 tại Q.3', tone: 'amber' },
  { title: 'Mật khẩu sắp hết hạn', value: '3 nhân sự', meta: 'Cần đổi mật khẩu trong 7 ngày', tone: 'purple' },
] as const;

export const staffAuditLogs = [
  { actor: 'Nguyễn Minh Quản', action: 'Cập nhật quyền PT', target: 'Trần Minh Tuấn', time: 'Hôm nay 09:12' },
  { actor: 'Hệ thống', action: 'Khóa tài khoản do nghỉ dài ngày', target: 'Phạm Gia Bảo', time: 'Hôm qua 18:05' },
  { actor: 'Nguyễn Minh Quản', action: 'Đặt lại mật khẩu', target: 'Nguyễn Hà Anh', time: 'Hôm qua 15:44' },
  { actor: 'Hệ thống', action: 'Ghi nhận đăng nhập', target: 'Lê Hoàng Vy', time: '13/05/2026 21:10' },
] as const;

export const staffBusinessNotes = [
  'Chỉ Quản lý được tạo/sửa/vô hiệu hóa tài khoản nhân sự.',
  'Không xóa nhân sự đã phát sinh Payment, Shift, Booking hoặc AuditLog.',
  'PT chỉ được xem học viên/lịch tập được phân công.',
  'Lễ tân được tạo hóa đơn, check-in, đóng ca nhưng không được duyệt đối soát.',
  'Mọi thay đổi phân quyền/trạng thái tài khoản phải ghi AuditLog.',
] as const;
