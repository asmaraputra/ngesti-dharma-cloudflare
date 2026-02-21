import { memo } from 'react';
import { cn } from '@/lib/utils';

interface SectionHeadingProps {
  children: React.ReactNode;
  id?: string;
  className?: string;
  decorated?: boolean;
  center?: boolean;
}

function SectionHeading({ children, id, className, decorated = true, center = false }: SectionHeadingProps) {
  return (
    <div className={cn(center && 'text-center')}>
      <h2
        id={id}
        className={cn(
          'text-4xl md:text-5xl font-display text-brand-text mb-3 tracking-tight leading-[1.06]',
          className
        )}
      >
        {children}
      </h2>
      {decorated && (
        <div className={cn('flex items-center gap-2 mb-7', center && 'justify-center')}>
          <span className="block h-0.5 w-10 bg-brand-accent rounded-full" />
          <span className="block h-1.5 w-1.5 bg-brand-accent rounded-full shadow-glow" />
          <span className="block h-0.5 w-10 bg-brand-accent rounded-full" />
        </div>
      )}
    </div>
  );
}

export default memo(SectionHeading);
