import { useEffect, useRef, type ReactNode } from 'react';
import { MoreHorizontal } from 'lucide-react';

export function AdminActionMenu({ label, children }: { label: string; children: ReactNode }) {
  const detailsRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const details = detailsRef.current;
      if (!details?.open) return;
      const target = event.target as Node | null;
      if (target && details.contains(target)) return;
      // Keep the disclosure open while a nested portal dialog is active so focus can return to the trigger.
      if (document.querySelector('[role="alertdialog"], [role="dialog"]')) return;
      details.open = false;
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  return (
    <details ref={detailsRef} className="group relative" onKeyDown={(event) => {
      if (event.key === 'Escape' && event.currentTarget.contains(event.target as Node)) {
        event.currentTarget.open = false;
        event.currentTarget.querySelector('summary')?.focus();
      }
    }}>
      <summary aria-label={label} className="flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-full text-brand-primary transition-colors hover:bg-brand-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary [&::-webkit-details-marker]:hidden">
        <MoreHorizontal className="h-5 w-5" aria-hidden />
      </summary>
      <div className="absolute right-0 z-20 min-w-48 rounded-lg border border-brand-border bg-white p-2 shadow-soft">{children}</div>
    </details>
  );
}
