import { Card } from '../ui';

type DetailItem = { label: string; value: string };

export function EntityDetailPanel({ title, details }: { title: string; details: DetailItem[] }) {
  return (
    <Card className="p-5">
      <h3 className="text-base font-bold text-slate-900">{title}</h3>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        {details.map((d) => (
          <div key={d.label} className="rounded-xl bg-slate-50 p-3">
            <dt className="text-xs font-semibold uppercase text-slate-500">{d.label}</dt>
            <dd className="mt-1 text-sm font-bold text-slate-800">{d.value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
