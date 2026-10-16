import type { ReactNode } from 'react';

interface AdminPageHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
}

export function AdminPageHeader({ title, description, actions }: AdminPageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-[28px] sm:text-[32px] font-display font-bold text-brand-text">{title}</h1>
        {description ? (
          <p className="mt-1 text-sm text-brand-text-muted">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2 [&>*]:min-h-12 [&>*]:w-full sm:[&>*]:w-auto">{actions}</div> : null}
    </div>
  );
}
