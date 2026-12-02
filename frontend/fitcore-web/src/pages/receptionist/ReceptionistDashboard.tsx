import { CalendarCheck, ClipboardList, CreditCard, DoorOpen, QrCode, ShoppingBag } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { authService } from '../../services/authService';

const modules = [
  { title: 'Check-in QR', desc: 'Quét QR, kiểm tra rule hợp lệ, hết hạn, đóng băng, nợ phí và trùng lượt.', icon: <QrCode className="h-5 w-5 text-indigo-600" /> },
  { title: 'Bán gói', desc: 'Tạo đơn hàng, thanh toán và sinh quyền lợi sử dụng cho hội viên.', icon: <ShoppingBag className="h-5 w-5 text-emerald-600" /> },
  { title: 'Tư vấn khách mới', desc: 'Tiếp nhận khách tiềm năng, ghi chú nhu cầu và lên lịch chăm sóc.', icon: <ClipboardList className="h-5 w-5 text-blue-600" /> },
  { title: 'Booking', desc: 'Đặt lịch PT/lớp nhóm, kiểm tra sức chứa và danh sách chờ.', icon: <CalendarCheck className="h-5 w-5 text-purple-600" /> },
  { title: 'Shift Close', desc: 'Đóng ca, đối soát tiền mặt, giao dịch thẻ và gửi quản lý duyệt.', icon: <DoorOpen className="h-5 w-5 text-amber-600" /> },
  { title: 'Thanh toán nhanh', desc: 'Tra cứu hóa đơn, ghi nhận công nợ và xuất biên nhận.', icon: <CreditCard className="h-5 w-5 text-rose-600" /> },
];

export function ReceptionistDashboard() {
  const user = authService.getCurrentUser();
  if (!user) return null;

  return (
    <DashboardLayout
      user={user}
      title="Bảng điều khiển Lễ tân"
      subtitle="Không gian thao tác nhanh cho check-in, bán gói, enquiry, booking và đóng ca cuối ngày."
      metrics={[
        { label: 'Check-in hôm nay', value: '186', helper: '12 lượt bị chặn bởi rule' },
        { label: 'Tư vấn khách mới mới', value: '24', helper: '9 khách cần gọi lại' },
        { label: 'Doanh số ca', value: '18.6M', helper: 'Chưa đóng ca' },
      ]}
    >
      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {modules.map((module) => (
          <div key={module.title} className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md">
            <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-slate-50">{module.icon}</div>
            <h2 className="text-xl font-black text-slate-900">{module.title}</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-500">{module.desc}</p>
          </div>
        ))}
      </div>
    </DashboardLayout>
  );
}
