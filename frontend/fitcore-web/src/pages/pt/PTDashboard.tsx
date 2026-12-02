import { Activity, CalendarDays, ClipboardList, Dumbbell, HeartPulse, Ruler } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { authService } from '../../services/authService';

const modules = [
  { title: 'Lịch dạy', desc: 'Xem lịch PT cá nhân, lớp nhóm, trạng thái xác nhận và danh sách chờ.', icon: <CalendarDays className="h-6 w-6 text-indigo-600" /> },
  { title: 'Học viên phụ trách', desc: 'Danh sách hội viên đang theo PT, mục tiêu và mức độ tuân thủ lịch.', icon: <Activity className="h-6 w-6 text-emerald-600" /> },
  { title: 'Giáo án tập', desc: 'Thiết kế bài tập theo tuần, ghi chú kỹ thuật và mức tạ mục tiêu.', icon: <Dumbbell className="h-6 w-6 text-purple-600" /> },
  { title: 'Body Metrics', desc: 'Theo dõi cân nặng, body fat, vòng đo và ảnh tiến trình.', icon: <Ruler className="h-6 w-6 text-amber-600" /> },
  { title: 'Sức khỏe & cảnh báo', desc: 'Ghi nhận chấn thương, giới hạn vận động và khuyến nghị cường độ.', icon: <HeartPulse className="h-6 w-6 text-rose-600" /> },
  { title: 'Nhận xét buổi tập', desc: 'Ghi chú hoàn thành, bài cần cải thiện và nội dung buổi tiếp theo.', icon: <ClipboardList className="h-6 w-6 text-blue-600" /> },
];

export function PTDashboard() {
  const user = authService.getCurrentUser();
  if (!user) return null;

  return (
    <DashboardLayout
      user={user}
      title="Bảng điều khiển PT"
      subtitle="Theo dõi lịch dạy, học viên phụ trách, giáo án tập và chỉ số cơ thể để cá nhân hóa tiến trình."
      metrics={[
        { label: 'Buổi dạy hôm nay', value: '8', helper: '2 buổi chờ xác nhận' },
        { label: 'Học viên phụ trách', value: '32', helper: '5 người cần cập nhật metrics' },
        { label: 'Tỷ lệ hoàn thành', value: '91%', helper: 'Tuần hiện tại' },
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
