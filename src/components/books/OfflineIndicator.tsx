import { CloudCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

interface OfflineIndicatorProps {
  className?: string;
  variant?: 'badge' | 'pill';
}

export function OfflineIndicator({ className, variant = 'badge' }: OfflineIndicatorProps) {
  if (variant === 'pill') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200',
          className,
        )}
        title="Buku ini tersimpan di HP, bisa dibaca tanpa internet"
      >
        <CloudCheck className="h-3 w-3" />
        Offline
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-emerald-600/95 px-2 py-0.5 text-xs font-medium text-white shadow backdrop-blur',
        className,
      )}
      title="Buku ini tersimpan di HP, bisa dibaca tanpa internet"
    >
      <CloudCheck className="h-3 w-3" />
      Offline
    </span>
  );
}
