import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, TrendingUp, Eye } from 'lucide-react';

interface VisitorStats {
  total: number;
  today: number;
}

const VISITOR_HASH_KEY = 'ngesti_visitor_hash';
const POLL_INTERVAL = 60000; // 60 seconds

function getOrCreateVisitorHash(): string {
  const existing = localStorage.getItem(VISITOR_HASH_KEY);
  if (existing) return existing;

  const hash = crypto.randomUUID();
  localStorage.setItem(VISITOR_HASH_KEY, hash);
  return hash;
}

function AnimatedNumber({ value }: { value: number }) {
  return (
    <AnimatePresence mode="wait">
      <motion.span
        key={value}
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 10 }}
        transition={{ duration: 0.3 }}
        className="inline-block"
      >
        {value.toLocaleString('id-ID')}
      </motion.span>
    </AnimatePresence>
  );
}

export function VisitorCounterWidget() {
  const [stats, setStats] = useState<VisitorStats>({ total: 0, today: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [hasTracked, setHasTracked] = useState(false);

  const fetchStats = useCallback(async () => {
    // Skip if page is hidden to save resources
    if (document.hidden) return;

    try {
      const response = await fetch('/api/analytics/visitor-count');
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setStats(data.data);
        }
      }
    } catch {
      // Silently fail
    }
  }, []);

  const trackVisitor = useCallback(async () => {
    if (hasTracked) return;

    try {
      const visitorHash = getOrCreateVisitorHash();
      const response = await fetch('/api/analytics/visitor-count', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitorHash }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setStats(data.data);
          setHasTracked(true);
        }
      }
    } catch {
      // Silently fail
    } finally {
      setIsLoading(false);
    }
  }, [hasTracked]);

  // Track visitor on mount
  useEffect(() => {
    trackVisitor();
  }, [trackVisitor]);

  // Poll for updates with Page Visibility API check
  useEffect(() => {
    // Initial fetch
    fetchStats();

    const interval = setInterval(fetchStats, POLL_INTERVAL);
    
    // Also fetch immediately when tab becomes visible
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchStats();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [fetchStats]);

  return (
    <Card className="border border-gray-200 bg-gradient-to-br from-blue-50 to-indigo-50">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-display flex items-center gap-2">
          <Users className="h-5 w-5 text-blue-600" />
          Pengunjung
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-4">
            <div className="animate-pulse flex space-x-4">
              <div className="h-8 w-20 bg-blue-200 rounded" />
              <div className="h-8 w-16 bg-blue-200 rounded" />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {/* Total Visitors */}
            <div className="bg-white rounded-lg p-3 shadow-sm border border-blue-100">
              <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
                <TrendingUp className="h-3 w-3 text-blue-500" />
                <span>Total</span>
              </div>
              <div className="text-2xl font-bold text-blue-900">
                <AnimatedNumber value={stats.total} />
              </div>
            </div>

            {/* Today's Visitors */}
            <div className="bg-white rounded-lg p-3 shadow-sm border border-blue-100">
              <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
                <Eye className="h-3 w-3 text-indigo-500" />
                <span>Hari Ini</span>
              </div>
              <div className="text-2xl font-bold text-indigo-900">
                <AnimatedNumber value={stats.today} />
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
