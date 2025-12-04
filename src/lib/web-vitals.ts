/**
 * Web Vitals Real User Monitoring (RUM)
 * Tracks Core Web Vitals and reports to Cloudflare Analytics
 * 
 * Metrics tracked:
 * - LCP (Largest Contentful Paint): < 2.5s
 * - FID (First Input Delay): < 100ms
 * - CLS (Cumulative Layout Shift): < 0.1
 * - FCP (First Contentful Paint): < 1.8s
 * - TTFB (Time to First Byte): < 800ms
 * - INP (Interaction to Next Paint): < 200ms
 */

export interface WebVitalsMetric {
  name: string;
  value: number;
  rating: 'good' | 'needs-improvement' | 'poor';
  delta: number;
  id: string;
  navigationType: string;
}

interface AnalyticsPayload {
  metrics: {
    name: string;
    value: number;
    rating: string;
  }[];
  page: string;
  timestamp: number;
  sessionId: string;
  userAgent: string;
  connection?: {
    effectiveType?: string;
    downlink?: number;
    rtt?: number;
  };
}

// Performance thresholds based on Core Web Vitals
const THRESHOLDS = {
  LCP: { good: 2500, poor: 4000 },
  FID: { good: 100, poor: 300 },
  CLS: { good: 0.1, poor: 0.25 },
  FCP: { good: 1800, poor: 3000 },
  TTFB: { good: 800, poor: 1800 },
  INP: { good: 200, poor: 500 },
};

// Get rating based on thresholds
function getRating(
  metricName: string,
  value: number
): 'good' | 'needs-improvement' | 'poor' {
  const threshold = THRESHOLDS[metricName as keyof typeof THRESHOLDS];
  if (!threshold) return 'good';
  
  if (value <= threshold.good) return 'good';
  if (value <= threshold.poor) return 'needs-improvement';
  return 'poor';
}

// Generate session ID
function getSessionId(): string {
  let sessionId = sessionStorage.getItem('webvitals-session-id');
  if (!sessionId) {
    sessionId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    sessionStorage.setItem('webvitals-session-id', sessionId);
  }
  return sessionId;
}

// Get connection info
function getConnectionInfo() {
  interface NavigatorConnection {
    effectiveType?: string;
    downlink?: number;
    rtt?: number;
  }
  
  interface NavigatorWithConnection extends Navigator {
    connection?: NavigatorConnection;
    mozConnection?: NavigatorConnection;
    webkitConnection?: NavigatorConnection;
  }
  
  const nav = navigator as NavigatorWithConnection;
  const connection = nav.connection || nav.mozConnection || nav.webkitConnection;
  
  if (!connection) return undefined;
  
  return {
    effectiveType: connection.effectiveType,
    downlink: connection.downlink,
    rtt: connection.rtt,
  };
}

// Send metrics to analytics endpoint
async function sendToAnalytics(metrics: WebVitalsMetric[]): Promise<void> {
  const payload: AnalyticsPayload = {
    metrics: metrics.map(m => ({
      name: m.name,
      value: m.value,
      rating: m.rating,
    })),
    page: window.location.pathname,
    timestamp: Date.now(),
    sessionId: getSessionId(),
    userAgent: navigator.userAgent,
    connection: getConnectionInfo(),
  };

  try {
    // Send to Cloudflare Analytics endpoint
    const response = await fetch('/api/analytics/web-vitals', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      // Use keepalive to ensure the request completes even if user navigates away
      keepalive: true,
    });

    if (!response.ok) {
      console.warn('Failed to send Web Vitals metrics:', response.statusText);
    }
  } catch (error) {
    // Fail silently in production, log in development
    if (import.meta.env.DEV) {
      console.error('Error sending Web Vitals metrics:', error);
    }
  }
}

// Batch metrics to reduce network requests
let metricsQueue: WebVitalsMetric[] = [];
let sendTimeout: number | null = null;

function queueMetric(metric: WebVitalsMetric): void {
  metricsQueue.push(metric);
  
  // Clear existing timeout
  if (sendTimeout) {
    window.clearTimeout(sendTimeout);
  }
  
  // Send after 5 seconds or when queue has 5 metrics
  if (metricsQueue.length >= 5) {
    flushMetrics();
  } else {
    sendTimeout = window.setTimeout(flushMetrics, 5000);
  }
}

function flushMetrics(): void {
  if (metricsQueue.length === 0) return;
  
  const batch = [...metricsQueue];
  metricsQueue = [];
  sendToAnalytics(batch);
  
  if (sendTimeout) {
    window.clearTimeout(sendTimeout);
    sendTimeout = null;
  }
}

// Report metric to console in development
function reportMetric(metric: WebVitalsMetric): void {
  if (import.meta.env.DEV) {
    console.log(`[Web Vitals] ${metric.name}:`, {
      value: metric.value,
      rating: metric.rating,
      delta: metric.delta,
    });
  }
  
  queueMetric(metric);
}

// Initialize Web Vitals tracking
export async function initWebVitals(): Promise<void> {
  try {
    // Dynamic import to keep bundle size small
    const webVitals = await import('web-vitals');
    
    // Helper to safely call metric handlers with error handling
    const safeMetricHandler = (name: string) => (metric: { name: string; value: number; delta: number; id: string; navigationType: string }) => {
      try {
        reportMetric({
          ...metric,
          rating: getRating(name, metric.value),
        });
      } catch (e) {
        if (import.meta.env.DEV) {
          console.warn(`Error reporting ${name} metric:`, e);
        }
      }
    };
    
    // Track Core Web Vitals - check each function exists before calling
    if (typeof webVitals.onCLS === 'function') {
      webVitals.onCLS(safeMetricHandler('CLS'));
    }
    
    if (typeof webVitals.onFID === 'function') {
      webVitals.onFID(safeMetricHandler('FID'));
    }
    
    if (typeof webVitals.onLCP === 'function') {
      webVitals.onLCP(safeMetricHandler('LCP'));
    }
    
    if (typeof webVitals.onFCP === 'function') {
      webVitals.onFCP(safeMetricHandler('FCP'));
    }
    
    if (typeof webVitals.onTTFB === 'function') {
      webVitals.onTTFB(safeMetricHandler('TTFB'));
    }
    
    if (typeof webVitals.onINP === 'function') {
      webVitals.onINP(safeMetricHandler('INP'));
    }
    
    // Flush metrics before page unload
    window.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        flushMetrics();
      }
    });
    
    // Also flush on pagehide (for bfcache)
    window.addEventListener('pagehide', flushMetrics);
    
  } catch (error) {
    console.error('Failed to initialize Web Vitals tracking:', error);
  }
}

// Manual metric reporting for custom performance marks
export function reportCustomMetric(
  name: string,
  value: number,
  options?: {
    rating?: 'good' | 'needs-improvement' | 'poor';
    id?: string;
  }
): void {
  const metric: WebVitalsMetric = {
    name,
    value,
    rating: options?.rating || 'good',
    delta: value,
    id: options?.id || `custom-${Date.now()}`,
    navigationType: 'navigate',
  };
  
  reportMetric(metric);
}
