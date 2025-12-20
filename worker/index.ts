import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { cache } from 'hono/cache';
import { Env } from './core-utils';
import { setupApiDocs } from './api-docs';
import { authRoutes } from './routes/auth';
import { articleRoutes } from './routes/articles';
import { galleryRoutes } from './routes/gallery';
import { uploadRoutes } from './routes/upload';
import { aiRoutes } from './routes/ai';
import { categoryRoutes } from './routes/categories';
import { analyticsRoutes } from './routes/analytics';
import { GlobalDurableObject } from './migrations';
export interface ClientErrorReport {
  message: string;
  url: string;
  userAgent: string;
  timestamp: string;
  stack?: string;
  componentStack?: string;
  errorBoundary?: boolean;
  errorBoundaryProps?: Record<string, unknown>;
  source?: string;
  lineno?: number;
  colno?: number;
  error?: unknown;
}
const app = new Hono<{ Bindings: Env }>();

app.use('*', logger());

// Serve files directly from R2 at /uploads/* and /body/* paths (MUST be before other routes)
app.get('/uploads/*', async (c) => {
  try {
    if (!c.env.R2_IMAGES) {
      return c.json({ success: false, error: 'Storage not configured' }, 503);
    }
    const path = c.req.path.replace('/uploads/', 'uploads/');
    const object = await c.env.R2_IMAGES.get(path);
    if (!object) {
      return c.json({ success: false, error: 'File not found' }, 404);
    }
    const headers = new Headers();
    headers.set('Content-Type', object.httpMetadata?.contentType || 'application/octet-stream');
    // Cache-Control for browser cache (1 year, immutable for hashed assets)
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    // CDN-Cache-Control specifically for Cloudflare edge cache
    headers.set('CDN-Cache-Control', 'public, max-age=31536000, immutable');
    headers.set('Access-Control-Allow-Origin', '*');
    headers.set('Vary', 'Accept');
    return new Response(object.body, { headers });
  } catch (error) {
    console.error('[R2 UPLOADS ERROR]', error);
    return c.json({ success: false, error: 'Failed to serve file' }, 500);
  }
});

app.get('/body/*', async (c) => {
  try {
    if (!c.env.R2_IMAGES) {
      return c.json({ success: false, error: 'Storage not configured' }, 503);
    }
    const path = c.req.path.replace('/body/', 'body/');
    const object = await c.env.R2_IMAGES.get(path);
    if (!object) {
      return c.json({ success: false, error: 'File not found' }, 404);
    }
    const headers = new Headers();
    headers.set('Content-Type', object.httpMetadata?.contentType || 'application/octet-stream');
    // Cache-Control for browser cache (1 year, immutable for static assets)
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    // CDN-Cache-Control specifically for Cloudflare edge cache
    headers.set('CDN-Cache-Control', 'public, max-age=31536000, immutable');
    headers.set('Access-Control-Allow-Origin', '*');
    headers.set('Vary', 'Accept');
    return new Response(object.body, { headers });
  } catch (error) {
    console.error('[R2 BODY ERROR]', error);
    return c.json({ success: false, error: 'Failed to serve file' }, 500);
  }
});

// CORS Configuration - Allow specific origins in production
// For development: localhost:3000, localhost:4173 (preview)
// For production: Add your custom domain here
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:4173',
  'https://ngesti-dharma.workers.dev',
  'https://ngesti-dharma.com',
];

// Setup API documentation
setupApiDocs(app);

app.use('/api/*', cors({
  origin: (origin) => {
    // Allow requests with no origin (e.g., mobile apps, Postman)
    if (!origin) return null;
    // Check if origin is in allowed list
    if (allowedOrigins.includes(origin)) return origin;
    // In development, allow any localhost origin
    if (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
      return origin;
    }
    // Otherwise deny
    return null;
  },
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
  maxAge: 86400, // 24 hours
  credentials: false,
}));

// Security Headers Middleware for API routes
app.use('/api/*', async (c, next) => {
  await next();

  // API responses should not be cached by default
  // Individual routes can override this by setting their own headers
  if (!c.res.headers.get('Cache-Control')) {
    c.res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  }

  // Comprehensive Security Headers (OWASP recommended)

  // Prevent MIME type sniffing
  c.res.headers.set('X-Content-Type-Options', 'nosniff');

  // Prevent clickjacking attacks
  c.res.headers.set('X-Frame-Options', 'DENY');

  // Content Security Policy (CSP)
  // Restricts sources from which content can be loaded
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'", // Allow inline scripts for Vite/React
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https: blob: https://ngesti-dharma.com https://img.ngesti-dharma.com",
    "connect-src 'self' https://images.unsplash.com https://uploadthing.com https://*.uploadthing.com https://utfs.io https://*.utfs.io https://ufs.sh https://*.ufs.sh https://ngesti-dharma.com https://img.ngesti-dharma.com",
    "frame-ancestors 'none'", // Equivalent to X-Frame-Options: DENY
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
  c.res.headers.set('Content-Security-Policy', csp);

  // Referrer Policy - Control information sent in Referer header
  c.res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

  // Permissions Policy (formerly Feature-Policy)
  // Restrict access to browser features
  c.res.headers.set('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');

  // HTTP Strict Transport Security (HSTS)
  // Force HTTPS connections (only for production)
  // max-age=31536000 (1 year), includeSubDomains, preload
  c.res.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');

  // X-XSS-Protection (legacy but still useful for older browsers)
  c.res.headers.set('X-XSS-Protection', '1; mode=block');
});



// Create v1 router for API versioning
const v1 = new Hono<{ Bindings: Env }>();

// Mount all route modules under v1
authRoutes(v1);
articleRoutes(v1);
galleryRoutes(v1);
uploadRoutes(v1);
aiRoutes(v1);
categoryRoutes(v1);
analyticsRoutes(v1);

// Mount v1 routes at /api/v1 prefix
app.route('/api/v1', v1);

// For backward compatibility, also mount at /api prefix
app.route('/api', v1);

// Health check endpoint with short cache (5 minutes)
app.get('/api/health',
  cache({
    cacheName: 'health-check',
    cacheControl: 'public, max-age=300', // 5 minutes
  }),
  (c) => c.json({ success: true, data: { status: 'healthy', timestamp: new Date().toISOString() } })
);

app.post('/api/client-errors', async (c) => {
  try {
    const raw = await c.req.json<unknown>();
    const payload: Record<string, unknown> = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};

    const toNonEmptyStringOrNull = (value: unknown): string | null => {
      if (typeof value !== 'string') return null;
      const trimmed = value.trim();
      return trimmed.length > 0 ? trimmed : null;
    };

    const toNumberOrNull = (value: unknown): number | null => {
      if (typeof value !== 'number') return null;
      return Number.isFinite(value) ? value : null;
    };

    const message = toNonEmptyStringOrNull(payload.message);
    if (!message) return c.json({ success: false, error: 'Missing required fields' }, 400);

    const stack = toNonEmptyStringOrNull(payload.stack);
    const url = toNonEmptyStringOrNull(payload.url);
    const userAgent =
      toNonEmptyStringOrNull(payload.userAgent) ??
      (c.req.header('user-agent')?.trim() ? c.req.header('user-agent')!.trim() : null);
    const componentStack = toNonEmptyStringOrNull(payload.componentStack);
    const source = toNonEmptyStringOrNull(payload.source);
    const lineno = toNumberOrNull(payload.lineno);
    const colno = toNumberOrNull(payload.colno);
    
    // Log to console
    console.error('[CLIENT ERROR]', JSON.stringify(payload, null, 2));
    
    // Save to D1 for persistence
    try {
      const errorId = crypto.randomUUID();
      const severity = componentStack ? 'error' : 'warning';
      
      await c.env.DB.prepare(
        `INSERT INTO error_logs (id, message, stack, url, user_agent, timestamp, severity, component_stack, source, lineno, colno)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        errorId,
        message,
        stack,
        url,
        userAgent,
        new Date().toISOString(),
        severity,
        componentStack,
        source,
        lineno,
        colno
      ).run();
    } catch (dbError) {
      console.error('[ERROR LOGGING] Failed to save to D1:', dbError);
    }
    
    return c.json({ success: true });
  } catch (error) {
    console.error('[CLIENT ERROR HANDLER] Failed:', error);
    return c.json({ success: false, error: 'Failed to process' }, 500);
  }
});

// Web Vitals Analytics Endpoint
interface WebVitalsPayload {
  metrics: Array<{
    name: string;
    value: number;
    rating: string;
  }>;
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

app.post('/api/analytics/web-vitals', async (c) => {
  try {
    const payload = await c.req.json<WebVitalsPayload>();

    // Validate required fields
    if (!payload.metrics || !Array.isArray(payload.metrics)) {
      return c.json({ success: false, error: 'Missing or invalid metrics' }, 400);
    }

    // Log to Cloudflare Analytics
    // In production, this would send to Cloudflare Analytics API or store in Durable Objects
    console.log('[WEB VITALS]', JSON.stringify({
      page: payload.page,
      sessionId: payload.sessionId,
      metrics: payload.metrics,
      connection: payload.connection,
      timestamp: new Date(payload.timestamp).toISOString(),
    }));

    // Calculate performance score
    const scores = payload.metrics.reduce((acc, metric) => {
      acc[metric.name] = {
        value: metric.value,
        rating: metric.rating,
      };
      return acc;
    }, {} as Record<string, { value: number; rating: string }>);

    // Check for performance issues
    const issues = payload.metrics.filter(m => m.rating === 'poor');
    if (issues.length > 0) {
      console.warn(`[WEB VITALS WARNING] ${issues.length} poor metrics on ${payload.page}:`,
        issues.map(i => `${i.name}=${i.value}`).join(', ')
      );
    }

    return c.json({
      success: true,
      data: {
        received: payload.metrics.length,
        scores,
      }
    });
  } catch (error) {
    console.error('[WEB VITALS HANDLER] Failed:', error);
    return c.json({ success: false, error: 'Failed to process metrics' }, 500);
  }
});

// Serve robots.txt for SEO crawlers
app.get('/robots.txt', (c) => {
  const robotsTxt = `User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/

Sitemap: https://ngesti-dharma.com/sitemap.xml`;

  return c.text(robotsTxt, 200, {
    'Content-Type': 'text/plain',
    'Cache-Control': 'public, max-age=86400',
  });
});

// Serve sitemap.xml for SEO
app.get('/sitemap.xml', async (c) => {
  const baseUrl = 'https://ngesti-dharma.com';
  const now = new Date().toISOString().split('T')[0];
  
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/</loc>
    <lastmod>${now}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${baseUrl}/about</loc>
    <lastmod>${now}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${baseUrl}/gallery</loc>
    <lastmod>${now}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${baseUrl}/articles</loc>
    <lastmod>${now}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${baseUrl}/contact</loc>
    <lastmod>${now}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.6</priority>
  </url>
</urlset>`;

  return c.text(sitemap, 200, {
    'Content-Type': 'application/xml',
    'Cache-Control': 'public, max-age=86400',
  });
});

app.notFound((c) => c.json({ success: false, error: 'Not Found' }, 404));
app.onError((err, c) => { 
  console.error(`[GLOBAL ERROR]`, err); 
  const message = err instanceof Error ? err.message : 'Internal Server Error';
  return c.json({ success: false, error: message }, 500); 
});

console.log(`Server is running`)

// Export GlobalDurableObject for backward compatibility during migration
// This class handles requests from existing Durable Object stubs
// Data has been migrated to Cloudflare D1 database
export { GlobalDurableObject };

export default { fetch: app.fetch } satisfies ExportedHandler<Env>;