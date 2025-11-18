# Performance Monitoring & Budget Enforcement

Comprehensive performance monitoring system for Pura Ngesti Dharma with automated budget enforcement, real user monitoring (RUM), and continuous integration checks.

## 📊 Performance Budgets

Performance budgets are defined in `package.json` under the `performanceBudgets` section:

### Bundle Size Budgets

| Asset Type | Budget | Warning Threshold |
|-----------|--------|-------------------|
| JavaScript (Total) | 250 KB | 225 KB (90%) |
| JavaScript (Per Chunk) | 150 KB | 135 KB (90%) |
| CSS (Total) | 50 KB | 45 KB (90%) |
| CSS (Per File) | 30 KB | 27 KB (90%) |
| Images (Total) | 500 KB | 450 KB (90%) |
| Images (Per Image) | 200 KB | 180 KB (90%) |
| Fonts (Total) | 100 KB | 90 KB (90%) |
| **Total Bundle (gzipped)** | **300 KB** | **270 KB (90%)** |

### Core Web Vitals Targets

| Metric | Good | Needs Improvement | Poor | Description |
|--------|------|-------------------|------|-------------|
| **LCP** | < 2.5s | 2.5s - 4.0s | > 4.0s | Largest Contentful Paint |
| **FID** | < 100ms | 100ms - 300ms | > 300ms | First Input Delay |
| **CLS** | < 0.1 | 0.1 - 0.25 | > 0.25 | Cumulative Layout Shift |
| **FCP** | < 1.8s | 1.8s - 3.0s | > 3.0s | First Contentful Paint |
| **TTFB** | < 800ms | 800ms - 1.8s | > 1.8s | Time to First Byte |
| **INP** | < 200ms | 200ms - 500ms | > 500ms | Interaction to Next Paint |

## 🚀 Quick Start

### Check Bundle Size

```bash
# Run bundle size check
bun run perf:check

# Build with bundle analysis
bun run build:analyze

# View bundle stats
bun run analyze
```

### Run Lighthouse CI

```bash
# Run full Lighthouse audit
bun run perf:lighthouse
```

### Run All Performance Checks

```bash
# Comprehensive performance check (TypeScript, Lint, Bundle Size)
bun run perf:all
```

## 🔍 Real User Monitoring (RUM)

### Web Vitals Tracking

Web Vitals are automatically tracked in production using the `web-vitals` library. Metrics are collected and sent to Cloudflare Analytics.

**Implementation:**
- Location: `src/lib/web-vitals.ts`
- Initialized: `src/main.tsx` (production only)
- Endpoint: `POST /api/analytics/web-vitals`

**Metrics Tracked:**
- LCP (Largest Contentful Paint)
- FID (First Input Delay)
- CLS (Cumulative Layout Shift)
- FCP (First Contentful Paint)
- TTFB (Time to First Byte)
- INP (Interaction to Next Paint)

**Data Collection:**
- Metrics are batched (max 5 metrics or 5 seconds)
- Sent with `keepalive` flag to ensure delivery
- Includes connection info (effective type, downlink, RTT)
- Session-based tracking with unique session IDs

### Custom Metric Reporting

You can report custom performance metrics:

```typescript
import { reportCustomMetric } from '@/lib/web-vitals';

// Report custom timing
reportCustomMetric('api-fetch-time', 250, {
  rating: 'good',
  id: 'custom-metric-id',
});
```

## 🤖 CI/CD Integration

### GitHub Actions Workflow

Performance checks run automatically on:
- Push to `main` or `develop` branches
- Pull requests to `main` or `develop` branches

**Workflow: `.github/workflows/performance.yml`**

#### Jobs:

1. **Performance Budget & Bundle Size**
   - TypeScript type checking
   - ESLint linting
   - Production build
   - Bundle size verification
   - Bundle stats upload (retained 30 days)
   - PR comment with bundle size report

2. **Lighthouse CI Audit**
   - Full Lighthouse audit on multiple pages
   - Performance score must be > 90
   - Core Web Vitals enforcement
   - Results uploaded to temporary public storage

### Build Failure Conditions

CI/CD will **FAIL** if:
- ❌ Bundle size exceeds 300 KB (gzipped)
- ❌ JavaScript exceeds 250 KB
- ❌ CSS exceeds 50 KB
- ❌ Lighthouse Performance score < 85
- ❌ TypeScript compilation errors
- ❌ ESLint errors

CI/CD will **WARN** if:
- ⚠️ Bundle size exceeds 90% of budget (270 KB)
- ⚠️ Large chunks detected (> 150 KB)
- ⚠️ Large images detected (> 200 KB)
- ⚠️ Lighthouse Performance score < 90

## 📈 Monitoring Dashboard

### Cloudflare Analytics

Web Vitals data is sent to Cloudflare Workers and logged for analysis. In production, this data should be:

1. **Stored in Durable Objects** for long-term retention
2. **Aggregated daily** for trend analysis
3. **Visualized** in Cloudflare Analytics dashboard
4. **Alerted** on anomalies (e.g., LCP > 4s for > 10% of users)

### Bundle Analysis

View detailed bundle composition:

```bash
bun run build:analyze
```

This generates `dist/client/stats.html` with:
- Interactive treemap of bundle composition
- Chunk size breakdown
- Module dependencies
- Gzipped and Brotli sizes

## 🔧 Configuration Files

### `lighthouserc.json`

Lighthouse CI configuration with performance assertions:

```json
{
  "ci": {
    "collect": {
      "numberOfRuns": 3,
      "url": ["/", "/about", "/gallery", "/blog"]
    },
    "assert": {
      "assertions": {
        "categories:performance": ["error", {"minScore": 0.9}],
        "largest-contentful-paint": ["error", {"maxNumericValue": 2500}],
        "cumulative-layout-shift": ["error", {"maxNumericValue": 0.1}]
      }
    }
  }
}
```

### `vite.config.ts`

Build configuration with performance optimizations:

- **Terser minification** with console preservation
- **Manual chunk splitting** (React, Radix UI, Animation, Viz, Misc)
- **Aggressive tree-shaking** enabled
- **Bundle visualizer** integrated
- **Chunk size warning** at 600 KB

## 📝 Scripts Reference

### Performance Scripts

| Script | Command | Description |
|--------|---------|-------------|
| `perf:check` | `node scripts/check-bundle-size.js` | Check bundle against performance budgets |
| `perf:lighthouse` | `lhci autorun` | Run Lighthouse CI audit |
| `perf:all` | `bash scripts/performance-check.sh` | Run comprehensive performance checks |
| `build:analyze` | `vite build && start dist/stats.html` | Build and open bundle analysis |
| `typecheck` | `tsc --noEmit` | TypeScript type checking |

### Performance Check Script

`scripts/performance-check.sh` runs:

1. ✅ Build existence check
2. ✅ Bundle size analysis
3. ✅ TypeScript compilation
4. ✅ ESLint linting
5. ⚠️ Source map detection
6. ⚠️ Console log scanning
7. 📊 Bundle analysis report generation

## 🎯 Optimization Strategies

### Current Optimizations (Phase 3 Complete)

- ✅ **Code Splitting**: Vendor chunks separated (React, Radix, Animation, Viz)
- ✅ **Lazy Loading**: All pages lazy-loaded with Suspense
- ✅ **Image Optimization**: WebP format, lazy loading, responsive images
- ✅ **Tree Shaking**: Aggressive unused code elimination
- ✅ **Minification**: Terser with optimal settings

### Bundle Size Breakdown (Current)

```
Total Bundle: 486 KB gzipped (target: < 300 KB)
├─ vendor-react.js: ~120 KB (React, React DOM, React Router)
├─ vendor-radix.js: ~80 KB (Radix UI components)
├─ vendor-animation.js: ~60 KB (Framer Motion)
├─ vendor-viz.js: ~50 KB (Recharts, Photo Album, Lightbox)
├─ vendor-misc.js: ~100 KB (Other dependencies)
└─ app chunks: ~76 KB (Application code)
```

### Recommended Next Steps

1. **Dynamic Imports**: Convert heavy libraries to dynamic imports
2. **Component-Level Code Splitting**: Split large page components
3. **Route-Based Preloading**: Preload critical routes on hover
4. **Font Optimization**: Subset fonts, use font-display: swap
5. **CSS Optimization**: Critical CSS inline, defer non-critical
6. **Service Worker**: Cache static assets aggressively

## 📊 Reporting & Alerts

### Daily Performance Report (Recommended)

Setup daily Cloudflare Workers Cron job:

```typescript
export default {
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext) {
    // Aggregate Web Vitals from last 24 hours
    // Send email/Slack notification with:
    // - Average LCP, FID, CLS
    // - 75th percentile scores
    // - Pages with poor performance
    // - Recommendations
  }
}
```

### Alert Thresholds (Recommended)

Set up alerts for:

| Condition | Threshold | Action |
|-----------|-----------|--------|
| LCP (75th percentile) | > 3.0s | Warning |
| LCP (75th percentile) | > 4.0s | Critical |
| FID (75th percentile) | > 200ms | Warning |
| FID (75th percentile) | > 300ms | Critical |
| CLS (75th percentile) | > 0.15 | Warning |
| CLS (75th percentile) | > 0.25 | Critical |
| Bundle size increase | > 10% | Warning |
| Bundle size increase | > 20% | Critical |

### Monitoring Frequency

- **Real-time**: Web Vitals collected on every page view
- **Hourly**: Aggregate metrics for trend analysis
- **Daily**: Performance report with recommendations
- **Weekly**: Deep dive into performance patterns
- **Monthly**: Performance budget review and adjustment

## 🎓 Best Practices

### Development

1. **Check bundle size** before committing large changes
2. **Run `bun run perf:all`** before creating PR
3. **Review bundle analysis** for unexpected dependencies
4. **Monitor Core Web Vitals** in production

### Deployment

1. **CI/CD must pass** all performance checks
2. **Review PR comments** for bundle size changes
3. **Monitor metrics** after deployment
4. **Rollback immediately** if metrics degrade significantly

### Maintenance

1. **Review budgets quarterly** and adjust based on actual needs
2. **Update dependencies** regularly to get performance improvements
3. **Audit unused code** and remove dead code paths
4. **Profile production** with Chrome DevTools or Lighthouse

## 🔗 Resources

- [Web Vitals](https://web.dev/vitals/)
- [Lighthouse CI](https://github.com/GoogleChrome/lighthouse-ci)
- [Cloudflare Workers Analytics](https://developers.cloudflare.com/workers/observability/analytics/)
- [Vite Build Optimizations](https://vitejs.dev/guide/build.html)
- [Bundle Analysis Guide](https://github.com/btd/rollup-plugin-visualizer)

---

**Last Updated**: Phase 4 - Performance Monitoring & Budgets  
**Next Phase**: Phase 5 - Advanced Optimization Techniques
