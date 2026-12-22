import { AlertTriangle, CheckCircle2, X, XCircle } from 'lucide-react';
import type { QualityCheckItem, QualityGateResult } from '@shared/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface QualityCheckPanelProps {
  result: QualityGateResult | null;
  heading?: string;
  onDismiss?: () => void;
}

const OVERALL_META = {
  ready: {
    label: 'Siap dipublikasikan',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  review: {
    label: 'Perlu tinjauan',
    className: 'border-amber-200 bg-amber-50 text-amber-900',
  },
  not_ready: {
    label: 'Belum siap',
    className: 'border-red-200 bg-red-50 text-red-800',
  },
} as const;

function StatusIcon({ status }: { status: QualityCheckItem['status'] }) {
  if (status === 'pass') {
    return <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />;
  }
  if (status === 'warn') {
    return <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />;
  }
  return <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden />;
}

export function QualityCheckPanel({
  result,
  heading = 'Hasil pemeriksaan kualitas',
  onDismiss,
}: QualityCheckPanelProps) {
  if (!result) return null;

  const meta = OVERALL_META[result.overall];

  return (
    <div
      role="status"
      aria-live="polite"
      className="space-y-3 rounded-lg border border-brand-border bg-brand-soft p-3.5 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold text-brand-text">{heading}</p>
          <Badge variant="outline" className={meta.className}>
            {meta.label}
          </Badge>
          <span className="tabular-nums text-brand-text-muted">
            Skor {result.score.toFixed(1)} / {result.maxScore.toFixed(1)}
          </span>
        </div>
        {onDismiss && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-brand-text-muted"
            aria-label="Tutup hasil pemeriksaan"
            onClick={onDismiss}
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </Button>
        )}
      </div>

      <ul className="space-y-2">
        {result.checks.map((item) => (
          <li
            key={item.id}
            className="flex items-start gap-2 rounded-md border border-brand-border bg-white px-2.5 py-2"
          >
            <StatusIcon status={item.status} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-brand-text">{item.label}</span>
                <span className="shrink-0 tabular-nums text-brand-text-muted">
                  {Math.round(item.probability * 100)}%
                </span>
              </div>
              <p className="mt-0.5 text-brand-text-muted">{item.detail}</p>
            </div>
          </li>
        ))}
      </ul>

      <p className="text-[11px] text-brand-text-muted">
        Hasil ini bersifat panduan. Keputusan akhir tetap berada di tangan admin sebelum menyimpan atau menerbitkan.
      </p>
    </div>
  );
}
