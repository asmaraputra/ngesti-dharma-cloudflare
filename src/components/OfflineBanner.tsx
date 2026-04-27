import { WifiOff } from 'lucide-react';
import { useOnline } from '@/hooks/use-online';

export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2 bg-amber-500 px-4 py-2 text-sm font-medium text-amber-950 shadow-sm"
    >
      <WifiOff className="h-4 w-4" />
      <span>
        Anda sedang offline. Buku yang sudah disimpan tetap bisa dibaca.
      </span>
    </div>
  );
}
