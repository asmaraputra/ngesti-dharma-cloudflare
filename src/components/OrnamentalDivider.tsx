import { memo } from 'react';
import { cn } from '@/lib/utils';

interface OrnamentalDividerProps {
  className?: string;
  /** Variant: 'simple' for a thin line, 'ornate' for Padma diamond pattern */
  variant?: 'simple' | 'ornate';
}

/**
 * Decorative divider with Balinese/Hindu-inspired Padma (lotus) motif.
 * Used between sections to reinforce cultural identity.
 */
function OrnamentalDivider({ className, variant = 'ornate' }: OrnamentalDividerProps) {
  if (variant === 'simple') {
    return (
      <div className={cn('flex items-center justify-center py-4', className)}>
        <span className="block h-px w-16 bg-brand-saffron/40" />
        <span className="block h-1.5 w-1.5 bg-brand-saffron/60 rotate-45 mx-3" />
        <span className="block h-px w-16 bg-brand-saffron/40" />
      </div>
    );
  }

  return (
    <div className={cn('flex items-center justify-center gap-3 py-8', className)}>
      <span className="block h-px w-16 bg-brand-saffron/30" />
      <span className="block h-1 w-1 bg-brand-saffron/50 rotate-45" />
      <span className="block h-px w-8 bg-brand-saffron/40" />

      {/* Padma (lotus) motif — 8-petal mandala-style SVG */}
      <svg
        viewBox="0 0 32 32"
        className="h-7 w-7 text-brand-saffron"
        fill="currentColor"
        aria-hidden="true"
      >
        {/* Outer 8-petal lotus */}
        <ellipse cx="16" cy="7"  rx="2.2" ry="5" />
        <ellipse cx="16" cy="25" rx="2.2" ry="5" />
        <ellipse cx="7"  cy="16" rx="5" ry="2.2" />
        <ellipse cx="25" cy="16" rx="5" ry="2.2" />
        <ellipse cx="9.1"  cy="9.1"  rx="2" ry="4.2" transform="rotate(45 9.1 9.1)" />
        <ellipse cx="22.9" cy="9.1"  rx="2" ry="4.2" transform="rotate(-45 22.9 9.1)" />
        <ellipse cx="9.1"  cy="22.9" rx="2" ry="4.2" transform="rotate(-45 9.1 22.9)" />
        <ellipse cx="22.9" cy="22.9" rx="2" ry="4.2" transform="rotate(45 22.9 22.9)" />
        {/* Inner diamond ring */}
        <polygon points="16,10 22,16 16,22 10,16" opacity="0.6" />
        {/* Centre circle */}
        <circle cx="16" cy="16" r="3" />
      </svg>

      <span className="block h-px w-8 bg-brand-saffron/40" />
      <span className="block h-1 w-1 bg-brand-saffron/50 rotate-45" />
      <span className="block h-px w-16 bg-brand-saffron/30" />
    </div>
  );
}

export default memo(OrnamentalDivider);
