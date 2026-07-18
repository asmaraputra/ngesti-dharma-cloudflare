import { memo } from 'react';
import { cn } from '@/lib/utils';

interface SectionHeadingProps {
  as?: 'h1' | 'h2' | 'h3';
  children: React.ReactNode;
  id?: string;
  className?: string;
  decorated?: boolean;
  center?: boolean;
}

// Padma (lotus) ornament placed under the heading text. The eight-petal
// motif is a recurring symbol in Balinese/Hindu temple iconography.
const PadmaOrnament = ({ centered }: { centered: boolean }) => (
  <div className={cn('flex items-center gap-2 mb-7', centered && 'justify-center')}>
    <span className="block h-px w-12 bg-brand-saffron/50" />
    <svg
      viewBox="0 0 20 20"
      className="h-4 w-4 text-brand-saffron/80 flex-shrink-0"
      fill="currentColor"
      aria-hidden="true"
    >
      {/* 8-petal lotus: 4 cardinal petals + 4 diagonal petals */}
      <ellipse cx="10" cy="5.5" rx="1.8" ry="3.5" />
      <ellipse cx="10" cy="14.5" rx="1.8" ry="3.5" />
      <ellipse cx="5.5" cy="10" rx="3.5" ry="1.8" />
      <ellipse cx="14.5" cy="10" rx="3.5" ry="1.8" />
      <ellipse cx="6.7" cy="6.7" rx="1.5" ry="3" transform="rotate(45 6.7 6.7)" />
      <ellipse cx="13.3" cy="6.7" rx="1.5" ry="3" transform="rotate(-45 13.3 6.7)" />
      <ellipse cx="6.7" cy="13.3" rx="1.5" ry="3" transform="rotate(-45 6.7 13.3)" />
      <ellipse cx="13.3" cy="13.3" rx="1.5" ry="3" transform="rotate(45 13.3 13.3)" />
      {/* Centre pip */}
      <circle cx="10" cy="10" r="2" />
    </svg>
    <span className="block h-px w-12 bg-brand-saffron/50" />
  </div>
);

function SectionHeading({ as: Tag = 'h2', children, id, className, decorated = true, center = false }: SectionHeadingProps) {
  return (
    <div className={cn(center && 'text-center')}>
      <Tag
        id={id}
        className={cn(
          'text-4xl md:text-5xl lg:text-6xl font-bold text-brand-text mb-4 tracking-tight leading-[1.05]',
          className
        )}
      >
        {children}
      </Tag>
      {decorated && (
        <div className={cn('flex items-center gap-2 mb-8', center && 'justify-center')}>
          <span className="block h-1.5 w-12 rounded-full bg-apple-blue" />
          <span className="block h-1.5 w-1.5 rounded-full bg-apple-blue/40" />
          <span className="block h-1.5 w-1.5 rounded-full bg-apple-blue/20" />
        </div>
      )}
    </div>
  );
}

export default memo(SectionHeading);
