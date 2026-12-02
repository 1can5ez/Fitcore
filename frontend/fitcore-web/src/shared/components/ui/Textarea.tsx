import type { ReactNode, TextareaHTMLAttributes } from 'react';

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  icon?: ReactNode;
};

export function Textarea({ label, icon, className = '', ...props }: TextareaProps) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-bold text-slate-700">{label}</span>
      <span className="relative block">
        {icon ? <span className="pointer-events-none absolute left-0 top-3 pl-3.5">{icon}</span> : null}
        <textarea
          className={`w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-all placeholder:font-normal placeholder:text-slate-400 focus:border-[#5252D4] focus:outline-none focus:ring-2 focus:ring-[#5252D4]/20 ${icon ? 'pl-11' : ''} ${className}`}
          {...props}
        />
      </span>
    </label>
  );
}
