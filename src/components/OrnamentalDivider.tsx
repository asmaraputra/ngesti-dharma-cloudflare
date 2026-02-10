import { memo } from 'react';
import { cn } from '@/lib/utils';

interface OrnamentalDividerProps {
  className?: string;
  /** Variant: 'simple' for a thin line, 'ornate' for diamond pattern */
  variant?: 'simple' | 'ornate';
}

/**
 * Decorative divider with Balinese/Hindu-inspired pattern.
 * Used between sections to add cultural visual identity.
 */
function OrnamentalDivider({ className, variant = 'ornate' }: OrnamentalDividerProps) {
  if (variant === 'simple') {
    return (
      <div className={cn('flex items-center justify-center py-4', className)}>
        <span className="block h-px w-16 bg-brand-accent/40" />
        <span className="block h-1.5 w-1.5 bg-brand-accent/60 rounded-full mx-3" />
        <span className="block h-px w-16 bg-brand-accent/40" />
      </div>
    );
  }

  return (
    <div className={cn('flex items-center justify-center gap-2 py-6', className)}>
      <span className="block h-px w-12 bg-brand-accent/30" />
      <span className="block h-1 w-1 bg-brand-accent/50 rotate-45" />
      <span className="block h-px w-6 bg-brand-accent/40" />
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5 text-brand-accent/60"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z" />
      </svg>
      <span className="block h-px w-6 bg-brand-accent/40" />
      <span className="block h-1 w-1 bg-brand-accent/50 rotate-45" />
      <span className="block h-px w-12 bg-brand-accent/30" />
    </div>
  );
}

export default memo(OrnamentalDivider);
