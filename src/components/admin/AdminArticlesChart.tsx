import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import type { Article } from '@shared/types';

interface AdminArticlesChartProps {
  articles: Article[];
}

export default function AdminArticlesChart({ articles }: AdminArticlesChartProps) {
  const chartData = useMemo(() => {
    const published = articles.filter((article) => (article.status || 'published') === 'published').length;
    const draft = articles.filter((article) => article.status === 'draft').length;

    return [
      { name: 'Published', total: published },
      { name: 'Draft', total: draft },
    ];
  }, [articles]);

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" />
          <YAxis allowDecimals={false} />
          <Tooltip />
          <Bar dataKey="total" radius={[8, 8, 0, 0]} fill="#b88a1f" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
