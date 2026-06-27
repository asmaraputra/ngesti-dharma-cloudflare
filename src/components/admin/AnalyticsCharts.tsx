import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import type { AnalyticsCategoryStat, AnalyticsTrendPoint } from '@shared/types';

const PIE_COLORS = ['#b45309', '#0e7490', '#7c3aed', '#059669', '#db2777', '#475569', '#ea580c', '#0891b2', '#9333ea', '#16a34a'];

interface CategoryBarChartProps {
  data: AnalyticsCategoryStat[];
  emptyLabel?: string;
}

export function CategoryBarChart({ data, emptyLabel = 'Belum ada data kategori' }: CategoryBarChartProps) {
  if (data.length === 0) {
    return <div className="flex h-72 items-center justify-center text-sm text-brand-text-muted">{emptyLabel}</div>;
  }

  return (
    <ResponsiveContainer width="100%" height={288}>
      <BarChart data={data} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" horizontal={false} />
        <XAxis type="number" allowDecimals={false} stroke="#78716c" fontSize={12} />
        <YAxis type="category" dataKey="name" stroke="#78716c" fontSize={12} width={120} />
        <Tooltip
          contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e7e5e4' }}
          cursor={{ fill: 'rgba(180, 83, 9, 0.08)' }}
        />
        <Bar dataKey="count" fill="#b45309" radius={[0, 6, 6, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

interface StatusPieChartProps {
  data: { name: string; value: number }[];
}

export function StatusPieChart({ data }: StatusPieChartProps) {
  const filtered = data.filter((d) => d.value > 0);

  if (filtered.length === 0) {
    return <div className="flex h-72 items-center justify-center text-sm text-brand-text-muted">Belum ada data</div>;
  }

  return (
    <ResponsiveContainer width="100%" height={288}>
      <PieChart>
        <Pie
          data={filtered}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          outerRadius={90}
          innerRadius={50}
          label={({ name, value }) => `${name}: ${value}`}
        >
          {filtered.map((_, index) => (
            <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
          ))}
        </Pie>
        <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e7e5e4' }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

interface TrendLineChartProps {
  data: AnalyticsTrendPoint[];
}

export function TrendLineChart({ data }: TrendLineChartProps) {
  const formatted = useMemo(
    () =>
      data.map((point) => {
        const date = new Date(point.day);
        const label = `${String(date.getUTCDate()).padStart(2, '0')}/${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
        return { ...point, label };
      }),
    [data]
  );

  return (
    <ResponsiveContainer width="100%" height={288}>
      <LineChart data={formatted} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
        <XAxis dataKey="label" stroke="#78716c" fontSize={11} interval={4} />
        <YAxis allowDecimals={false} stroke="#78716c" fontSize={12} />
        <Tooltip
          contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e7e5e4' }}
          labelStyle={{ fontWeight: 600 }}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Line type="monotone" dataKey="articles" name="Artikel" stroke="#b45309" strokeWidth={2} dot={false} />
        <Line type="monotone" dataKey="books" name="Buku" stroke="#0e7490" strokeWidth={2} dot={false} />
        <Line type="monotone" dataKey="gallery" name="Galeri" stroke="#7c3aed" strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
