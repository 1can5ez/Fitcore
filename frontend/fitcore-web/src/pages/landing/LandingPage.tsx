import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  Crown,
  Dumbbell,
  Gift,
  Headset,
  Heart,
  IdCard,
  Mail,
  MessageSquare,
  Phone,
  QrCode,
  Send,
  ShieldCheck,
  User,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { Navbar } from '../../components/layout/Navbar';
import { ROUTES } from '../../constants/routes';

const features = [
  { title: 'Quản lý hội viên & hồ sơ 360°', desc: 'Hồ sơ 360°, lịch sử mua gói, sử dụng, điểm nợ, đóng băng, rủi ro rời bỏ và tương tác CSKH.', icon: <Users className="h-6 w-6 text-blue-600" />, iconBg: 'bg-blue-100' },
  { title: 'Gói tập, quyền lợi & Usage Ledger', desc: 'Bán gói tạo quyền lợi, trừ quyền lợi theo quy tắc và ghi sổ Usage Ledger.', icon: <IdCard className="h-6 w-6 text-emerald-600" />, iconBg: 'bg-emerald-100' },
  { title: 'Check-in QR có quy tắc kiểm tra', desc: 'Check-in nhanh bằng QR với 6 rule validation: hợp lệ, hết hạn, đóng băng, nợ phí, QR hết hạn, trùng lượt.', icon: <QrCode className="h-6 w-6 text-purple-600" />, iconBg: 'bg-purple-100' },
  { title: 'Đặt lịch PT, lớp nhóm & danh sách chờ', desc: 'Đặt lịch PT/lớp nhóm, giới hạn sức chứa, danh sách chờ và nhắc lịch tự động.', icon: <Calendar className="h-6 w-6 text-amber-600" />, iconBg: 'bg-amber-100' },
  { title: 'Chăm sóc rời bỏ (Churn Care)', desc: 'Nhận diện rủi ro rời bỏ, phân loại và tự động kích hoạt hành động chăm sóc.', icon: <Heart className="h-6 w-6 text-rose-600" />, iconBg: 'bg-rose-100' },
  { title: 'Đóng ca & kiểm tra chéo', desc: 'Đối soát ca theo quy trình Maker-Checker, khóa ca an toàn và minh bạch.', icon: <ShieldCheck className="h-6 w-6 text-indigo-600" />, iconBg: 'bg-indigo-100' },
  { title: 'Báo cáo vận hành & Audit Log', desc: 'Dashboard theo thời gian thực, báo cáo đa chiều và Audit Log đầy đủ.', icon: <BarChart3 className="h-6 w-6 text-cyan-600" />, iconBg: 'bg-cyan-100' },
  { title: 'Giáo án tập & chỉ số cơ thể', desc: 'Lập giáo án cá nhân, theo dõi chỉ số cơ thể và tiến trình tập luyện.', icon: <Dumbbell className="h-6 w-6 text-orange-600" />, iconBg: 'bg-orange-100' },
];

const roles = [
  { title: 'Quản lý', icon: <Crown className="h-6 w-6 text-blue-600" />, iconBg: 'bg-blue-100', tasks: ['Quản lý toàn diện vận hành', 'Báo cáo & phân tích', 'Phân quyền & cấu hình'] },
  { title: 'Lễ tân', icon: <Headset className="h-6 w-6 text-emerald-600" />, iconBg: 'bg-emerald-100', tasks: ['Tư vấn & tạo hồ sơ', 'Bán gói & thanh toán', 'Check-in & đặt lịch'] },
  { title: 'PT', icon: <Activity className="h-6 w-6 text-purple-600" />, iconBg: 'bg-purple-100', tasks: ['Quản lý học viên', 'Lập kế hoạch tập luyện', 'Theo dõi tiến trình'] },
  { title: 'Hội viên', icon: <User className="h-6 w-6 text-orange-600" />, iconBg: 'bg-orange-100', tasks: ['Xem gói & lịch sử sử dụng', 'Đặt lịch & check-in', 'Theo dõi tiến trình cá nhân'] },
];

const workflow = [
  { id: 1, title: 'Hội viên mới', desc: 'Tạo hồ sơ & tư vấn', icon: <Users className="h-5 w-5" />, color: 'text-blue-500', bg: 'bg-blue-50' },
  { id: 2, title: 'Hội viên', desc: 'Xác nhận & phân loại', icon: <User className="h-5 w-5" />, color: 'text-emerald-500', bg: 'bg-emerald-50' },
  { id: 3, title: 'Thanh toán', desc: 'Đơn hàng/Hóa đơn', icon: <CreditCard className="h-5 w-5" />, color: 'text-amber-500', bg: 'bg-amber-50' },
  { id: 4, title: 'Quyền lợi', desc: 'Sinh quyền lợi', icon: <Gift className="h-5 w-5" />, color: 'text-purple-500', bg: 'bg-purple-50' },
  { id: 5, title: 'Check-in QR', desc: 'Validation rule', icon: <QrCode className="h-5 w-5" />, color: 'text-indigo-500', bg: 'bg-indigo-50' },
  { id: 6, title: 'Đặt lịch', desc: 'PT/Lớp nhóm', icon: <Calendar className="h-5 w-5" />, color: 'text-pink-500', bg: 'bg-pink-50' },
  { id: 7, title: 'Churn Care', desc: 'Chăm sóc hội viên', icon: <Heart className="h-5 w-5" />, color: 'text-rose-500', bg: 'bg-rose-50' },
  { id: 8, title: 'Đóng ca', desc: 'Đối soát & khóa ca', icon: <ShieldCheck className="h-5 w-5" />, color: 'text-slate-500', bg: 'bg-slate-50' },
];

const qrRules = [
  { title: 'HỢP LỆ', desc: 'Hội viên hợp lệ, còn thời hạn sử dụng', icon: <CheckCircle2 className="h-5 w-5 text-emerald-500" /> },
  { title: 'HẾT HẠN', desc: 'Thẻ/gói đã hết hạn', icon: <Clock className="h-5 w-5 text-amber-500" /> },
  { title: 'ĐÓNG BĂNG', desc: 'Hội viên đang bị đóng băng', icon: <XCircle className="h-5 w-5 text-blue-500" /> },
  { title: 'CÒN NỢ', desc: 'Hội viên đang nợ phí', icon: <AlertCircle className="h-5 w-5 text-rose-500" /> },
  { title: 'QR HẾT HẠN', desc: 'QR code đã hết hạn', icon: <QrCode className="h-5 w-5 text-purple-500" /> },
  { title: 'TRÙNG LƯỢT', desc: 'Trùng lượt check-in', icon: <Copy className="h-5 w-5 text-slate-500" /> },
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-[#eef2f6] font-sans">
      <Navbar />
      <div className="flex-1 pb-16">
        <div className="mt-8 px-4 sm:px-6 lg:px-8">
          <main className="mx-auto max-w-[1400px] rounded-[2rem] border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:p-8">
            <section className="relative flex flex-col items-center gap-8 overflow-hidden rounded-[1.5rem] bg-gradient-to-br from-[#1e40af] via-[#6b21a8] to-[#be123c] p-6 text-white shadow-lg lg:flex-row lg:px-10 lg:py-8">
              <div className="absolute right-0 top-0 h-[500px] w-[500px] -translate-y-1/2 translate-x-1/3 rounded-full bg-white/5 blur-3xl" />
              <div className="absolute bottom-0 left-0 h-[400px] w-[400px] -translate-x-1/4 translate-y-1/2 rounded-full bg-white/5 blur-3xl" />
              <div className="relative z-10 flex-1 space-y-4 lg:pr-4">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-sm font-medium backdrop-blur-sm">
                  <Dumbbell className="h-4 w-4 text-indigo-200" />
                  <span>Hệ thống quản lý phòng gym</span>
                </div>
                <h1 className="text-3xl font-bold leading-[1.1] tracking-tight md:text-4xl lg:text-[3rem]">Quản lý phòng <br className="hidden lg:block" /> gym FitCore</h1>
                <p className="mt-2 max-w-xl text-sm font-light leading-relaxed text-white/90 md:text-base">Hệ thống quản lý phòng gym theo quy trình nghiệp vụ thực tế: từ hội viên, bán gói, sinh quyền lợi, check-in QR, đặt lịch PT/lớp nhóm, chăm sóc rời bỏ đến đóng ca và báo cáo quản lý.</p>
                <div className="flex flex-wrap gap-3 pt-3">
                  <Link to={ROUTES.MEMBER_LOGIN} className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-slate-900 shadow-lg shadow-black/10 transition-colors hover:bg-slate-50 sm:w-auto">Đăng nhập hội viên <ArrowRight className="ml-1 h-4 w-4" /></Link>
                  <Link to={ROUTES.STAFF_LOGIN} className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/20 sm:w-auto"><Users className="h-4 w-4" />Đăng nhập nhân sự</Link>
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  {[{ icon: <UserCheck className="h-3.5 w-3.5" />, text: '4 vai trò' }, { icon: <QrCode className="h-3.5 w-3.5" />, text: 'Check-in QR' }, { icon: <CreditCard className="h-3.5 w-3.5" />, text: 'Usage Ledger' }, { icon: <ShieldCheck className="h-3.5 w-3.5" />, text: 'Đóng ca' }].map((badge) => (
                    <div key={badge.text} className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur-sm">{badge.icon}{badge.text}</div>
                  ))}
                </div>
              </div>
              <div className="relative z-10 w-full max-w-2xl flex-[1.2] overflow-hidden rounded-2xl border border-white/20 bg-white/5 p-1.5 shadow-2xl lg:max-w-none lg:p-2">
                <img src="/gym-dashboard-screenshot.png" alt="Gym Dashboard Interface" className="aspect-[16/9] h-auto w-full rounded-xl object-cover lg:aspect-[2.2/1]" />
              </div>
            </section>

            <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
              {features.map((feature) => (
                <div key={feature.title} className="group rounded-2xl border border-slate-100 bg-white p-6 shadow-sm transition-all duration-300 hover:border-indigo-100 hover:shadow-lg">
                  <div className="flex items-start gap-4"><div className={`${feature.iconBg} shrink-0 rounded-xl p-3.5 transition-transform duration-300 group-hover:scale-110`}>{feature.icon}</div><div><h3 className="mb-2 text-[15px] font-bold leading-tight text-slate-800">{feature.title}</h3><p className="text-sm leading-relaxed text-slate-500">{feature.desc}</p></div></div>
                </div>
              ))}
            </div>

            <section className="mt-16">
              <h2 className="mb-6 flex items-center gap-2 text-2xl font-bold text-slate-800">4 vai trò trong hệ thống</h2>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {roles.map((role) => (
                  <div key={role.title} className="flex flex-col rounded-2xl border border-slate-100 bg-white p-6 shadow-sm"><div className="mb-4 flex items-center gap-3"><div className={`${role.iconBg} rounded-xl p-3`}>{role.icon}</div><h3 className="text-lg font-bold text-slate-800">{role.title}</h3></div><ul className="mt-2 space-y-2">{role.tasks.map((task) => <li key={task} className="flex items-start gap-2 text-sm text-slate-600"><div className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300" /><span>{task}</span></li>)}</ul></div>
                ))}
              </div>
            </section>

            <section className="mt-16">
              <h2 className="mb-8 text-2xl font-bold text-slate-800">Luồng nghiệp vụ chính</h2>
              <div className="overflow-x-auto rounded-2xl border border-slate-100 bg-white p-8 shadow-sm"><div className="relative flex min-w-[900px] items-start justify-between pt-2">{workflow.map((step, idx) => <Fragment key={step.id}><div className="relative z-10 flex w-28 shrink-0 flex-col items-center bg-white text-center"><div className="relative mb-3 flex flex-col items-center"><div className={`absolute -top-3 z-20 flex h-7 w-7 items-center justify-center rounded-full border-[3px] border-white text-xs font-bold text-white shadow-sm ${idx === 0 ? 'bg-blue-500' : idx === 1 ? 'bg-emerald-500' : idx === 2 ? 'bg-amber-500' : idx === 3 ? 'bg-purple-500' : idx === 4 ? 'bg-indigo-500' : idx === 5 ? 'bg-pink-500' : idx === 6 ? 'bg-rose-500' : 'bg-slate-600'}`}>{step.id}</div><div className={`relative z-10 mt-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white ${step.bg} ${step.color} shadow-sm`}>{step.icon}</div></div><h4 className="mb-1 text-sm font-bold text-slate-800">{step.title}</h4><p className="px-1 text-[11px] leading-tight text-slate-500">{step.desc}</p></div>{idx < workflow.length - 1 && <div className="relative z-0 -mx-4 mt-[44px] flex flex-1 items-center justify-center"><div className="absolute w-full border-t-[2px] border-dashed border-slate-300" /><div className="relative z-10 bg-white px-1.5"><ChevronRight className="h-5 w-5 text-slate-300" /></div></div>}</Fragment>)}</div></div>
            </section>

            <section className="mt-16 grid grid-cols-1 gap-6 pb-10 lg:grid-cols-12">
              <div className="flex h-full flex-col rounded-[2rem] border border-slate-100 bg-white p-8 shadow-sm lg:col-span-4"><div className="mb-6 flex items-center gap-3 text-xl font-bold text-slate-800"><span className="rounded-xl bg-indigo-50 p-2 text-indigo-600"><ShieldCheck className="h-6 w-6" /></span>Vì sao chọn FitCore?</div><ul className="mb-8 space-y-4">{['Không chỉ CRUD: tuân thủ quy trình nghiệp vụ phòng gym thực tế.', 'Thanh toán tạo quyền lợi và ghi sổ Usage Ledger minh bạch.', 'QR check-in, đặt lịch, churn care và đối soát ca có business rule rõ ràng.', 'Hệ thống phân quyền 4 vai trò, kiểm soát dữ liệu và thao tác chặt chẽ.'].map((text) => <li key={text} className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" /><span className="text-sm leading-relaxed text-slate-600">{text}</span></li>)}</ul><div className="mt-auto grid grid-cols-3 gap-3"><div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-4 text-center"><Users className="mx-auto mb-2 h-6 w-6 text-blue-500" /><div className="text-2xl font-bold text-slate-800">4</div><div className="text-xs font-semibold uppercase tracking-wider text-slate-500">vai trò</div><div className="mt-1 text-[10px] text-slate-400">Quản lý, Lễ tân,<br />PT, Hội viên</div></div><div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-4 text-center"><Activity className="mx-auto mb-2 h-6 w-6 text-emerald-500" /><div className="text-2xl font-bold text-slate-800">8</div><div className="text-xs font-semibold uppercase tracking-wider text-slate-500">luồng NV</div><div className="mt-1 text-[10px] text-slate-400">Bao phủ toàn<br />bộ quy trình</div></div><div className="rounded-2xl border border-purple-100 bg-purple-50/50 p-4 text-center"><BarChart3 className="mx-auto mb-2 h-6 w-6 text-purple-500" /><div className="text-2xl font-bold text-slate-800">10+</div><div className="text-xs font-semibold uppercase tracking-wider text-slate-500">tình huống</div><div className="mt-1 text-[10px] text-slate-400">Tình huống & rule<br />minh họa chi tiết</div></div></div></div>

              <div className="relative flex h-full flex-col overflow-hidden rounded-[2rem] border border-slate-100 bg-white shadow-xl shadow-black/5 lg:col-span-5"><div className="absolute right-0 top-0 p-8 opacity-5"><MessageSquare className="h-32 w-32" /></div><div className="bg-[#0f172a] p-7 text-white"><div className="mb-1 text-xl font-bold">Đăng ký tư vấn / Enquiry</div><p className="text-sm text-slate-300">Chúng tôi sẽ liên hệ sớm nhất có thể.</p></div><div className="relative z-10 flex flex-1 flex-col bg-white p-7"><form className="flex-1 space-y-4"><div><label className="mb-1.5 block text-sm font-semibold text-slate-700">Họ tên <span className="text-rose-500">*</span></label><div className="relative"><div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5"><User className="h-4 w-4 text-slate-400" /></div><input type="text" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 pl-10 text-sm font-medium text-slate-800 transition-all placeholder:font-normal focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20" placeholder="Nhập họ tên của bạn" /></div></div><div className="grid grid-cols-2 gap-4"><div><label className="mb-1.5 block text-sm font-semibold text-slate-700">Số điện thoại <span className="text-rose-500">*</span></label><div className="relative"><div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5"><Phone className="h-4 w-4 text-slate-400" /></div><input type="tel" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 pl-10 text-sm font-medium text-slate-800 transition-all placeholder:font-normal focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20" placeholder="Ví dụ: 0912..." /></div></div><div><label className="mb-1.5 block text-sm font-semibold text-slate-700">Email</label><div className="relative"><div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5"><Mail className="h-4 w-4 text-slate-400" /></div><input type="email" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 pl-10 text-sm font-medium text-slate-800 transition-all placeholder:font-normal focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20" placeholder="name@example.com" /></div></div></div><div className="grid grid-cols-2 gap-4"><select className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-700 transition-all focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"><option>Chọn nguồn biết đến</option><option>Facebook</option><option>Tiktok</option><option>Bạn bè giới thiệu</option></select><select className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-700 transition-all focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"><option>Chọn mục tiêu</option><option>Tìm hệ thống quản lý</option><option>Tư vấn nghiệp vụ</option><option>Khác</option></select></div><textarea rows={2} className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-800 transition-all placeholder:font-normal focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20" placeholder="Nhập nội dung bạn quan tâm..."></textarea></form><button type="button" className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 px-4 py-3.5 font-bold text-white shadow-lg shadow-indigo-500/25 transition-all hover:from-indigo-600 hover:to-purple-700"><Send className="h-4 w-4" />Gửi yêu cầu tư vấn</button></div></div>

              <div className="flex h-full flex-col rounded-[2rem] border border-slate-100 bg-white p-8 shadow-sm lg:col-span-3"><div className="mb-1 text-lg font-bold text-slate-800">Kiểm tra check-in QR</div><p className="mb-6 text-sm text-slate-500">6 quy tắc validation trong hệ thống</p><div className="flex-1 space-y-5">{qrRules.map((rule, idx) => <div key={rule.title} className="flex items-start gap-4"><div className="shrink-0 rounded-lg border border-slate-100 bg-slate-50 p-2">{rule.icon}</div><div><div className={`mb-0.5 text-sm font-bold ${idx === 0 ? 'text-emerald-600' : idx === 1 ? 'text-amber-600' : idx === 2 ? 'text-blue-600' : idx === 3 ? 'text-rose-600' : idx === 4 ? 'text-purple-600' : 'text-slate-600'}`}>{rule.title}</div><div className="text-xs text-slate-500">{rule.desc}</div></div></div>)}</div></div>
            </section>
          </main>
        </div>
      </div>
      <footer className="bg-[#0b132b] py-6 text-center text-sm text-slate-400"><p>&copy; 2026 FitCore Gym Management System. All rights reserved.</p></footer>
    </div>
  );
}
