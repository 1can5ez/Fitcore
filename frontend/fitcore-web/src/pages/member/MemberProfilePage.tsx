import { useEffect, useState } from 'react';
import { KeyRound, Save, ShieldCheck, UserRound, ArrowLeft, Edit, Eye, EyeOff, Lock, CheckCircle2 } from 'lucide-react';
import { memberPortalApi, type MemberProfile, type MemberProfilePayload } from '../../api/adapters/memberPortalApi';
import { MemberTopNav } from '../../components/member/MemberTopNav';
import { authService } from '../../services/authService';
import { Alert, EmptyState } from '../../shared/components/business';
import { DashboardShell } from '../../shared/components/layout';
import { Input, Select, Textarea } from '../../shared/components/ui';

const formatDate = (value?: string | null) => {
  if (!value) return '--';
  const date = new Date(value);
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const calculateAge = (birthday?: string | null) => {
  if (!birthday) return '--';
  const birthDate = new Date(birthday);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
};

const emptyProfileForm: MemberProfilePayload = {
  fullName: '', phone: '', email: '', gender: '', birthday: '',
  address: '', trainingGoal: '', healthNote: '', emergencyContactName: '', emergencyContactPhone: '',
};

type ViewMode = 'view' | 'edit' | 'password';

export function MemberProfilePage() {
  const user = authService.getCurrentUser()!;
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [form, setForm] = useState<MemberProfilePayload>(emptyProfileForm);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  
  const [viewMode, setViewMode] = useState<ViewMode>('view');
  const [message, setMessage] = useState<{ tone: 'success' | 'error' | 'info'; text: string } | null>(null);

  const load = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const res = await memberPortalApi.profile();
      setProfile(res.profile);
      setForm({
        fullName: res.profile.fullName || '', phone: res.profile.phone || '', email: res.profile.email || '',
        gender: res.profile.gender || '', birthday: res.profile.birthday || '', address: res.profile.address || '',
        trainingGoal: res.profile.trainingGoal || '', healthNote: res.profile.healthNote || '',
        emergencyContactName: res.profile.emergencyContactName || '', emergencyContactPhone: res.profile.emergencyContactPhone || '',
      });
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : 'Không tải được hồ sơ hội viên.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const setValue = (key: keyof MemberProfilePayload, value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  const saveProfile = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await memberPortalApi.updateProfile(form);
      setProfile(res.profile);
      setMessage({ tone: 'success', text: 'Đã lưu hồ sơ cá nhân.' });
      setViewMode('view');
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : 'Không thể lưu hồ sơ.' });
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async () => {
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setMessage({ tone: 'error', text: 'Mật khẩu xác nhận không khớp.' });
      return;
    }
    setChangingPassword(true);
    setMessage(null);
    try {
      const res = await memberPortalApi.changePassword(passwordForm);
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setMessage({ tone: 'success', text: res.detail });
      setViewMode('view');
    } catch (err) {
      setMessage({ tone: 'error', text: err instanceof Error ? err.message : 'Không thể đổi mật khẩu.' });
    } finally {
      setChangingPassword(false);
    }
  };

  const maskPhone = (phone?: string) => {
    if (!phone || phone.length < 4) return phone || '--';
    return phone.slice(0, 4) + '******';
  };

  return (
    <DashboardShell topNav={<MemberTopNav active="profile" user={user} />}>
      <div className="mx-auto max-w-[1200px] pt-4 pb-12">
        {message && <div className="mb-4"><Alert variant={message.tone} title={message.tone === 'success' ? 'Thành công' : message.tone === 'error' ? 'Lỗi' : 'Thông tin'}>{message.text}</Alert></div>}
        {loading && <Alert title="Đang tải hồ sơ">Hệ thống đang lấy dữ liệu tài khoản của bạn.</Alert>}
        
        {!loading && !profile && (
          <EmptyState title="Chưa có hồ sơ" description="Tài khoản của bạn chưa liên kết với hồ sơ hội viên trong hệ thống." />
        )}

        {!loading && profile && viewMode !== 'password' && (
          <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm md:p-8">
            <div className="mb-8 flex flex-col items-start justify-between gap-4 border-b border-slate-100 pb-6 md:flex-row md:items-center">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white">
                  <UserRound className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="text-2xl font-black text-slate-900">Hồ sơ của tôi</h1>
                  <p className="text-sm text-slate-500">Xem và quản lý thông tin cá nhân của bạn.</p>
                </div>
              </div>
              <div className="flex w-full gap-3 md:w-auto">
                {viewMode === 'view' ? (
                  <>
                    <button onClick={() => setViewMode('edit')} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2 text-sm font-bold text-white transition hover:bg-slate-800 md:flex-none">
                      <Edit className="h-4 w-4" /> Chỉnh sửa
                    </button>
                    <button onClick={() => setViewMode('password')} className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50 md:flex-none">
                      <KeyRound className="h-4 w-4" /> Đổi mật khẩu
                    </button>
                  </>
                ) : (
                  <>
                    <button onClick={() => setViewMode('view')} className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50 md:flex-none">
                      <ArrowLeft className="h-4 w-4" /> Quay lại
                    </button>
                    <button onClick={saveProfile} disabled={saving} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-sm font-bold text-white transition hover:bg-blue-700 disabled:opacity-70 md:flex-none">
                      <Save className="h-4 w-4" /> {saving ? 'Đang lưu...' : 'Lưu hồ sơ'}
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
              {/* Left Column: Quick Info */}
              <div className="rounded-2xl border border-slate-100 bg-slate-50/50 p-6">
                <div className="flex flex-col items-center gap-3 border-b border-slate-200/60 pb-5 md:flex-row md:items-start">
                  <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-2xl bg-slate-200 text-2xl font-black text-slate-500">
                    <UserRound className="h-8 w-8 text-slate-400" />
                  </div>
                  <div className="text-center md:text-left">
                    <h2 className="text-base font-black text-slate-900">{profile.fullName}</h2>
                    <p className="mt-0.5 flex items-center justify-center gap-1 text-sm font-bold text-slate-500 md:justify-start">
                      <UserRound className="h-3 w-3" /> {profile.memberCode}
                    </p>
                  </div>
                </div>

                <div className="mt-5 space-y-4">
                  <p className="flex items-center gap-2 text-xs font-bold text-slate-400">
                    <ShieldCheck className="h-4 w-4" /> Thông tin nhanh
                  </p>
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold text-slate-500">Điện thoại</span>
                    <span className="font-bold text-slate-900">{maskPhone(profile.phone)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold text-slate-500">Tuổi</span>
                    <span className="font-bold text-slate-900">{calculateAge(profile.birthday)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold text-slate-500">Giới tính</span>
                    <span className="font-bold text-slate-900">{profile.genderLabel || '--'}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold text-slate-500">Ngày tham gia</span>
                    <span className="font-bold text-slate-900">{formatDate(profile.createdAt)}</span>
                  </div>
                </div>
                
                <div className="mt-6 flex items-start gap-2 rounded-xl bg-slate-100 p-3 text-[11px] font-medium text-slate-600">
                  <ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-slate-500" />
                  Giữ hồ sơ được cập nhật để quá trình tập luyện suôn sẻ.
                </div>
              </div>

              {/* Right Column: Profile Details */}
              <div className="rounded-2xl border border-slate-100 bg-white shadow-sm overflow-hidden">
                <div className="flex items-center gap-2 border-b border-slate-100 bg-[#1e2336] px-6 py-4 text-white">
                  <UserRound className="h-5 w-5" />
                  <h3 className="font-bold text-sm">Chi tiết hồ sơ</h3>
                </div>
                
                <div className="p-6">
                  {viewMode === 'view' ? (
                    <div className="space-y-3">
                      {[
                        { label: 'Họ và tên', value: profile.fullName },
                        { label: 'Mã hội viên', value: profile.memberCode },
                        { label: 'Điện thoại', value: maskPhone(profile.phone) },
                        { label: 'Email', value: profile.email || '--' },
                        { label: 'Tuổi', value: calculateAge(profile.birthday).toString() },
                        { label: 'Giới tính', value: profile.genderLabel || '--' },
                        { label: 'Địa chỉ', value: profile.address || '--' },
                        { label: 'Ngày tham gia', value: formatDate(profile.createdAt) },
                        { label: 'Mục tiêu tập luyện', value: profile.trainingGoal || '--' },
                        { label: 'Liên hệ khẩn cấp', value: profile.emergencyContactName ? `${profile.emergencyContactName} - ${maskPhone(profile.emergencyContactPhone)}` : '--' },
                      ].map((item, idx) => (
                        <div key={idx} className="grid grid-cols-1 gap-1 border-b border-slate-50 pb-2 sm:grid-cols-[180px_1fr] sm:gap-4">
                          <span className="text-sm font-bold text-slate-900">{item.label}</span>
                          <span className="text-sm text-slate-600">{item.value}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                      <Input label="Họ tên" value={form.fullName || ''} onChange={(e) => setValue('fullName', e.target.value)} />
                      <Input label="Số điện thoại" value={form.phone || ''} onChange={(e) => setValue('phone', e.target.value)} />
                      <Input label="Email" type="email" value={form.email || ''} onChange={(e) => setValue('email', e.target.value)} />
                      <Select label="Giới tính" value={form.gender || ''} onChange={(e) => setValue('gender', e.target.value)}>
                        <option value="">Chưa cập nhật</option>
                        <option value="MALE">Nam</option>
                        <option value="FEMALE">Nữ</option>
                        <option value="OTHER">Khác</option>
                      </Select>
                      <Input label="Ngày sinh" type="date" value={form.birthday || ''} onChange={(e) => setValue('birthday', e.target.value)} />
                      <Input label="Địa chỉ" value={form.address || ''} onChange={(e) => setValue('address', e.target.value)} />
                      <div className="md:col-span-2">
                        <Textarea label="Mục tiêu tập luyện" rows={2} value={form.trainingGoal || ''} onChange={(e) => setValue('trainingGoal', e.target.value)} />
                      </div>
                      <Input label="Người liên hệ khẩn cấp" value={form.emergencyContactName || ''} onChange={(e) => setValue('emergencyContactName', e.target.value)} />
                      <Input label="SĐT khẩn cấp" value={form.emergencyContactPhone || ''} onChange={(e) => setValue('emergencyContactPhone', e.target.value)} />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Password Change Mode */}
        {!loading && profile && viewMode === 'password' && (
          <div className="mx-auto max-w-4xl rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm md:p-8">
            <div className="mb-6 flex items-center gap-3 border-b border-slate-100 pb-6">
              <button onClick={() => setViewMode('view')} className="rounded-full bg-slate-100 p-2 text-slate-600 transition hover:bg-slate-200">
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div>
                <h1 className="flex items-center gap-2 text-2xl font-black text-slate-900">
                  <KeyRound className="h-6 w-6 text-slate-900" /> Đổi mật khẩu
                </h1>
                <p className="text-sm text-slate-500">Cập nhật mật khẩu để bảo vệ tài khoản của bạn.</p>
              </div>
            </div>

            <div className="space-y-6 rounded-2xl p-2 md:max-w-xl md:p-6">
              <div>
                <p className="mb-2 text-sm font-bold text-slate-900">Mật khẩu hiện tại</p>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400"><Lock className="h-4 w-4" /></div>
                  <input
                    type={showCurrentPassword ? 'text' : 'password'}
                    placeholder="Nhập mật khẩu hiện tại"
                    value={passwordForm.currentPassword}
                    onChange={(e) => setPasswordForm(p => ({ ...p, currentPassword: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-10 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <button type="button" onClick={() => setShowCurrentPassword(!showCurrentPassword)} className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600">
                    {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <p className="mb-2 text-sm font-bold text-slate-900">Mật khẩu mới</p>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400"><ShieldCheck className="h-4 w-4" /></div>
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    placeholder="Nhập mật khẩu mới"
                    value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm(p => ({ ...p, newPassword: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-10 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <button type="button" onClick={() => setShowNewPassword(!showNewPassword)} className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600">
                    {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="mt-1 text-xs text-slate-500">Nên sử dụng ít nhất 8 ký tự.</p>
              </div>

              <div>
                <p className="mb-2 text-sm font-bold text-slate-900">Nhập lại mật khẩu mới</p>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400"><CheckCircle2 className="h-4 w-4" /></div>
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="Nhập lại mật khẩu mới"
                    value={passwordForm.confirmPassword}
                    onChange={(e) => setPasswordForm(p => ({ ...p, confirmPassword: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-10 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600">
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <button
                  onClick={changePassword}
                  disabled={changingPassword || !passwordForm.currentPassword || !passwordForm.newPassword}
                  className="flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
                >
                  <Lock className="h-4 w-4" /> {changingPassword ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
                </button>
                <p className="mt-3 flex items-center gap-1 text-xs text-slate-500">
                  <ShieldCheck className="h-3 w-3" /> Sau khi cập nhật, hãy dùng mật khẩu mới cho lần đăng nhập sau.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
