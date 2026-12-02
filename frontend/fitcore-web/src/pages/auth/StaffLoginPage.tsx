import { Crown, Dumbbell, Headset, Users } from 'lucide-react';
import { LoginForm } from '../../components/auth/LoginForm';
import { AuthLayout } from '../../components/layout/AuthLayout';
import { Badge } from '../../components/ui/Badge';

export function StaffLoginPage() {
  return (
    <AuthLayout
      imageUrl="https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=1470&auto=format&fit=crop"
      imageTitle="Không gian vận hành FitCore"
      imageDescription="Nhân sự quản lý hội viên, check-in, bán gói, lịch PT và đối soát ca trên cùng một hệ thống."
      accentClassName="bg-indigo-500"
      imagePosition="right"
    >
      <LoginForm
        audience="staff"
        title="Đăng nhập nhân sự"
        description="Dành cho Quản lý, Lễ tân và PT. Vai trò được xác định từ tài khoản hệ thống."
        submitLabel="Đăng nhập nhân sự"
        icon={<Users className="h-5 w-5 text-[#5252D4]" />}
        helpText="Quên mật khẩu? Liên hệ quản trị viên FitCore."
        scopeText="Cổng này chỉ dành cho tài khoản MANAGER, RECEPTIONIST hoặc PT."
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge className="border border-indigo-100 bg-indigo-50 text-indigo-700"><Crown className="h-4 w-4" /> Quản lý</Badge>
          <Badge className="border border-blue-100 bg-blue-50 text-blue-700"><Headset className="h-4 w-4" /> Lễ tân</Badge>
          <Badge className="border border-emerald-100 bg-emerald-50 text-emerald-700"><Dumbbell className="h-4 w-4" /> PT</Badge>
        </div>
      </LoginForm>
    </AuthLayout>
  );
}
