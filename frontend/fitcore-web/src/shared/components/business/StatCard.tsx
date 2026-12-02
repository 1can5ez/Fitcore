import type { LucideIcon } from 'lucide-react';

type StatCardProps = {
  key?: string;
  label: string;
  value: string;
  helper: string;
  icon: LucideIcon;
  tone: 'blue' | 'green' | 'red' | 'purple' | 'amber' | 'cyan';
};

const toneClasses: Record<StatCardProps['tone'], string> = {
  blue: 'from-blue-500 to-sky-600 shadow-blue-500/20',
  green: 'from-emerald-500 to-green-600 shadow-emerald-500/20',
  red: 'from-rose-500 to-orange-500 shadow-rose-500/20',
  purple: 'from-violet-500 to-purple-600 shadow-violet-500/20',
  amber: 'from-amber-400 to-orange-500 shadow-amber-500/20',
  cyan: 'from-cyan-500 to-teal-500 shadow-cyan-500/20',
};

export function StatCard({ label, value, helper, icon: Icon, tone }: StatCardProps) {
  return (
    <article className={`relative flex h-full min-h-[168px] overflow-hidden rounded-2xl bg-gradient-to-br p-5 text-white shadow-xl ${toneClasses[tone]}`}>
      <div className="absolute right-0 top-0 h-24 w-24 -translate-y-8 translate-x-8 rounded-full bg-white/15" />
      <div className="relative z-10 flex min-h-full w-full flex-col justify-between gap-4">
        <div className="flex items-start justify-between gap-4">
          <p className="min-h-[38px] max-w-[150px] text-sm font-bold leading-5 text-white/90">{label}</p>
          <div className="shrink-0 rounded-2xl bg-white/18 p-3 backdrop-blur-sm">
            <Icon className="h-6 w-6" />
          </div>
        </div>
        <div>
          <p className="break-words text-2xl font-black leading-tight tracking-tight lg:text-3xl">{value}</p>
          <p className="mt-3 line-clamp-2 min-h-[32px] text-xs font-semibold leading-4 text-white/85">{helper}</p>
        </div>
      </div>
    </article>
  );
}
