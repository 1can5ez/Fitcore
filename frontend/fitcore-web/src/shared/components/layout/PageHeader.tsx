import type { ReactNode } from 'react';

type PageHeaderProps = {
  title: string;
  description?: string;
  icon?: ReactNode;
  actions?: ReactNode;
  variant?: 'clean' | 'gradient';
};

export function PageHeader({ title, description, icon, actions, variant = 'clean' }: PageHeaderProps) {
  if (variant === 'gradient') {
    return (
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 p-8 text-white shadow-lg mb-6">
        <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-20 left-20 h-64 w-64 rounded-full bg-black/10 blur-3xl" />
        
        <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 flex-1 flex-col justify-center">
            <div className="mb-2 flex items-center gap-2 opacity-90">
               {icon ? <span className="h-6 w-6">{icon}</span> : null}
               <span className="text-xs font-bold tracking-widest uppercase">FitCore System</span>
            </div>
            <h1 className="text-3xl font-black tracking-tight text-white">{title}</h1>
            {description ? <p className="mt-2 text-sm font-medium text-white/80 max-w-2xl">{description}</p> : null}
          </div>
          {actions ? (
            <div className="flex shrink-0 items-center gap-3">
               {actions}
            </div>
          ) : null}
        </div>
      </section>
    );
  }

  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        {icon && (
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-sm text-slate-800 [&>svg]:!h-7 [&>svg]:!w-7">
            {icon}
          </div>
        )}
        <div>
          <h1 className="text-3xl font-black text-slate-950">{title}</h1>
          {description && (
            <p className="mt-1 text-sm font-medium text-slate-500 max-w-2xl">{description}</p>
          )}
        </div>
      </div>
      
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          {actions}
        </div>
      )}
    </header>
  );
}
