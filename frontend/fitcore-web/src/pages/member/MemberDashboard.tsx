import { Calendar, Gift, LineChart, QrCode, ShieldCheck, WalletCards } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { authService } from '../../services/authService';

const modules = [
  { title: 'QR Check-in', desc: 'Mã QR cá nhân để check-in nhanh, có thời hạn và rule chống trùng lượt.', icon: <QrCode className="h-6 w-6 text-indigo-600" /> },
  { title: 'Gói hiện tại', desc: 'FitCore Premium 12 tháng, trạng thái còn hiệu lực và ngày gia hạn.', icon: <WalletCards className="h-6 w-6 text-emerald-600" /> },
  { title: 'Quyền lợi còn lại', desc: 'Theo dõi số buổi PT, lượt lớp nhóm, ngày freeze và ưu đãi đi kèm.', icon: <Gift className="h-6 w-6 text-purple-600" /> },
  { title: 'Lịch tập', desc: 'Lịch PT, lớp nhóm đã đặt, trạng thái xác nhận và nhắc lịch.', icon: <Calendar className="h-6 w-6 text-amber-600" /> },
  { title: 'Tiến trình', desc: 'Biểu đồ cân nặng, số đo, ảnh trước/sau và mục tiêu cá nhân.', icon: <LineChart className="h-6 w-6 text-blue-600" /> },
  { title: 'Quy định gói', desc: 'Điều kiện check-in, đóng băng, gia hạn và sử dụng quyền lợi.', icon: <ShieldCheck className="h-6 w-6 text-rose-600" /> },
];

export function MemberDashboard() {
  const user = authService.getCurrentUser();
  if (!user) return null;

  return (
    <DashboardLayout
      user={user}
      title="Cổng hội viên"
      subtitle="Không gian cá nhân cho QR check-in, gói hiện tại, quyền lợi còn lại, lịch tập và tiến trình luyện tập."
      metrics={[
        { label: 'Ngày còn lại', value: '214', helper: 'FitCore Premium' },
        { label: 'Buổi PT còn lại', value: '18', helper: 'Hết hạn sau 90 ngày' },
        { label: 'Check-in tháng này', value: '12', helper: 'Mục tiêu: 18 lượt' },
      ]}
    >
      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {modules.map((module) => (
          <div key={module.title} className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md">
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-50">{module.icon}</div>
            <h2 className="text-xl font-black text-slate-900">{module.title}</h2>
            <p className="mt-2 text-sm leading-relaxed font-medium text-slate-500">{module.desc}</p>
          </div>
        ))}
      </div>
    </DashboardLayout>
  );
}
