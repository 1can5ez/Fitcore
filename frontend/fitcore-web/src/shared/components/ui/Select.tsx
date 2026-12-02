import type { ReactNode, SelectHTMLAttributes } from 'react';

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  icon?: ReactNode;
};

export function Select({ label, icon, className = '', children, ...props }: SelectProps) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-bold text-slate-700">{label}</span>
      <span className="relative block">
        {icon ? <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">{icon}</span> : null}
        <select
          className={`w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-all focus:border-[#5252D4] focus:outline-none focus:ring-2 focus:ring-[#5252D4]/20 ${icon ? 'pl-11' : ''} ${className}`}
          {...props}
        >
          {children}
        </select>
      </span>
    </label>
  );
}
