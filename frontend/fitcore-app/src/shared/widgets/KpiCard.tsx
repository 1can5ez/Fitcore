import type { LucideIcon } from 'lucide-react';
import { cn } from '@/shared/lib/cn';

const tones: Record<string, string> = {
  blue:   'from-blue-500 to-sky-600 shadow-blue-500/20',
  green:  'from-emerald-500 to-green-600 shadow-emerald-500/20',
  red:    'from-rose-500 to-orange-500 shadow-rose-500/20',
  purple: 'from-violet-500 to-purple-600 shadow-violet-500/20',
  amber:  'from-amber-400 to-orange-500 shadow-amber-500/20',
  cyan:   'from-cyan-500 to-teal-500 shadow-cyan-500/20',
  pink:   'from-pink-500 to-rose-400 shadow-pink-500/20',
};

export function KpiCard({ label, value, helper, icon: Icon, tone = 'blue' }: { label: string; value: string | number; helper?: string; icon: LucideIcon; tone?: string }) {
  return (
    <article className={cn('relative overflow-hidden rounded-2xl bg-gradient-to-br p-5 text-white shadow-xl', tones[tone] ?? tones.blue)}>
      <div className="absolute right-0 top-0 h-24 w-24 -translate-y-8 translate-x-8 rounded-full bg-white/15" />
      <div className="relative z-10 flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-white/90">{label}</p>
          <p className="mt-3 text-2xl font-black tracking-tight">{value}</p>
          {helper && <p className="mt-2 text-xs font-medium text-white/80">{helper}</p>}
        </div>
        <div className="rounded-xl bg-white/20 p-3">
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </article>
  );
}
