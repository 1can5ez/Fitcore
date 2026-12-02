import { Badge } from '@/shared/ui';
import { statusLabel } from '@/shared/lib/labels';
export function StatusPill({ status }: { status: string }) {
  const s = statusLabel[status] ?? { label: status, color: 'bg-slate-100 text-slate-700' };
  return <Badge className={s.color}>{s.label}</Badge>;
}
