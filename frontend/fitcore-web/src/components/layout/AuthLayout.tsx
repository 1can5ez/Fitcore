import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Home } from 'lucide-react';
import { ROUTES } from '../../constants/routes';

type AuthLayoutProps = {
  children: ReactNode;
  imageUrl: string;
  imageTitle: string;
  imageDescription: string;
  accentClassName?: string;
  imagePosition?: 'left' | 'right';
};

export function AuthLayout({
  children,
  imageUrl,
  imageTitle,
  imageDescription,
  accentClassName = 'bg-indigo-500',
  imagePosition = 'left',
}: AuthLayoutProps) {
  const imagePanel = (
    <div className="relative hidden flex-1 overflow-hidden lg:block">
      <img src={imageUrl} alt={imageTitle} className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0b132b] via-[#0b132b]/50 to-transparent" />
      <div className="absolute inset-0 flex flex-col justify-end p-8">
        <div className={`mb-3 h-8 w-1.5 rounded-full ${accentClassName}`} />
        <h3 className="mb-3 text-3xl font-bold tracking-tight text-white">{imageTitle}</h3>
        <p className="max-w-md text-lg font-light leading-relaxed text-white/80">{imageDescription}</p>
      </div>
    </div>
  );

  const formPanel = (
    <div className="relative flex flex-1 flex-col justify-center p-5 lg:p-6">
      <Link
        to={ROUTES.HOME}
        className="absolute right-4 top-4 z-[60] flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 hover:text-indigo-600"
      >
        <Home className="h-4 w-4" />
        Trang chủ
      </Link>
      {children}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#eef2f6] p-4 sm:p-6 lg:p-8">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1100px] items-center justify-center">
        <div className="relative flex h-full max-h-[760px] w-full overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-2xl shadow-slate-300/40">
          {imagePosition === 'left' ? imagePanel : formPanel}
          {imagePosition === 'left' ? formPanel : imagePanel}
        </div>
      </div>
    </div>
  );
}
