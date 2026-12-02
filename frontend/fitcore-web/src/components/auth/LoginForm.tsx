import { useState, type FormEvent, type ReactNode } from 'react';
import { Eye, EyeOff, HelpCircle, Info, LogIn, Mail, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { authService } from '../../services/authService';
import type { LoginAudience } from '../../types/auth';
import { getHomeRouteForRole } from '../../utils/roleUtils';

type LoginFormProps = {
  audience: LoginAudience;
  title: string;
  description: string;
  submitLabel: string;
  icon: ReactNode;
  helpText: string;
  scopeText: string;
  children?: ReactNode;
};

export function LoginForm({ audience, title, description, submitLabel, icon, helpText, scopeText, children }: LoginFormProps) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);

    const result = await authService.login(identifier, password, audience);
    if (result.ok === false) {
      setError(result.message);
      setIsSubmitting(false);
      return;
    }

    navigate(getHomeRouteForRole(result.user.role), { replace: true });
    setIsSubmitting(false);
  };

  return (
    <>
      <div className="mb-4">
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-indigo-100 bg-indigo-50">{icon}</div>
        <h2 className="mb-1.5 text-2xl font-bold text-slate-800">{title}</h2>
        <p className="max-w-sm text-sm font-medium leading-relaxed text-slate-500">{description}</p>
      </div>

      <form className="space-y-3.5" onSubmit={handleSubmit}>
        <Input
          label="Email / Tên đăng nhập"
          type="text"
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
          placeholder="Nhập email hoặc tên đăng nhập"
          autoComplete="username"
          required
          icon={<Mail className="h-5 w-5 text-slate-400" />}
        />

        <Input
          label="Mật khẩu"
          type={showPassword ? 'text' : 'password'}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Nhập mật khẩu"
          autoComplete="current-password"
          required
          icon={<ShieldCheck className="h-5 w-5 text-slate-400" />}
          rightIcon={
            <button type="button" onClick={() => setShowPassword((current) => !current)} className="text-slate-400 hover:text-slate-600 focus:outline-none">
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          }
        />

        {error ? <p className="rounded-xl bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-600">{error}</p> : null}

        <Button type="submit" className="mt-4 w-full" disabled={isSubmitting}>
          <LogIn className="h-5 w-5" />
          {isSubmitting ? 'Đang đăng nhập...' : submitLabel}
        </Button>
      </form>

      <div className="mt-4 space-y-2">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
          <HelpCircle className="h-4 w-4 text-slate-400" />
          {helpText}
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
          <Info className="h-4 w-4 text-slate-400" />
          {scopeText}
        </div>
      </div>

      <div className="my-4 border-t border-slate-200" />
      {children}
    </>
  );
}
