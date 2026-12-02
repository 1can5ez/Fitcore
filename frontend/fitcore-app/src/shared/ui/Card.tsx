import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

export function Card({ children, className, ...props }: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div className={cn('bg-white rounded-2xl border border-slate-200 shadow-sm', className)} {...props}>
      {children}
    </div>
  );
}
