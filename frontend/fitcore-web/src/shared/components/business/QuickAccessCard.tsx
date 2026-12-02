import { ChevronRight, type LucideIcon } from 'lucide-react';

type QuickAccessCardProps = {
  title: string;
  description: string;
  icon: LucideIcon;
  tone: 'blue' | 'sky' | 'purple' | 'indigo' | 'amber' | 'orange' | 'green' | 'violet' | 'teal';
};

const toneClasses: Record<QuickAccessCardProps['tone'], string> = {
  blue: 'from-blue-50 to-white text-blue-600 ring-blue-100',
  sky: 'from-sky-50 to-white text-sky-600 ring-sky-100',
  purple: 'from-purple-50 to-white text-purple-600 ring-purple-100',
  indigo: 'from-indigo-50 to-white text-indigo-600 ring-indigo-100',
  amber: 'from-amber-50 to-white text-amber-600 ring-amber-100',
  orange: 'from-orange-50 to-white text-orange-600 ring-orange-100',
  green: 'from-emerald-50 to-white text-emerald-600 ring-emerald-100',
  violet: 'from-violet-50 to-white text-violet-600 ring-violet-100',
  teal: 'from-teal-50 to-white text-teal-600 ring-teal-100',
};

export function QuickAccessCard({ title, description, icon: Icon, tone }: QuickAccessCardProps) {
  return (
    <button className="group flex min-h-[96px] items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg">
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ring-1 ${toneClasses[tone]}`}>
        <Icon className="h-6 w-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-extrabold text-slate-900">{title}</span>
        <span className="mt-1 block text-xs leading-relaxed text-slate-500">{description}</span>
      </span>
      <ChevronRight className="h-4 w-4 text-slate-300 transition-colors group-hover:text-blue-500" />
    </button>
  );
}
