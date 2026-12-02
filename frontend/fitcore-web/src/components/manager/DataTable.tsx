import type { ReactNode } from 'react';

type DataTableProps = {
  headers: string[];
  children: ReactNode;
  tableClassName?: string;
};

export function DataTable({ headers, children, tableClassName = 'min-w-[720px]' }: DataTableProps) {
  return (
    <div className="max-w-full overflow-x-auto rounded-2xl border border-slate-200">
      <table className={`w-full border-collapse text-left text-sm ${tableClassName}`}>
        <thead className="bg-slate-50 text-xs font-extrabold uppercase tracking-wide text-slate-500">
          <tr>
            {headers.map((header) => (
              <th key={header} className="px-4 py-3">{header}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white text-slate-700">{children}</tbody>
      </table>
    </div>
  );
}
