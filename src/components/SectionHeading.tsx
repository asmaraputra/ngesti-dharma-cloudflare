import { memo } from 'react';
import { cn } from '@/lib/utils';

interface SectionHeadingProps {
  as?: 'h1' | 'h2' | 'h3';
  children: React.ReactNode;
  id?: string;
  className?: string;
  decorated?: boolean;
  center?: boolean;
  style?: React.CSSProperties;
}

function SectionHeading({ as: Tag = 'h2', children, id, className, decorated = true, center = false, style }: SectionHeadingProps) {
  return (
    <div className={cn(center && 'text-center')}>
      <Tag
        id={id}
        style={style}
        className={cn(
          'text-4xl md:text-5xl font-display font-bold text-brand-text mb-3 tracking-tight leading-[1.22]',
          className
        )}
      >
        {children}
      </Tag>
      {decorated && (
        <div className={cn('mb-7 flex h-4 items-center', center && 'justify-center')} aria-hidden="true">
          <span className="h-1 w-12 rounded-full bg-brand-highlight" />
        </div>
      )}
    </div>
  );
}

export default memo(SectionHeading);
