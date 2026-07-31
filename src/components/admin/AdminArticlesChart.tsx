import { useMemo } from 'react';

import type { ArticleSummary } from '@shared/types';
import { isArticleVisibleToPublic } from '@shared/visibility';

interface AdminArticlesChartProps {
  // Dashboard list endpoint omits `content`; chart only reads `status`.
  articles: ArticleSummary[];
}

export default function AdminArticlesChart({ articles }: AdminArticlesChartProps) {
  const chartData = useMemo(() => {
    const published = articles.filter(isArticleVisibleToPublic).length;
    const draft = articles.filter((article) => article.status === 'draft').length;
    const maxTotal = Math.max(published, draft, 1);

    return [
      { name: 'Dipublikasikan', total: published, percent: (published / maxTotal) * 100 },
      { name: 'Draf', total: draft, percent: (draft / maxTotal) * 100 },
    ];
  }, [articles]);

  return (
    <div className="grid h-72 w-full gap-5" role="img" aria-label="Ringkasan artikel published dan draft">
      {chartData.map((item) => (
        <div key={item.name} className="flex flex-col justify-center gap-2">
          <div className="flex items-center justify-between gap-4 text-sm">
            <span className="font-medium text-brand-text-muted">{item.name}</span>
            <span className="font-semibold text-brand-text">{item.total}</span>
          </div>
          <div className="h-10 overflow-hidden rounded-full bg-brand-surface-muted">
            <div
              className="h-full rounded-full bg-brand-accent transition-[width] duration-500"
              style={{ width: `${item.percent}%` }}
              aria-hidden="true"
            />
          </div>
        </div>
      ))}
    </div>
  );
}
