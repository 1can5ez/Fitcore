import type { HTMLAttributes, ReactNode, TableHTMLAttributes } from 'react';

export function TableContainer({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`w-full overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-sm ${className}`} {...props} />;
}

export function Table({ className = '', ...props }: TableHTMLAttributes<HTMLTableElement>) {
  return <table className={`w-full min-w-[640px] border-collapse text-left text-sm ${className}`} {...props} />;
}

export function TableHead({ className = '', ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={`bg-slate-50 text-slate-600 ${className}`} {...props} />;
}

export function TableBody({ className = '', ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={`divide-y divide-slate-100 ${className}`} {...props} />;
}

export function TableRow({ className = '', ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={`hover:bg-slate-50/80 ${className}`} {...props} />;
}

export function TableHeader({ className = '', ...props }: HTMLAttributes<HTMLTableCellElement>) {
  return <th className={`px-4 py-3 text-xs font-bold uppercase tracking-wide ${className}`} {...props} />;
}

export function TableCell({ className = '', children, ...props }: HTMLAttributes<HTMLTableCellElement> & { children: ReactNode }) {
  return <td className={`px-4 py-3 text-sm text-slate-700 ${className}`} {...props}>{children}</td>;
}
