import { useState, type ReactNode } from 'react';
export type Tab = { key: string; label: string; content: ReactNode };
export function Tabs({ tabs, defaultKey }: { tabs: Tab[]; defaultKey?: string }) {
  const [active, setActive] = useState(defaultKey ?? tabs[0]?.key);
  const current = tabs.find(t => t.key === active);
  return (
    <div>
      <div className="flex gap-1 border-b border-slate-200 mb-4">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setActive(t.key)}
            className={`px-4 py-2 text-sm font-semibold transition-all border-b-2 -mb-px ${active === t.key ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
            {t.label}
          </button>
        ))}
      </div>
      {current?.content}
    </div>
  );
}
