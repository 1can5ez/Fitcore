import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

type SectionCardProps = {
  title: string;
  icon?: ReactNode;
  actionLabel?: string;
  children: ReactNode;
  className?: string;
  rightSlot?: ReactNode;
};

export function SectionCard({ title, icon, actionLabel = 'Xem tất cả', children, className = '', rightSlot }: SectionCardProps) {
  return (
    <section className={`rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm ${className}`}>
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-black tracking-tight text-slate-900">
          {icon ? <span className="text-slate-500">{icon}</span> : null}
          {title}
        </h2>
        {rightSlot ?? (actionLabel ? (
          <button className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 transition-colors hover:text-blue-700">
            {actionLabel}
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        ) : null)}
      </div>
      {children}
    </section>
  );
}
