import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';

export function AdminSearch({ label, placeholder, value, onChange }: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <search className="relative block min-w-0 flex-1">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-text-muted" aria-hidden />
      <Input type="search" aria-label={label} placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} className="h-12 bg-white pl-10" />
    </search>
  );
}

export const adminSelectClassName = 'h-12 min-w-0 rounded-lg border border-brand-border bg-white px-3 text-sm text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary';
