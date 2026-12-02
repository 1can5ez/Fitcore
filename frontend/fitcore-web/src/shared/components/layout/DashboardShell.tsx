import type { ReactNode } from 'react';

type DashboardShellProps = {
  topNav?: ReactNode;
  children: ReactNode;
  className?: string;
  mainClassName?: string;
};

export function DashboardShell({
  topNav,
  children,
  className = 'min-h-screen bg-[#f0f4f8] font-sans text-slate-800 pb-12',
  mainClassName = 'mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 space-y-6',
}: DashboardShellProps) {
  return (
    <div className={className}>
      {topNav}
      <main className={mainClassName}>{children}</main>
    </div>
  );
}
