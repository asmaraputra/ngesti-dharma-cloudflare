# Cloudflare Caching Strategy for Dharma Sanctuary

## Overview
This document outlines the comprehensive caching strategy implemented for the Pura Ngesti Dharma website deployed on Cloudflare Workers. The strategy optimizes performance while ensuring fresh content delivery and proper security.

## Table of Contents
1. [Architecture](#architecture)
2. [Caching Tiers](#caching-tiers)
3. [Cache Control Headers](#cache-control-headers)
4. [Security Headers](#security-headers)
5. [CORS Configuration](#cors-configuration)
6. [Monitoring & Analytics](#monitoring--analytics)
7. [Deployment Checklist](#deployment-checklist)
8. [Performance Targets](#performance-targets)

---

## Architecture

### Cloudflare Workers + Assets
- **Frontend**: React + Vite (SPA) served as static assets
- **Backend**: Hono API on Cloudflare Workers
- **CDN**: Cloudflare's global edge network (300+ data centers)
- **Caching**: Three-tier caching strategy (Browser → Edge → Origin)

### Request Flow
```
User Browser
    ↓
Browser Cache (Cache-Control: max-age)
    ↓
Cloudflare Edge Cache (Cloudflare CDN)
    ↓
Cloudflare Workers (API routes)
    ↓
Durable Objects (State/Database)
```

---

## Caching Tiers

### 1. Browser Cache (Client-Side)
Controlled by `Cache-Control` headers from `public/_headers` file.

### 2. Edge Cache (Cloudflare CDN)
Automatic caching based on:
- HTTP status codes (200, 301, 302, 404)
- Content types (static assets auto-cached)
- Cache-Control headers from origin

### 3. Worker Cache (Optional)
Using Hono's `cache()` middleware for specific API endpoints.

---

## Cache Control Headers

### Immutable Assets (1 Year Cache)
**Files**: `assets/*.js`, `assets/*.css`, `assets/*.woff2`

**Strategy**: These files have content hashes in filenames (e.g., `main.a1b2c3d4.js`), making them immutable.

```
Cache-Control: public, max-age=31536000, immutable
```

**Breakdown**:
- `public`: Can be cached by any cache (browser, CDN, proxy)
- `max-age=31536000`: Cache for 365 days (1 year)
- `immutable`: Tells browsers this file will never change
- **Expected Hit Ratio**: >95%

**Benefit**: Eliminates revalidation requests, reduces server load

---

### Images (30 Days Cache with Stale-While-Revalidate)
**Files**: `assets/*.{jpg,jpeg,png,webp,svg,gif}`

**Strategy**: Balance between freshness and performance for gallery/hero images.

```
Cache-Control: public, max-age=2592000, stale-while-revalidate=86400
```

**Breakdown**:
- `max-age=2592000`: Cache for 30 days
- `stale-while-revalidate=86400`: Serve stale content for 24 hours while revalidating in background
- **Expected Hit Ratio**: >85%

**Benefit**: Fast image loading with eventual consistency

---

### HTML Pages (24 Hours with Revalidation)
**Files**: `*.html`

**Strategy**: Allow quick content updates while maintaining edge caching.

```
Cache-Control: public, max-age=86400, must-revalidate
```

**Breakdown**:
- `max-age=86400`: Cache for 24 hours
- `must-revalidate`: Must check with server before serving stale content
- **Expected Hit Ratio**: >70%

**Special Case - index.html**:
```
Cache-Control: public, max-age=3600, must-revalidate
```
- Shorter cache (1 hour) for faster SPA updates

---

### API Routes (No Cache)
**Routes**: `/api/*`

**Strategy**: Dynamic data should not be cached by default. Individual endpoints can opt-in.

```
Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate
```

**Breakdown**:
- `no-store`: Don't store response in any cache
- `no-cache`: Must revalidate with server before using cached version
- `must-revalidate`: Must not serve stale content
- `proxy-revalidate`: Same as must-revalidate but only for shared caches

**Exception - Health Check**:
```
Cache-Control: public, max-age=300
```
- 5-minute cache for health check endpoint (reduces server load)

---

### Service Workers (Always Fresh)
**Files**: `sw.js`, `service-worker.js`

```
Cache-Control: no-cache, no-store, must-revalidate
```

**Reason**: Service workers must always be fresh to enable updates.

---

### Manifest & Favicons (7 Days Cache)
**Files**: `manifest.json`, `favicon.ico`, `*.ico`

```
Cache-Control: public, max-age=604800
```

**Reason**: Low change frequency, 7-day cache balances freshness and performance.

---

## Security Headers

All responses include security headers to protect against common vulnerabilities.

### Content Security Policy (CSP)
**Applied to**: `index.html`

```
Content-Security-Policy: default-src 'self'; 
  script-src 'self' 'unsafe-inline' 'unsafe-eval'; 
  style-src 'self' 'unsafe-inline'; 
  img-src 'self' data: https:; 
  font-src 'self' data:; 
  connect-src 'self' https:; 
  frame-ancestors 'self'
```

**Purpose**: Restrict resource loading to prevent XSS attacks.

**Note**: `unsafe-inline` and `unsafe-eval` required for React + Vite development mode. Consider using nonce-based CSP in production.

---

### X-Content-Type-Options
```
X-Content-Type-Options: nosniff
```
**Purpose**: Prevent MIME type sniffing attacks.

---

### X-Frame-Options
```
X-Frame-Options: SAMEORIGIN
```
**Purpose**: Prevent clickjacking by disallowing iframe embedding from other domains.

**Exception**: API routes use `X-Frame-Options: DENY` (no iframe allowed).

---

### X-XSS-Protection
```
X-XSS-Protection: 1; mode=block
```
**Purpose**: Enable browser's XSS filter (legacy browsers).

---

### Referrer-Policy
```
Referrer-Policy: strict-origin-when-cross-origin
```
**Purpose**: Control referrer information sent in requests.

---

### Permissions-Policy
```
Permissions-Policy: geolocation=(), microphone=(), camera=()
```
**Purpose**: Disable unused browser features to reduce attack surface.

---

## CORS Configuration

### Previous (Insecure)
```javascript
cors({ origin: '*' })
```
**Issue**: Allows any domain to access API, potential security risk.

---

### Current (Secure)
```javascript
cors({ 
  origin: (origin) => {
    // Allow no origin (mobile apps, Postman)
    if (!origin) return null;
    
    // Check allowed origins list
    if (allowedOrigins.includes(origin)) return origin;
    
    // Allow localhost in development
    if (origin.startsWith('http://localhost:') || 
        origin.startsWith('http://127.0.0.1:')) {
      return origin;
    }
    
    // Deny all others
    return null;
  },
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
  maxAge: 86400, // 24 hours
  credentials: false,
})
```

**Allowed Origins**:
- `http://localhost:3000` (dev server)
- `http://localhost:4173` (preview server)
- `https://dharma-sanctuary-jl1hzkvwnwxsiyu3dmgkv.workers.dev` (production)
- Add custom domain when available

**Configuration**:
- `maxAge: 86400`: Cache CORS preflight requests for 24 hours
- `credentials: false`: No cookies/auth credentials (simple requests only)

---

## Monitoring & Analytics

### Cloudflare Analytics Engine
**Enabled in**: `wrangler.jsonc` → `observability.enabled: true`

**Metrics to Track**:
1. **Cache Hit Ratio** (Target: >80%)
   - Total Requests / Cached Requests
   - Monitor per asset type (JS, CSS, images)

2. **Edge Response Time** (Target: <100ms)
   - Time to first byte (TTFB) at edge
   - Monitor globally across regions

3. **Origin Response Time** (Target: <500ms)
   - Worker execution time
   - Durable Object query time

4. **Error Rate** (Target: <0.1%)
   - 4xx errors (client errors)
   - 5xx errors (server errors)

5. **Bandwidth Usage**
   - Total bytes served
   - Bytes from cache vs. origin

### Core Web Vitals (Performance Metrics)
Monitor these via Cloudflare Web Analytics or Google Lighthouse:

1. **LCP (Largest Contentful Paint)** - Target: <2.5s
   - Measures loading performance
   - Optimized by: Image caching, code splitting

2. **FID (First Input Delay)** - Target: <100ms
   - Measures interactivity
   - Optimized by: Code splitting, lazy loading

3. **CLS (Cumulative Layout Shift)** - Target: <0.1
   - Measures visual stability
   - Optimized by: Image dimensions, font loading

### Monitoring Setup
1. **Cloudflare Dashboard**:
   - Navigate to: Workers & Pages → Your Worker → Analytics
   - Enable: Web Analytics (add beacon to `index.html`)

2. **Custom Logging** (via Pino):
   - Already configured in worker
   - Logs sent to Cloudflare logs (enable Logpush for storage)

3. **Alerts** (via Cloudflare):
   - Set up alerts for:
     - Cache hit ratio drops below 70%
     - Error rate exceeds 1%
     - Response time exceeds 1s

---

## Deployment Checklist

### Pre-Deployment
- [ ] Run `bun build` to ensure build succeeds
- [ ] Verify `dist/client/assets/` contains hashed filenames
- [ ] Check `dist/client/_headers` exists and is correct
- [ ] Check `dist/client/_redirects` exists and is correct
- [ ] Run `bun lint` to ensure no errors
- [ ] Test locally with `bun preview`

### Deployment
- [ ] Run `bun deploy` (builds + deploys to Cloudflare)
- [ ] Verify deployment success in Cloudflare dashboard
- [ ] Test production URL (workers.dev domain)
- [ ] Check browser DevTools → Network tab for:
  - [ ] JS/CSS files have `Cache-Control: immutable`
  - [ ] Images have `Cache-Control: max-age=2592000`
  - [ ] HTML has `Cache-Control: max-age=86400`
  - [ ] API routes have `Cache-Control: no-store`

### Post-Deployment
- [ ] Monitor Cloudflare Analytics for 24 hours
- [ ] Check cache hit ratio (target: >80%)
- [ ] Run Lighthouse audit (target: 90+ performance score)
- [ ] Test from multiple geographic locations
- [ ] Monitor error logs for any issues

### Custom Domain Setup (Optional)
- [ ] Add custom domain in Cloudflare Workers settings
- [ ] Update DNS records (CNAME to workers.dev)
- [ ] Add custom domain to `allowedOrigins` in `worker/index.ts`
- [ ] Update CORS configuration
- [ ] Test with custom domain

---

## Performance Targets

### Caching Targets
| Asset Type | Cache Duration | Target Hit Ratio |
|------------|----------------|------------------|
| JS/CSS (hashed) | 1 year | >95% |
| Images | 30 days | >85% |
| HTML | 24 hours | >70% |
| API (health check) | 5 minutes | >90% |
| API (dynamic) | No cache | N/A |
| **Overall** | - | **>80%** |

### Performance Targets
| Metric | Target | Measurement |
|--------|--------|-------------|
| TTFB (Edge) | <100ms | Cloudflare Analytics |
| TTFB (Origin) | <500ms | Cloudflare Analytics |
| LCP | <2.5s | Lighthouse |
| FID | <100ms | Lighthouse |
| CLS | <0.1 | Lighthouse |
| Lighthouse Score | >90 | Lighthouse |
| Bandwidth Savings | >70% | Cloudflare Analytics |

### Expected Performance Improvements
Based on 86% bundle size reduction + caching strategy:

| Metric | Before | After | Improvement |
|--------|--------|-------|-------------|
| Initial Load Time | ~8s | ~2s | **75%** |
| Repeat Visit Load | ~6s | ~0.5s | **92%** |
| Bandwidth per Visit | 2MB | 0.3MB | **85%** |
| Server Requests | 100% | <20% | **80%** |
| Monthly Bandwidth | 10GB | 2GB | **80%** |

---

## Troubleshooting

### Issue: Cache Hit Ratio Too Low (<60%)
**Causes**:
- Incorrect Cache-Control headers
- Query parameters in URLs (cache busting)
- Vary header differences

**Solutions**:
- Verify `_headers` file is deployed (check `dist/client/_headers`)
- Remove unnecessary query parameters
- Check Cloudflare cache settings in dashboard

---

### Issue: Stale Content Served
**Causes**:
- Long max-age values
- Browser cache not cleared
- CDN cache not purged

**Solutions**:
- Reduce max-age for HTML files
- Use `must-revalidate` directive
- Purge Cloudflare cache via dashboard or API

---

### Issue: CORS Errors
**Causes**:
- Origin not in `allowedOrigins` list
- Credentials sent without `credentials: true`
- Missing preflight response headers

**Solutions**:
- Add origin to `allowedOrigins` in `worker/index.ts`
- Check browser DevTools → Network → Preflight request
- Verify CORS middleware is applied to `/api/*` routes

---

### Issue: Security Headers Not Applied
**Causes**:
- `_headers` file not deployed
- Worker response overriding headers
- Wrong header syntax

**Solutions**:
- Verify `public/_headers` is copied to `dist/client/_headers`
- Check Cloudflare Workers Assets processes `_headers`
- Test headers with `curl -I <url>`

---

## Best Practices Summary

1. **Use Content Hashing**: Vite automatically hashes JS/CSS files → enable long cache
2. **Immutable Assets**: Add `immutable` directive to hashed assets
3. **Stale-While-Revalidate**: Use for images to balance freshness and speed
4. **API Caching**: Default to no-cache, opt-in per endpoint
5. **Security Headers**: Always include CSP, X-Frame-Options, nosniff
6. **CORS**: Never use wildcard (`*`) in production
7. **Monitor**: Track cache hit ratio and Core Web Vitals
8. **Purge Cache**: Use Cloudflare API to purge after deployments if needed

---

## Additional Resources

- [Cloudflare Cache Documentation](https://developers.cloudflare.com/cache/)
- [Cloudflare Workers Assets](https://developers.cloudflare.com/workers/static-assets/)
- [HTTP Caching Best Practices](https://web.dev/http-cache/)
- [Security Headers Guide](https://securityheaders.com/)
- [Core Web Vitals](https://web.dev/vitals/)

---

**Last Updated**: 2025-11-18
**Version**: 1.0.0
**Maintained By**: DevOps Team
