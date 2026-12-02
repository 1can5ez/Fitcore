import { Calendar, QrCode, TrendingUp, User } from 'lucide-react';
import { LoginForm } from '../../components/auth/LoginForm';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { Badge } from '../../components/ui/Badge';

export function MemberLoginPage() {
  return (
    <AuthLayout
      imageUrl="https://images.unsplash.com/photo-1517836357463-d25dfeac3438?q=80&w=1470&auto=format&fit=crop"
      imageTitle="Cổng hội viên FitCore"
      imageDescription="Xem gói tập, quyền lợi còn lại, lịch tập, QR check-in và tiến trình cá nhân trong một nơi duy nhất."
      accentClassName="bg-blue-500"
    >
      <LoginForm
        audience="member"
        title="Đăng nhập hội viên"
        description="Dành cho hội viên theo dõi gói tập, lịch tập, QR check-in và tiến trình cá nhân."
        submitLabel="Đăng nhập hội viên"
        icon={<User className="h-5 w-5 text-[#5252D4]" />}
        helpText="Quên mật khẩu? Liên hệ lễ tân để được hỗ trợ."
        scopeText="Cổng này chỉ dành cho tài khoản hội viên."
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge className="bg-[#f0f4ff] text-[#5252D4]"><QrCode className="h-4 w-4" /> QR Check-in</Badge>
          <Badge className="bg-purple-50 text-purple-700"><Calendar className="h-4 w-4" /> Lịch tập</Badge>
          <Badge className="bg-emerald-50 text-emerald-700"><TrendingUp className="h-4 w-4" /> Tiến trình cá nhân</Badge>
        </div>
      </LoginForm>
    </AuthLayout>
  );
}
