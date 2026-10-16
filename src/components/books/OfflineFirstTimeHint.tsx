import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

const STORAGE_KEY = 'offline-hint-dismissed-v1';
const AUTO_DISMISS_MS = 12_000;

export function OfflineFirstTimeHint() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (window.localStorage.getItem(STORAGE_KEY) === '1') return;
    } catch {
      return;
    }
    // Slight delay so the reader UI is ready before showing the hint
    const showTimer = window.setTimeout(() => setVisible(true), 1200);
    return () => window.clearTimeout(showTimer);
  }, []);

  useEffect(() => {
    if (!visible) return;
    const dismiss = window.setTimeout(() => handleDismiss(), AUTO_DISMISS_MS);
    return () => window.clearTimeout(dismiss);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const handleDismiss = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // ignore
    }
  };

  if (!visible) return null;

  return (
    <div
      role="status"
      className="pointer-events-auto absolute right-2 top-12 z-30 flex max-w-[18rem] items-start gap-3 rounded-xl border border-brand-accent/40 bg-brand-deep/95 p-3 text-xs text-white shadow-lg backdrop-blur sm:right-4 sm:text-sm"
    >
      <div className="rounded-full bg-brand-accent/20 p-1.5 text-brand-highlight">
        <Download className="h-4 w-4" />
      </div>
      <div className="flex-1">
        <p className="font-medium">
          {/* ponytail: posisi tombol simpan beda per layout (mobile=toolbar bawah); cocokan copy via breakpoint */}
          <span className="sm:hidden">Tap ikon unduh di toolbar bawah untuk simpan buku ke HP.</span>
          <span className="hidden sm:inline">Tap ikon unduh di pojok atas untuk simpan buku ke HP.</span>
        </p>
        <p className="mt-0.5 text-white/75">
          Setelah tersimpan, buku bisa dibaca tanpa internet.
        </p>
      </div>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Tutup"
        className="rounded p-1 text-white/50 hover:bg-white/10 hover:text-white"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
