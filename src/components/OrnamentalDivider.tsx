import { memo } from 'react';
import { cn } from '@/lib/utils';

interface OrnamentalDividerProps {
  className?: string;
  variant?: 'simple' | 'ornate';
}

function OrnamentalDivider({ className, variant = 'ornate' }: OrnamentalDividerProps) {
  return (
    <div
      className={cn('flex items-center justify-center', variant === 'simple' ? 'py-4' : 'py-8', className)}
      aria-hidden="true"
    >
      <div className={cn('flex items-center gap-3', variant === 'simple' ? 'h-1.5' : 'h-7')}>
        <span className="h-px w-16 bg-brand-border" />
        <span className="h-1 w-8 rounded-full bg-brand-highlight" />
        <span className="h-px w-16 bg-brand-border" />
      </div>
    </div>
  );
}

export default memo(OrnamentalDivider);
