import { Search } from 'lucide-react';
import { useDebounce } from '@/shared/hooks/useDebounce';
import { useEffect, useState } from 'react';
export function SearchBar({ placeholder = 'Tìm kiếm...', onSearch }: { placeholder?: string; onSearch(q: string): void }) {
  const [v, setV] = useState('');
  const debounced = useDebounce(v, 350);
  useEffect(() => onSearch(debounced), [debounced, onSearch]);
  return (
    <div className="relative flex items-center">
      <Search className="absolute left-3 h-4 w-4 text-slate-400" />
      <input value={v} onChange={e => setV(e.target.value)} placeholder={placeholder}
        className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20" />
    </div>
  );
}
