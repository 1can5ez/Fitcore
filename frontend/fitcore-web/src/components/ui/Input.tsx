import type { InputHTMLAttributes, ReactNode } from 'react';

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  icon?: ReactNode;
  rightIcon?: ReactNode;
};

export function Input({ label, icon, rightIcon, className = '', ...props }: InputProps) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-bold text-slate-700">{label}</span>
      <span className="relative block">
        {icon ? <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">{icon}</span> : null}
        <input
          className={`w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-all placeholder:font-normal placeholder:text-slate-400 focus:border-[#5252D4] focus:outline-none focus:ring-2 focus:ring-[#5252D4]/20 ${icon ? 'pl-11' : ''} ${rightIcon ? 'pr-11' : ''} ${className}`}
          {...props}
        />
        {rightIcon ? <span className="absolute inset-y-0 right-0 flex items-center pr-3.5">{rightIcon}</span> : null}
      </span>
    </label>
  );
}
