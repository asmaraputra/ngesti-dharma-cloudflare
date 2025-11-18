# Performance Monitoring Runbook

Operational runbook for performance monitoring, troubleshooting, and incident response for Pura Ngesti Dharma.

## 🚨 Incident Response

### Performance Degradation Detected

**Symptoms:**
- Web Vitals scores declining
- User complaints about slow loading
- Lighthouse scores dropping below thresholds
- Increased bounce rates

**Immediate Actions:**

1. **Check Cloudflare Analytics**
   - Review Web Vitals trends (last 24h, 7d, 30d)
   - Identify affected pages/routes
   - Check geographic distribution

2. **Review Recent Deployments**
   ```bash
   git log --oneline -10
   git diff HEAD~1 HEAD -- package.json
   ```
   - Identify recent changes to dependencies
   - Check for new large libraries added
   - Review code changes in hot paths

3. **Run Local Performance Audit**
   ```bash
   bun run build
   bun run perf:all
   ```
   - Compare bundle sizes with baseline
   - Identify large chunks or new assets
   - Check for bundle analysis anomalies

4. **Lighthouse Audit on Production**
   ```bash
   # Install Lighthouse globally if not already
   npm install -g lighthouse
   
   # Run audit on production URL
   lighthouse https://your-production-url.com --output html --output-path ./lighthouse-report.html
   ```

5. **Check Cloudflare Edge Performance**
   - Review cache hit rate
   - Check edge response times
   - Verify asset compression (gzip/brotli)

### Large Bundle Size Detected

**Alert:** Bundle size > 300 KB or increased by > 20%

**Investigation Steps:**

1. **Generate Bundle Analysis**
   ```bash
   bun run build:analyze
   ```
   
2. **Identify Large Modules**
   - Open `dist/client/stats.html`
   - Sort by size (descending)
   - Check for unexpected large dependencies

3. **Common Culprits:**
   - ❌ Moment.js instead of date-fns
   - ❌ Lodash (full) instead of lodash-es
   - ❌ Material-UI icons (all icons imported)
   - ❌ Large animation libraries
   - ❌ Unoptimized images in bundle
   - ❌ Development dependencies in production

4. **Remediation:**
   ```bash
   # Remove large dependency
   bun remove large-library
   
   # Replace with lighter alternative
   bun add lighter-alternative
   
   # Rebuild and verify
   bun run build
   bun run perf:check
   ```

### Poor LCP (> 4.0s)

**Investigation:**

1. **Identify LCP Element**
   - Open Chrome DevTools → Performance
   - Record page load
   - Check "Timings" section for LCP
   - Identify which element is LCP

2. **Common Causes:**
   - Large hero image not optimized
   - Font loading blocking render
   - Render-blocking JavaScript
   - Slow server response (TTFB)
   - Large DOM tree

3. **Solutions:**

   **For Images (Most Common):**
   ```typescript
   // Use OptimizedImage component
   import { OptimizedImage } from '@/components/OptimizedImage';
   
   <OptimizedImage
     src="/hero.jpg"
     alt="Hero"
     priority={true}  // Preload critical images
     width={1920}
     height={1080}
   />
   ```

   **For Fonts:**
   ```html
   <!-- In index.html, add font preload -->
   <link rel="preload" href="/fonts/playfair-display.woff2" as="font" type="font/woff2" crossorigin>
   ```

   **For JavaScript:**
   - Move large components to lazy loading
   - Defer non-critical scripts
   - Reduce initial JavaScript bundle size

### High CLS (> 0.25)

**Investigation:**

1. **Identify Layout Shifts**
   - Chrome DevTools → Performance
   - Enable "Layout Shifts" in Performance settings
   - Record page load
   - Check which elements are shifting

2. **Common Causes:**
   - Images without dimensions
   - Ads/embeds without reserved space
   - Web fonts causing FOIT/FOUT
   - Dynamically injected content
   - Animations/transitions on load

3. **Solutions:**

   **Reserve Space for Images:**
   ```typescript
   // Always specify width and height
   <img 
     src="/image.jpg" 
     width="800" 
     height="600" 
     alt="Description"
   />
   
   // Or use aspect ratio
   <div className="aspect-video">
     <img src="/image.jpg" alt="Description" />
   </div>
   ```

   **Font Loading Strategy:**
   ```css
   /* Use font-display: swap */
   @font-face {
     font-family: 'Playfair Display';
     src: url('/fonts/playfair-display.woff2') format('woff2');
     font-display: swap;
   }
   ```

   **Reserve Space for Dynamic Content:**
   ```typescript
   // Use skeleton loaders
   {isLoading ? (
     <Skeleton className="h-48 w-full" />
   ) : (
     <ActualContent />
   )}
   ```

### High FID/INP (> 300ms)

**Investigation:**

1. **Identify Long Tasks**
   - Chrome DevTools → Performance
   - Look for tasks > 50ms
   - Check main thread activity

2. **Common Causes:**
   - Heavy JavaScript execution on load
   - Large state updates
   - Complex rendering
   - Unoptimized event handlers

3. **Solutions:**

   **Code Splitting:**
   ```typescript
   // Lazy load heavy components
   const HeavyComponent = lazy(() => import('./HeavyComponent'));
   ```

   **Optimize State Updates:**
   ```typescript
   // Use React.memo for expensive components
   const ExpensiveComponent = React.memo(({ data }) => {
     // Complex rendering logic
   });
   
   // Use useMemo for expensive calculations
   const sortedData = useMemo(() => {
     return data.sort((a, b) => a.value - b.value);
   }, [data]);
   ```

   **Defer Non-Critical Work:**
   ```typescript
   // Use requestIdleCallback for non-critical work
   useEffect(() => {
     const handle = requestIdleCallback(() => {
       // Non-critical work
     });
     
     return () => cancelIdleCallback(handle);
   }, []);
   ```

## 🔧 Maintenance Tasks

### Weekly: Performance Review

**Every Monday morning:**

1. **Review Web Vitals Dashboard**
   - Check 7-day trends
   - Identify degrading metrics
   - Compare with previous week

2. **Review Bundle Size Trends**
   ```bash
   # Check current bundle size
   bun run build
   bun run perf:check
   
   # Compare with last week
   git checkout HEAD~7
   bun run build
   bun run perf:check
   git checkout main
   ```

3. **Update Performance Report**
   - Document any significant changes
   - Note optimizations made
   - Plan upcoming improvements

### Monthly: Deep Performance Audit

**First Monday of each month:**

1. **Full Lighthouse Audit**
   ```bash
   # Run on all pages
   bun run perf:lighthouse
   
   # Review reports
   open .lighthouseci/
   ```

2. **Dependency Audit**
   ```bash
   # Check for outdated dependencies
   bun outdated
   
   # Update dependencies
   bun update
   
   # Test and verify
   bun run build
   bun run perf:all
   ```

3. **Bundle Analysis Review**
   ```bash
   bun run build:analyze
   ```
   - Identify opportunities for optimization
   - Check for duplicate dependencies
   - Review chunk splitting strategy

4. **Update Performance Budget**
   - Review if budgets are too tight or too loose
   - Adjust based on actual needs
   - Update `package.json` performanceBudgets

### Quarterly: Performance Strategy Review

**Every 3 months:**

1. **Benchmark Against Competitors**
   - Run Lighthouse on competitor sites
   - Compare Core Web Vitals
   - Identify opportunities

2. **Technology Review**
   - Evaluate new performance tools
   - Consider framework updates
   - Review bundler optimizations

3. **User Experience Analysis**
   - Review user feedback
   - Analyze bounce rates
   - Check conversion metrics

4. **Set Next Quarter Goals**
   - Define performance targets
   - Plan optimization initiatives
   - Allocate resources

## 📊 Monitoring Dashboards

### Cloudflare Analytics Dashboard

**Metrics to Monitor:**

1. **Web Vitals (Real User Monitoring)**
   - LCP (75th percentile): Target < 2.5s
   - FID (75th percentile): Target < 100ms
   - CLS (75th percentile): Target < 0.1

2. **Edge Performance**
   - Cache hit rate: Target > 90%
   - Edge response time: Target < 100ms
   - Origin response time: Target < 500ms

3. **Geographic Distribution**
   - Identify slow regions
   - Consider regional optimizations
   - Review Cloudflare routing

### GitHub Actions Performance Dashboard

**Check CI/CD Results:**

1. **Bundle Size Trend**
   - Review PR comments
   - Compare across branches
   - Track size over time

2. **Lighthouse Scores**
   - Performance score trend
   - Failing assertions
   - Resource size trends

## 🔍 Debugging Tools

### Chrome DevTools

**Performance Panel:**
```
1. Open DevTools (F12)
2. Go to Performance tab
3. Click Record (⚫)
4. Reload page
5. Stop recording
6. Analyze:
   - Main thread activity
   - Long tasks (> 50ms)
   - Layout shifts
   - Network waterfall
```

**Coverage Panel:**
```
1. Open DevTools (F12)
2. Cmd/Ctrl + Shift + P
3. Type "Coverage"
4. Click "Start instrumenting coverage"
5. Reload page
6. Check unused JavaScript/CSS percentage
```

**Lighthouse Panel:**
```
1. Open DevTools (F12)
2. Go to Lighthouse tab
3. Select "Performance" category
4. Click "Analyze page load"
5. Review recommendations
```

### Bundle Analysis Tools

**Rollup Plugin Visualizer:**
```bash
bun run build:analyze
# Opens interactive treemap
```

**VS Code Import Cost Extension:**
```
Extension ID: wix.vscode-import-cost
Shows import size inline in editor
```

### Network Analysis

**Cloudflare Analytics:**
- Edge cache performance
- Bandwidth usage
- Request patterns

**Chrome Network Panel:**
- Waterfall visualization
- Resource timing
- Compression effectiveness

## 📝 Performance Checklist

### Before Every Deployment

- [ ] Run `bun run typecheck` (no errors)
- [ ] Run `bun run lint` (no errors)
- [ ] Run `bun run build` (successful)
- [ ] Run `bun run perf:check` (passes budgets)
- [ ] Review bundle stats (`bun run analyze`)
- [ ] Check CI/CD passes all checks
- [ ] Test on staging environment
- [ ] Verify Core Web Vitals on staging

### After Deployment

- [ ] Monitor Cloudflare Analytics for 1 hour
- [ ] Check for error spikes
- [ ] Verify Web Vitals remain stable
- [ ] Test critical user flows
- [ ] Review edge cache performance

### Monthly Review

- [ ] Run full Lighthouse audit
- [ ] Review 30-day Web Vitals trend
- [ ] Update dependencies
- [ ] Review bundle composition
- [ ] Check for deprecated patterns
- [ ] Update performance budgets if needed
- [ ] Document findings and improvements

## 🎓 Training Resources

### Team Training

**For Developers:**
- [Web Vitals Overview](https://web.dev/vitals/)
- [Optimizing Bundle Size](https://web.dev/reduce-javascript-payloads-with-code-splitting/)
- [Image Optimization](https://web.dev/fast/#optimize-your-images)

**For DevOps:**
- [Cloudflare Workers Performance](https://developers.cloudflare.com/workers/observability/)
- [Lighthouse CI Setup](https://github.com/GoogleChrome/lighthouse-ci/blob/main/docs/getting-started.md)

### Reference Links

- [Chrome DevTools Performance](https://developer.chrome.com/docs/devtools/performance/)
- [Vite Build Optimizations](https://vitejs.dev/guide/build.html)
- [React Performance Optimization](https://react.dev/learn/render-and-commit)

---

**Last Updated**: Phase 4 - Performance Monitoring & Budgets  
**Next Review**: [Schedule quarterly review]  
**Owner**: Performance Engineering Team  
**On-Call**: [Add on-call rotation]
