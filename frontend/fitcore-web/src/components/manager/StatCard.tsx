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
    <article className={`relative overflow-hidden rounded-2xl bg-gradient-to-br p-5 text-white shadow-xl ${toneClasses[tone]}`}>
      <div className="absolute right-0 top-0 h-24 w-24 -translate-y-8 translate-x-8 rounded-full bg-white/15" />
      <div className="relative z-10 flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-white/90">{label}</p>
          <p className="mt-4 text-2xl font-black tracking-tight lg:text-3xl">{value}</p>
          <p className="mt-3 text-xs font-semibold text-white/85">{helper}</p>
        </div>
        <div className="rounded-2xl bg-white/18 p-3 backdrop-blur-sm">
          <Icon className="h-6 w-6" />
        </div>
      </div>
    </article>
  );
}
