export const statusLabel: Record<string, { label: string; color: string }> = {
  ACTIVE:      { label: 'Đang hoạt động',        color: 'bg-emerald-100 text-emerald-800' },
  FROZEN:      { label: 'Đóng băng',              color: 'bg-blue-100 text-blue-800' },
  EXPIRED:     { label: 'Hết hạn',                color: 'bg-orange-100 text-orange-800' },
  DEBT:        { label: 'Có công nợ',             color: 'bg-red-100 text-red-800' },
  PAID:        { label: 'Đã thanh toán',           color: 'bg-emerald-100 text-emerald-800' },
  UNPAID:      { label: 'Chưa thanh toán',         color: 'bg-red-100 text-red-800' },
  PARTIAL:     { label: 'Thanh toán một phần',     color: 'bg-amber-100 text-amber-800' },
  VALID:       { label: 'Hợp lệ',                  color: 'bg-emerald-100 text-emerald-800' },
  REJECTED:    { label: 'Từ chối',                 color: 'bg-red-100 text-red-800' },
  PENDING:     { label: 'Chờ duyệt',               color: 'bg-amber-100 text-amber-800' },
  APPROVED:    { label: 'Đã duyệt',                color: 'bg-emerald-100 text-emerald-800' },
  NEW:         { label: 'Mới',                     color: 'bg-blue-100 text-blue-800' },
  IN_PROGRESS: { label: 'Đang xử lý',             color: 'bg-violet-100 text-violet-800' },
  OVERDUE:     { label: 'Quá hạn',                 color: 'bg-red-100 text-red-800' },
  SUCCESSFUL:  { label: 'Thành công',              color: 'bg-emerald-100 text-emerald-800' },
  FAILED:      { label: 'Thất bại',                color: 'bg-slate-100 text-slate-800' },
  BOOKED:      { label: 'Đã đặt',                  color: 'bg-blue-100 text-blue-800' },
  COMPLETED:   { label: 'Hoàn tất',                color: 'bg-emerald-100 text-emerald-800' },
  CANCELLED:   { label: 'Đã hủy',                  color: 'bg-slate-100 text-slate-800' },
  NO_SHOW:     { label: 'Vắng mặt',                color: 'bg-orange-100 text-orange-800' },
  WAITING:     { label: 'Đang chờ',                color: 'bg-amber-100 text-amber-800' },
};

export const benefitLabel: Record<string, string> = {
  PT_SESSION:   'Buổi tập với HLV',
  GROUP_CLASS:  'Buổi lớp nhóm',
  GYM_ACCESS:   'Vào phòng tập',
  BODY_METRICS: 'Buổi đo chỉ số',
  GUEST_PASS:   'Vé khách mời',
};

export const rejectReasonLabel: Record<string, string> = {
  EXPIRED:          'Gói tập đã hết hạn',
  FROZEN:           'Gói đang đóng băng',
  DEBT:             'Còn khoản chưa thanh toán',
  QR_EXPIRED:       'Mã QR đã hết hạn (quá 60 giây)',
  DUPLICATE:        'Đã check-in trong 4 giờ qua',
  MEMBER_NOT_FOUND: 'Không tìm thấy hội viên',
};
