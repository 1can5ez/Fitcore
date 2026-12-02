import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

type SectionCardProps = {
  title: string;
  icon?: ReactNode;
  actionLabel?: string;
  children: ReactNode;
  className?: string;
};

export function SectionCard({ title, icon, actionLabel = 'Xem tất cả', children, className = '' }: SectionCardProps) {
  return (
    <section className={`rounded-[1.5rem] border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/60 ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
          {icon ? <span className="text-slate-500">{icon}</span> : null}
          {title}
        </h2>
        {actionLabel ? (
          <button className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 transition-colors hover:text-blue-700">
            {actionLabel}
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>
      {children}
    </section>
  );
}
