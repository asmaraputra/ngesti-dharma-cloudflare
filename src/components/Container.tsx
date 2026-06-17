import type { ElementType, ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface ContainerProps {
  children: ReactNode;
  className?: string;
  as?: ElementType;
}

// Single source of truth for the responsive page gutter (R4 structural
// consistency). Prefer this over re-typing the padding string per section.
export function Container({ children, className, as: Tag = 'div' }: ContainerProps) {
  return (
    <Tag className={cn('w-full px-4 sm:px-6 lg:px-16 xl:px-32 2xl:px-48', className)}>
      {children}
    </Tag>
  );
}
