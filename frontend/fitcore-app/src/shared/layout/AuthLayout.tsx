import type { ReactNode } from 'react';
import { Dumbbell } from 'lucide-react';
export function AuthLayout({ children, heroTitle, heroDesc }: { children: ReactNode; heroTitle: string; heroDesc: string }) {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-3xl rounded-3xl overflow-hidden shadow-2xl flex bg-white">
        <div className="hidden md:flex md:w-1/2 bg-gradient-to-br from-slate-900 via-indigo-900 to-slate-800 p-10 flex-col justify-end text-white">
          <Dumbbell className="h-10 w-10 text-cyan-400 mb-6" />
          <h2 className="text-2xl font-black mb-3">{heroTitle}</h2>
          <p className="text-sm text-white/70 leading-relaxed">{heroDesc}</p>
        </div>
        <div className="flex-1 p-8 flex flex-col justify-center">{children}</div>
      </div>
    </div>
  );
}
