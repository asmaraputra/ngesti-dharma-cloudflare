import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Calendar, Sparkles } from 'lucide-react';

interface HolyDay {
  name: string;
  date: Date;
  description: string;
  icon: string;
}

const HOLY_DAYS: HolyDay[] = [
  // 2025
  { name: 'Saraswati', date: new Date('2025-09-06'), description: 'Hari Dewi Pengetahuan', icon: '📚' },
  { name: 'Pagerwesi', date: new Date('2025-09-07'), description: 'Hari memperkuat diri dengan kebijaksanaan', icon: '🛡️' },
  { name: 'Galungan', date: new Date('2025-11-19'), description: 'Kemenangan Dharma atas Adharma', icon: '🎋' },
  { name: 'Kuningan', date: new Date('2025-11-29'), description: 'Penutup Galungan, leluhur kembali ke surga', icon: '🌟' },
  // 2026
  { name: 'Nyepi', date: new Date('2026-03-19'), description: 'Tahun Baru Saka, Hari Keheningan', icon: '🕉️' },
  { name: 'Galungan', date: new Date('2026-06-17'), description: 'Kemenangan Dharma atas Adharma', icon: '🎋' },
  { name: 'Kuningan', date: new Date('2026-06-27'), description: 'Penutup Galungan, leluhur kembali ke surga', icon: '🌟' },
  { name: 'Saraswati', date: new Date('2026-04-04'), description: 'Hari Dewi Pengetahuan', icon: '📚' },
  // 2027
  { name: 'Nyepi', date: new Date('2027-03-09'), description: 'Tahun Baru Saka, Hari Keheningan', icon: '🕉️' },
  { name: 'Galungan', date: new Date('2027-01-13'), description: 'Kemenangan Dharma atas Adharma', icon: '🎋' },
  { name: 'Kuningan', date: new Date('2027-01-23'), description: 'Penutup Galungan, leluhur kembali ke surga', icon: '🌟' },
  { name: 'Galungan', date: new Date('2027-08-11'), description: 'Kemenangan Dharma atas Adharma', icon: '🎋' },
  { name: 'Kuningan', date: new Date('2027-08-21'), description: 'Penutup Galungan, leluhur kembali ke surga', icon: '🌟' },
];

function formatDate(date: Date): string {
  return date.toLocaleDateString('id-ID', { 
    day: 'numeric', 
    month: 'long', 
    year: 'numeric' 
  });
}

export function HinduCalendarWidget() {
  const upcomingHolyDays = useMemo(() => {
    const now = new Date();
    return HOLY_DAYS
      .filter(day => day.date > now)
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .slice(0, 5);
  }, []);

  const nextHolyDay = upcomingHolyDays[0];

  if (!nextHolyDay) {
    return (
      <Card className="border border-gray-200 bg-gradient-to-br from-amber-50 to-orange-50">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg font-display flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-600" />
            Kalender Hari Raya
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-brand-text-muted">Data kalender sedang diperbarui...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border border-brand-accent/15 bg-brand-surface overflow-hidden">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-display flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-amber-600" />
          Kalender Hari Raya
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Featured Next Holy Day */}
        <div className="bg-brand-surface-muted/60 rounded-lg p-4 shadow-soft border border-brand-saffron/30">
          <div className="flex items-start gap-3">
            <span className="text-3xl">{nextHolyDay.icon}</span>
            <div className="flex-1">
              <h3 className="font-display font-semibold text-amber-900">
                {nextHolyDay.name}
              </h3>
              <p className="text-xs text-brand-text-muted mb-2">{nextHolyDay.description}</p>
              <div className="flex items-center gap-1 text-xs text-amber-700">
                <Calendar className="h-3 w-3" />
                <span>{formatDate(nextHolyDay.date)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Upcoming Holy Days */}
        {upcomingHolyDays.length > 1 && (
          <div>
            <h4 className="text-xs font-medium text-brand-text-muted mb-2">Mendatang</h4>
            <div className="space-y-2">
              {upcomingHolyDays.slice(1, 4).map((day, index) => (
                <div 
                  key={`${day.name}-${day.date.toISOString()}-${index}`}
                  className="flex items-center gap-2 text-sm"
                >
                  <span className="text-base">{day.icon}</span>
                  <span className="font-medium text-brand-text">{day.name}</span>
                  <span className="text-brand-text-muted/50">-</span>
                  <span className="text-brand-text-muted text-xs">
                    {formatDate(day.date)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
