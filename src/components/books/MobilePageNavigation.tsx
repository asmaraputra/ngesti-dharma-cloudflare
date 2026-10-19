import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ReaderToolbarButton } from './ReaderToolbar';

interface MobilePageNavigationProps {
  currentPage: number;
  numPages: number;
  onPrev: () => void;
  onNext: () => void;
  onJump: (page: number) => void;
}

export function MobilePageNavigation({ currentPage, numPages, onPrev, onNext, onJump }: MobilePageNavigationProps) {
  const [destination, setDestination] = useState(String(currentPage + 1));
  useEffect(() => setDestination(String(currentPage + 1)), [currentPage]);

  return (
    <div className="flex shrink-0 items-center justify-center gap-2 border-t border-white/10 bg-black/40 px-2 py-1 text-sm text-white">
      <ReaderToolbarButton label="Halaman sebelumnya" onClick={onPrev} disabled={currentPage <= 0} size="touch"><ChevronLeft className="h-5 w-5" /></ReaderToolbarButton>
      <form className="flex min-w-0 items-center gap-2" aria-label={`Halaman ${currentPage + 1} dari ${numPages}`} onSubmit={(event) => {
        event.preventDefault();
        const page = Number(destination);
        if (Number.isInteger(page) && page >= 1 && page <= numPages) onJump(page - 1);
        else setDestination(String(currentPage + 1));
      }}>
        <input type="number" inputMode="numeric" aria-label="Nomor halaman" min={1} max={numPages} step={1} value={destination} onChange={(event) => setDestination(event.target.value)} className="h-11 w-16 rounded-md border border-white/30 bg-black/20 px-2 text-center text-base tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-highlight" />
        <span className="whitespace-nowrap tabular-nums">/ {numPages}</span>
        <button type="submit" className="h-11 rounded-md px-3 font-medium text-white/80 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-highlight">Buka</button>
      </form>
      <ReaderToolbarButton label="Halaman berikutnya" onClick={onNext} disabled={currentPage >= numPages - 1} size="touch"><ChevronRight className="h-5 w-5" /></ReaderToolbarButton>
    </div>
  );
}
