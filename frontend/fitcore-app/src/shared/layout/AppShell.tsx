import type { ReactNode } from 'react';
export function AppShell({ nav, children }: { nav: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50">
      {nav}
      <main className="mx-auto max-w-[1400px] px-4 py-6 lg:px-8">{children}</main>
    </div>
  );
}
