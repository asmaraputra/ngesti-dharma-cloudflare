import { AlertTriangle, CheckCircle2, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import type { ConvertProgressState } from '@/lib/pdf-page-image-converter';

interface BookConversionProgressProps {
  state: ConvertProgressState;
  onCancel?: () => void;
  error?: string | null;
}

const PHASE_LABEL: Record<ConvertProgressState['phase'], string> = {
  rendering: 'Merender halaman PDF',
  uploading: 'Mengupload tile ke storage',
  finalizing: 'Menyimpan manifest',
  done: 'Konversi selesai',
};

export function BookConversionProgress({ state, onCancel, error }: BookConversionProgressProps) {
  const renderPercent = state.total === 0 ? 0 : Math.round((state.rendered / state.total) * 100);
  const uploadPercent =
    state.uploadTotal === 0 ? 0 : Math.round((state.uploaded / state.uploadTotal) * 100);
  const isActive = state.phase !== 'done' && !error;
  const isDone = state.phase === 'done' && !error;

  return (
    <div className="space-y-3 rounded-md border border-brand-accent/30 bg-brand-accent/5 px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          {error ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          ) : isDone ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-brand-accent" />
          )}
          <div>
            <p className="text-sm font-medium">
              {error ? 'Konversi gagal' : PHASE_LABEL[state.phase]}
            </p>
            {!error && isActive && (
              <p className="text-xs text-muted-foreground">
                Jangan tutup tab. Render dan upload berjalan paralel di background.
              </p>
            )}
            {error && <p className="text-xs text-destructive">{error}</p>}
          </div>
        </div>
        {onCancel && isActive && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={onCancel}
            className="h-7 px-2 text-xs"
          >
            <X className="mr-1 h-3 w-3" />
            Batalkan
          </Button>
        )}
      </div>

      <div className="space-y-2">
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Render</span>
            <span className="font-mono text-brand-text">
              {state.rendered}/{state.total}
            </span>
          </div>
          <Progress value={renderPercent} className="h-1.5" />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Upload tile</span>
            <span className="font-mono text-brand-text">
              {state.uploaded}/{state.uploadTotal}
            </span>
          </div>
          <Progress value={uploadPercent} className="h-1.5" />
        </div>
      </div>
    </div>
  );
}
