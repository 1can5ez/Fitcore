import { useState } from 'react';
import { HelpCircle } from 'lucide-react';
export function HelpHint({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-block">
      <button onClick={() => setOpen(v => !v)} className="text-slate-400 hover:text-slate-600 transition-colors">
        <HelpCircle className="h-4 w-4" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute z-20 left-6 top-0 w-56 rounded-xl bg-slate-900 p-3 text-xs text-white shadow-xl">
            {text}
          </div>
        </>
      )}
    </span>
  );
}
