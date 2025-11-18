# Performance Monitoring Quick Start 🚀

**TL;DR:** Complete performance monitoring system with automated budget enforcement, real user monitoring, and CI/CD integration.

## 🎯 Key Achievements (Phase 4)

### ✅ Performance Budgets Enforced
- **JavaScript**: 250 KB total, 150 KB per chunk
- **CSS**: 50 KB total, 30 KB per file
- **Total Bundle**: 300 KB gzipped
- **Core Web Vitals**: LCP < 2.5s, FID < 100ms, CLS < 0.1

### ✅ Real User Monitoring (RUM)
- Web Vitals tracking in production
- Automatic metric collection and reporting
- Session-based analytics with connection info
- Cloudflare Analytics integration

### ✅ CI/CD Integration
- Automated bundle size checks
- Lighthouse CI performance audits
- PR comments with bundle size reports
- Build fails if budgets exceeded

### ✅ Developer Tools
- Bundle analysis visualization
- Performance check scripts
- Comprehensive documentation
- Operational runbooks

## 🚀 Quick Commands

```bash
# Check bundle size against budgets
bun run perf:check

# Run Lighthouse CI audit
bun run perf:lighthouse

# Run all performance checks (TypeScript, Lint, Bundle)
bun run perf:all

# Build with bundle analysis visualization
bun run build:analyze

# View bundle stats
bun run analyze

# Type checking only
bun run typecheck
```

## 📊 Current Performance Status

### Bundle Size (Phase 3 Results)
```
Total Bundle: 486 KB gzipped
Target: < 300 KB gzipped ⚠️

Breakdown:
├─ vendor-react.js: ~120 KB (React core)
├─ vendor-radix.js: ~80 KB (UI components)
├─ vendor-animation.js: ~60 KB (Framer Motion)
├─ vendor-viz.js: ~50 KB (Charts, Gallery)
├─ vendor-misc.js: ~100 KB (Other deps)
└─ app chunks: ~76 KB (App code)
```

**Status**: ⚠️ Exceeds budget by 186 KB (62%)

### Core Web Vitals Targets
| Metric | Target | Status |
|--------|--------|--------|
| LCP | < 2.5s | 🎯 Monitor in prod |
| FID | < 100ms | 🎯 Monitor in prod |
| CLS | < 0.1 | 🎯 Monitor in prod |
| FCP | < 1.8s | 🎯 Monitor in prod |
| TTFB | < 800ms | 🎯 Monitor in prod |

## 🔧 Setup Instructions

### 1. Install Dependencies

```bash
bun install
```

**New dependencies added:**
- `web-vitals@^4.2.4` - Core Web Vitals tracking
- `@lhci/cli@^0.15.1` - Lighthouse CI

### 2. Configure GitHub Actions

The performance workflow is automatically enabled in `.github/workflows/performance.yml`

**Triggers:**
- Push to `main` or `develop` branches
- Pull requests to `main` or `develop` branches

**Optional:** Add LHCI GitHub App token for enhanced reporting:
```bash
# In GitHub repository settings → Secrets
LHCI_GITHUB_APP_TOKEN=your_token_here
```

### 3. Test Locally

```bash
# Build production bundle
bun run build

# Check performance
bun run perf:check

# View bundle analysis
bun run analyze
```

### 4. Deploy with Confidence

```bash
# All checks must pass
bun run perf:all

# If all green, deploy
bun run deploy
```

## 📈 Monitoring in Production

### Web Vitals Tracking

Web Vitals are automatically tracked in production:

1. **Collection**: Metrics collected on every page view
2. **Batching**: Sent in batches (5 metrics or 5 seconds)
3. **Endpoint**: `POST /api/analytics/web-vitals`
4. **Storage**: Logged to Cloudflare Workers (for now)

**Check logs:**
```bash
wrangler tail
```

Look for:
- `[WEB VITALS]` - Metric submissions
- `[WEB VITALS WARNING]` - Poor performance detected

### Cloudflare Analytics

1. Go to Cloudflare Dashboard
2. Select your Workers project
3. Navigate to Analytics tab
4. Review:
   - Request volume
   - Edge response times
   - Error rates
   - Geographic distribution

### Bundle Analysis

View interactive bundle composition:

```bash
bun run build:analyze
```

Opens `dist/client/stats.html` with:
- Treemap visualization
- Chunk size breakdown
- Module dependencies
- Compression effectiveness

## 🚨 Alert Conditions

### CI/CD Will FAIL If:

- ❌ Bundle size > 300 KB (gzipped)
- ❌ JavaScript > 250 KB
- ❌ CSS > 50 KB
- ❌ Lighthouse Performance score < 85
- ❌ TypeScript compilation errors
- ❌ ESLint errors

### CI/CD Will WARN If:

- ⚠️ Bundle size > 270 KB (90% of budget)
- ⚠️ Large chunks > 150 KB
- ⚠️ Large images > 200 KB
- ⚠️ Lighthouse Performance score < 90

## 🎯 Next Steps (Phase 5 Recommendations)

### Immediate (High Priority)

1. **Reduce Bundle Size by 186 KB**
   - Dynamic imports for heavy libraries
   - Component-level code splitting
   - Remove unused dependencies

2. **Implement Service Worker**
   - Cache static assets
   - Offline support
   - Background sync

3. **Font Optimization**
   - Subset fonts (only used characters)
   - Use `font-display: swap`
   - Preload critical fonts

### Short-term (Medium Priority)

4. **CSS Optimization**
   - Critical CSS inline
   - Defer non-critical CSS
   - Remove unused Tailwind classes

5. **Image Optimization**
   - Implement responsive images
   - Use WebP format exclusively
   - Lazy load below-the-fold images

6. **Route-Based Preloading**
   - Preload next page on hover
   - Prefetch critical routes
   - Smart predictions based on user behavior

### Long-term (Nice to Have)

7. **Advanced Monitoring**
   - Durable Objects for metric storage
   - Daily performance reports
   - Automated alerts (Slack/email)
   - Performance dashboards

8. **Progressive Enhancement**
   - Progressive Web App (PWA)
   - App Shell pattern
   - Skeleton screens
   - Optimistic UI updates

9. **Edge Computing**
   - Server-Side Rendering (SSR) on edge
   - Edge API caching
   - Geographic optimization

## 📚 Documentation

### Core Documentation
- **[PERFORMANCE_MONITORING.md](./PERFORMANCE_MONITORING.md)** - Complete guide to performance monitoring system
- **[PERFORMANCE_RUNBOOK.md](./PERFORMANCE_RUNBOOK.md)** - Operational runbook for troubleshooting and maintenance

### Key Concepts

**Performance Budgets:**
- Defined in `package.json` → `performanceBudgets`
- Enforced by `scripts/check-bundle-size.js`
- Validated in CI/CD pipeline

**Lighthouse CI:**
- Configured in `lighthouserc.json`
- Runs on multiple pages
- Enforces performance score > 90

**Web Vitals:**
- Implemented in `src/lib/web-vitals.ts`
- Initialized in `src/main.tsx`
- Reported to `worker/index.ts` → `/api/analytics/web-vitals`

## 🔗 Quick Links

### Scripts
- `scripts/check-bundle-size.js` - Bundle size validator
- `scripts/performance-check.sh` - Comprehensive performance checks

### Configs
- `package.json` - Performance budgets, scripts, dependencies
- `lighthouserc.json` - Lighthouse CI configuration
- `vite.config.ts` - Build optimization settings
- `.github/workflows/performance.yml` - CI/CD performance pipeline

### Components
- `src/lib/web-vitals.ts` - Web Vitals tracking
- `worker/index.ts` - Analytics endpoint

## 💡 Pro Tips

1. **Check bundle size before committing:**
   ```bash
   git add .
   bun run perf:check
   git commit -m "feat: your changes"
   ```

2. **Review bundle analysis regularly:**
   ```bash
   bun run build:analyze
   ```
   Look for:
   - Duplicate dependencies
   - Unexpectedly large modules
   - Poorly split chunks

3. **Monitor Web Vitals in production:**
   ```bash
   wrangler tail --format pretty
   ```
   Watch for `[WEB VITALS WARNING]` messages

4. **Use PR comments for budget tracking:**
   - Every PR automatically gets bundle size report
   - Compare before/after
   - Reject PRs that significantly increase bundle

5. **Test on real devices:**
   - Use Chrome DevTools device emulation
   - Test on actual mobile devices
   - Consider slow 3G network simulation

## 🆘 Getting Help

### Common Issues

**Q: Bundle size check fails but build succeeds?**
A: Run `bun run build` first, then `bun run perf:check`

**Q: Lighthouse CI fails locally?**
A: Ensure preview server is running. Lighthouse CI starts it automatically.

**Q: Web Vitals not being tracked?**
A: Check browser console for errors. Web Vitals only run in production (not dev mode).

**Q: GitHub Actions workflow not running?**
A: Check workflow file permissions and branch protection rules.

### Need More Help?

- Review [PERFORMANCE_MONITORING.md](./PERFORMANCE_MONITORING.md) for detailed explanations
- Check [PERFORMANCE_RUNBOOK.md](./PERFORMANCE_RUNBOOK.md) for troubleshooting steps
- Consult [Web Vitals documentation](https://web.dev/vitals/)

---

**Phase**: 4 - Performance Monitoring & Budgets ✅  
**Status**: Complete  
**Next**: Phase 5 - Advanced Optimization (Bundle Size Reduction)  
**Updated**: 2025-11-18
