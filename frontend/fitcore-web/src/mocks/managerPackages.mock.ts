export type PackageStatus = 'ACTIVE' | 'DRAFT' | 'ARCHIVED';
export type PackageType = 'Gym' | 'PT' | 'Group Class' | 'Hybrid';

export const packageKpis = [
  { label: 'Tổng gói', value: '18', helper: '4 loại gói đang quản lý', tone: 'blue', icon: 'packages' },
  { label: 'Đang kinh doanh', value: '12', helper: 'Hiển thị trên kênh bán', tone: 'green', icon: 'store' },
  { label: 'Gói active', value: '1.046', helper: 'Hội viên đang sử dụng', tone: 'purple', icon: 'active' },
  { label: 'Gói draft', value: '3', helper: 'Chờ duyệt giá/quyền lợi', tone: 'amber', icon: 'draft' },
  { label: 'Doanh thu từ gói tháng này', value: '842tr', helper: '+18% so với tháng trước', tone: 'cyan', icon: 'revenue' },
] as const;

export const packageRows = [
  {
    code: 'PLAN-PREMIUM-12',
    name: 'Premium 12 Tháng',
    type: 'Hybrid' as PackageType,
    status: 'ACTIVE' as PackageStatus,
    price: '12.000.000 đ',
    duration: '365 ngày',
    activeMembers: 328,
    monthlyRevenue: '318.000.000 đ',
    benefits: 'Gym không giới hạn · 12 PT · 20 lớp nhóm',
    selected: true,
  },
  {
    code: 'PLAN-GOLD-06',
    name: 'Gold 6 Tháng',
    type: 'Gym' as PackageType,
    status: 'ACTIVE' as PackageStatus,
    price: '6.500.000 đ',
    duration: '180 ngày',
    activeMembers: 274,
    monthlyRevenue: '186.000.000 đ',
    benefits: 'Gym không giới hạn · 8 lớp nhóm · 2 body metrics',
    selected: false,
  },
  {
    code: 'PLAN-PT-TRANSFORM',
    name: 'PT Transformation',
    type: 'PT' as PackageType,
    status: 'ACTIVE' as PackageStatus,
    price: '15.900.000 đ',
    duration: '90 ngày',
    activeMembers: 96,
    monthlyRevenue: '221.000.000 đ',
    benefits: '24 PT · 6 body metrics · nutrition review',
    selected: false,
  },
  {
    code: 'PLAN-GROUP-FIT',
    name: 'Group Fit 30 Buổi',
    type: 'Group Class' as PackageType,
    status: 'DRAFT' as PackageStatus,
    price: '2.400.000 đ',
    duration: '120 ngày',
    activeMembers: 0,
    monthlyRevenue: '0 đ',
    benefits: '30 lớp nhóm · waitlist FIFO',
    selected: false,
  },
  {
    code: 'PLAN-SILVER-03',
    name: 'Silver 3 Tháng',
    type: 'Gym' as PackageType,
    status: 'ARCHIVED' as PackageStatus,
    price: '3.200.000 đ',
    duration: '90 ngày',
    activeMembers: 65,
    monthlyRevenue: '24.000.000 đ',
    benefits: 'Gym không giới hạn · 1 body metrics',
    selected: false,
  },
] as const;

export const packageDetail = {
  code: 'PLAN-PREMIUM-12',
  name: 'Premium 12 Tháng',
  type: 'Hybrid' as PackageType,
  status: 'ACTIVE' as PackageStatus,
  price: '12.000.000 đ',
  duration: '365 ngày',
  sellingChannels: 'Quầy lễ tân, landing campaign, telesales',
  description: 'Gói tổng hợp dành cho hội viên muốn tập gym dài hạn, có PT định kỳ và lớp nhóm.',
  planBenefits: [
    { benefitType: 'GYM_ACCESS', quantity: 'Không giới hạn', cycle: 'Trong thời hạn gói', rule: 'Check-in hợp lệ mỗi ngày', description: 'Quyền vào phòng tập trong thời hạn gói.', status: 'ACTIVE' },
    { benefitType: 'PT_SESSION', quantity: '12 buổi', cycle: 'Theo gói', rule: 'Trừ 1 lượt khi lịch PT hoàn tất', description: 'Buổi PT 1-1 theo lịch đặt với huấn luyện viên.', status: 'ACTIVE' },
    { benefitType: 'GROUP_CLASS', quantity: '20 buổi', cycle: 'Theo gói', rule: 'Trừ 1 lượt khi tham gia lớp', description: 'Lượt tham gia lớp nhóm, hỗ trợ waitlist khi lớp đầy.', status: 'ACTIVE' },
    { benefitType: 'BODY_METRICS', quantity: '4 lần', cycle: 'Mỗi quý', rule: 'Ghi chỉ số bởi PT hoặc lễ tân', description: 'Đo chỉ số cơ thể định kỳ để theo dõi tiến trình.', status: 'ACTIVE' },
  ],
  entitlementPreview: [
    { step: 'Plan', value: 'Gói tập Premium 12 Tháng' },
    { step: 'PlanBenefit', value: 'Cấu hình quyền lợi đi kèm gói' },
    { step: 'Entitlement', value: 'Sinh quyền lợi cho hội viên sau khi hóa đơn PAID' },
    { step: 'Sổ quyền lợi / UsageLedger', value: 'Ghi nhận mỗi lần cấp, dùng, hoàn hoặc điều chỉnh quyền lợi' },
  ],
  performance: [
    { label: 'Hội viên active', value: '328' },
    { label: 'Doanh thu tháng', value: '318tr' },
    { label: 'Tỷ lệ gia hạn', value: '67%' },
    { label: 'Nợ phát sinh', value: '12 hóa đơn' },
  ],
  auditLogs: [
    { actor: 'Nguyễn Minh Quản', action: 'Cập nhật giá bán', time: 'Hôm nay 10:12' },
    { actor: 'Hệ thống', action: 'Đồng bộ quyền lợi mẫu', time: 'Hôm qua 21:05' },
    { actor: 'Nguyễn Minh Quản', action: 'Thêm PlanBenefit BODY_METRICS', time: '12/05/2026 15:40' },
  ],
} as const;

export const packageTypeSummary = [
  { type: 'Hybrid', packages: '5 gói', revenue: '512tr', note: 'Doanh thu tốt nhất' },
  { type: 'Gym', packages: '7 gói', revenue: '210tr', note: 'Tỷ lệ gia hạn ổn định' },
  { type: 'PT', packages: '4 gói', revenue: '98tr', note: 'Cần cân đối quota PT' },
  { type: 'Group Class', packages: '2 gói', revenue: '22tr', note: 'Đang thử nghiệm' },
] as const;

export const packageAttention = [
  { title: 'Gói cần chú ý', value: 'Silver 3 Tháng', meta: 'ARCHIVED nhưng còn 65 hội viên đang sử dụng', tone: 'orange' },
  { title: 'Hiệu suất thấp', value: 'Group Fit 30 Buổi', meta: 'DRAFT 14 ngày, chưa có doanh thu', tone: 'red' },
  { title: 'Cần rà soát quyền lợi', value: 'PT Transformation', meta: '24 PT_SESSION cần kiểm tra quota trainer', tone: 'purple' },
] as const;

export const packageBusinessRules = [
  'Không chỉnh trực tiếp Entitlement (quyền lợi đã sinh cho hội viên) từ trang gói tập.',
  'PlanBenefit là cấu hình mẫu để sinh quyền lợi khi hội viên mua gói.',
  'Mọi thay đổi giá/quyền lợi phải ghi AuditLog để truy vết.',
  'Gói archived vẫn có thể có hội viên đang sử dụng đến hết thời hạn.',
] as const;
