import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export interface ErrorFallbackProps {
  title?: string;
  message?: string;
  error?: unknown;
  componentStack?: string | null;
  onRetry?: () => void;
  onGoHome?: () => void;
  showErrorDetails?: boolean;
  statusMessage?: string;
}

function formatErrorDetails(error: unknown, componentStack?: string | null): string {
  const err = error instanceof Error ? error : null;
  const parts = [err ? err.message : String(error)];
  if (err?.stack) parts.push(err.stack);
  if (componentStack) parts.push(componentStack);
  return parts.join('\n\n');
}

export function ErrorFallback({
  title = "Terjadi Kesalahan",
  message = "Maaf, terjadi gangguan saat memuat halaman. Tim kami sudah mendapat laporan dan sedang menangani masalah ini.",
  error,
  componentStack,
  onRetry,
  onGoHome,
  showErrorDetails = true,
  statusMessage = "Laporan sudah dikirim ke tim kami"
}: ErrorFallbackProps) {
  const handleRetry = () => {
    if (onRetry) {
      onRetry();
    } else {
      window.location.reload();
    }
  };

  const handleGoHome = () => {
    if (onGoHome) {
      onGoHome();
    } else {
      window.location.href = '/';
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-brand-background p-4">
      <div className="w-full max-w-md">
        {/* Subtle background tint */}
        <div className="absolute inset-0 bg-brand-accent/5" />
        
        {/* Error card */}
        <Card className="relative backdrop-blur-sm shadow-2xl">
          <CardContent className="p-8 space-y-6">
            {/* Icon and title */}
            <div className="text-center space-y-4">
              <div className="mx-auto w-16 h-16 rounded-2xl bg-destructive/10 flex items-center justify-center">
                <AlertTriangle className="w-8 h-8 text-destructive" />
              </div>
              <h1 className="text-2xl font-display font-semibold text-brand-text">{title}</h1>
              <p className="text-brand-text-muted">{message}</p>
            </div>

            {/* Status indicator */}
            {statusMessage && (
              <div className="flex items-center justify-center gap-2 text-sm text-brand-text-muted">
                <div className="w-2 h-2 rounded-full bg-brand-accent animate-pulse" />
                <span>{statusMessage}</span>
              </div>
            )}

            {/* Action buttons */}
            <div className="space-y-3">
              <Button onClick={handleRetry} className="w-full">
                <RefreshCw className="w-4 h-4 mr-2" />
                Coba Lagi
              </Button>
              <Button onClick={handleGoHome} variant="secondary" className="w-full">
                <Home className="w-4 h-4 mr-2" />
                Kembali ke Beranda
              </Button>
            </div>

            {/* Error details (collapsible) */}
            {import.meta.env.DEV && showErrorDetails && error != null && (
              <details className="mt-6 p-4 bg-muted/50 rounded-lg">
                <summary className="cursor-pointer text-sm font-medium text-brand-text-muted hover:text-brand-text transition-colors">
                  Detail kesalahan (hanya pengembangan)
                </summary>
                <pre className="mt-3 text-xs overflow-auto max-h-40 text-brand-text-muted">
                  {formatErrorDetails(error, componentStack)}
                </pre>
              </details>
            )}
          </CardContent>
        </Card>

        {/* Support text */}
        <p className="text-center text-sm text-brand-text-muted mt-6">
          Jika masalah berlanjut, hubungi sekretariat pura melalui halaman About.
        </p>
      </div>
    </div>
  );
}
