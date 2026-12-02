import { Link } from 'react-router-dom';
import { Dumbbell, QrCode, Users, CreditCard, Calendar, ArrowRight } from 'lucide-react';
import { ROUTES } from '@/shared/config/routes';
import { Button } from '@/shared/ui';

const features = [
  { icon: Users, title: 'Quản lý hội viên', desc: 'Hồ sơ đầy đủ, theo dõi tình trạng và lịch sử tập luyện của từng hội viên.', tone: 'bg-blue-50 text-blue-600' },
  { icon: QrCode, title: 'Điểm danh QR', desc: 'Check-in nhanh bằng mã QR, kiểm tra quyền lợi tức thì tại quầy lễ tân.', tone: 'bg-emerald-50 text-emerald-600' },
  { icon: CreditCard, title: 'Gói tập & Thanh toán', desc: 'Bán gói, gia hạn, theo dõi hóa đơn và công nợ một cách trực quan.', tone: 'bg-violet-50 text-violet-600' },
  { icon: Calendar, title: 'Lớp nhóm & PT', desc: 'Đặt lịch, quản lý danh sách chờ và theo dõi tiến trình học viên.', tone: 'bg-amber-50 text-amber-600' },
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      {/* Navbar */}
      <header className="sticky top-0 z-50 bg-[#06152a] text-white shadow-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2 text-xl font-black">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-400/15 text-cyan-300 ring-1 ring-cyan-300/20">
              <Dumbbell className="h-5 w-5" />
            </span>
            FitCore
          </div>
          <div className="flex items-center gap-3">
            <Link to={ROUTES.STAFF_LOGIN}>
              <Button variant="ghost" size="sm" className="text-slate-300 hover:text-white hover:bg-white/10">
                Nhân sự
              </Button>
            </Link>
            <Link to={ROUTES.MEMBER_LOGIN}>
              <Button size="sm" className="bg-indigo-500 hover:bg-indigo-400">
                Hội viên
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="bg-gradient-to-br from-slate-900 via-indigo-900 to-purple-900 text-white">
        <div className="mx-auto max-w-6xl px-6 py-20 flex flex-col md:flex-row items-center gap-12">
          <div className="flex-1 text-center md:text-left">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-xs font-semibold text-cyan-300 mb-6">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
              SE104.Q28 — 2026
            </div>
            <h1 className="text-4xl md:text-5xl font-black leading-tight mb-5">
              FitCore<br />
              <span className="text-cyan-400">Gym Management</span>
            </h1>
            <p className="text-lg text-white/70 mb-8 max-w-lg">
              Hệ thống quản lý phòng gym toàn diện — từ hội viên, gói tập, lễ tân đến huấn luyện viên.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center md:justify-start">
              <Link to={ROUTES.STAFF_LOGIN}>
                <Button size="lg" className="bg-indigo-500 hover:bg-indigo-400 w-full sm:w-auto">
                  Đăng nhập nhân sự <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to={ROUTES.MEMBER_LOGIN}>
                <Button size="lg" variant="secondary" className="bg-white/10 text-white border-white/20 hover:bg-white/20 w-full sm:w-auto">
                  Đăng nhập hội viên
                </Button>
              </Link>
            </div>
          </div>
          <div className="flex-1 flex justify-center">
            <img
              src="https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600"
              alt="Gym"
              className="rounded-2xl shadow-2xl max-w-sm w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="text-center mb-12">
          <h2 className="text-2xl font-black text-slate-900 mb-3">Tất cả trong một nền tảng</h2>
          <p className="text-slate-500">Công cụ chuyên nghiệp cho đội ngũ vận hành phòng gym hiện đại</p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map(f => (
            <div key={f.title} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
              <div className={`inline-flex rounded-xl p-3 mb-4 ${f.tone}`}>
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-slate-900 mb-2">{f.title}</h3>
              <p className="text-sm text-slate-500 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 py-8 text-center text-sm text-slate-400">
        FitCore — SE104.Q28 — 2026
      </footer>
    </div>
  );
}
