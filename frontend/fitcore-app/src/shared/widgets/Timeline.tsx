type Event = { id: string; time: string; text: string; color?: string };
export function Timeline({ events }: { events: Event[] }) {
  return (
    <div className="flex flex-col gap-3">
      {events.map(e => (
        <div key={e.id} className="flex gap-3 items-start">
          <div className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${e.color ?? 'bg-indigo-500'}`} />
          <div className="flex-1 min-w-0">
            <p className="text-sm text-slate-800">{e.text}</p>
            <p className="text-xs text-slate-400 mt-0.5">{e.time}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
