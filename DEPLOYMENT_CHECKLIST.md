# Cloudflare Deployment & Performance Optimization Checklist

## Pre-Deployment Verification

### Build Configuration
- [x] Vite configured with content hashing for assets
- [x] Terser minification enabled
- [x] Code splitting strategy implemented (vendor chunks separated)
- [x] Bundle size optimization completed (86% reduction achieved)
- [x] Source maps disabled for production (`sourcemap: false`)

### Caching Configuration
- [x] `public/_headers` file created with Cache-Control headers
- [x] `public/_redirects` file created for SPA routing
- [x] `wrangler.jsonc` updated with observability settings
- [x] Worker middleware for cache headers implemented
- [x] CORS configuration fixed (no wildcard in production)

### Security Configuration
- [x] CSP (Content Security Policy) headers configured
- [x] X-Frame-Options set to SAMEORIGIN/DENY
- [x] X-Content-Type-Options: nosniff enabled
- [x] Referrer-Policy configured
- [x] Permissions-Policy configured (disable unused features)

---

## Build & Test Locally

### Step 1: Clean Build
```bash
# Remove previous builds
rm -rf dist/

# Run production build
bun build
```

**Verify**:
- [ ] Build completes without errors
- [ ] `dist/client/` directory created
- [ ] `dist/client/assets/` contains hashed JS/CSS files (e.g., `main.a1b2c3d4.js`)
- [ ] `dist/client/_headers` exists
- [ ] `dist/client/_redirects` exists
- [ ] `dist/client/index.html` exists

### Step 2: Inspect Build Output
```bash
# Check bundle sizes
ls -lh dist/client/assets/

# View bundle analysis
bun run analyze
# Or open: dist/client/stats.html
```

**Verify**:
- [ ] Main bundle < 200 KB (gzipped)
- [ ] Vendor chunks separated correctly
- [ ] No unexpected large dependencies
- [ ] Tree-shaking worked (no dead code)

### Step 3: Test Locally
```bash
# Preview production build
bun preview
```

**Open**: http://localhost:4173

**Verify**:
- [ ] All pages load correctly
- [ ] React Router navigation works
- [ ] API calls work (/api/health)
- [ ] Images load properly
- [ ] No console errors
- [ ] Check Network tab for cache headers (won't work locally, but verify structure)

---

## Deployment to Cloudflare

### Step 1: Pre-Deploy Checks
```bash
# Ensure wrangler is authenticated
wrangler whoami

# Lint code
bun lint

# Type check (if applicable)
# bun run typecheck
```

**Verify**:
- [ ] No linting errors
- [ ] No TypeScript errors
- [ ] Wrangler authenticated with correct account

### Step 2: Deploy
```bash
# Build and deploy to Cloudflare Workers
bun deploy
```

**Verify**:
- [ ] Deployment succeeds
- [ ] Output shows workers.dev URL
- [ ] No error messages in deployment logs

### Step 3: Verify Deployment
**Open**: https://dharma-sanctuary-jl1hzkvwnwxsiyu3dmgkv.workers.dev

**Verify Basic Functionality**:
- [ ] Homepage loads
- [ ] Navigation between pages works
- [ ] Images display correctly
- [ ] API health check works: `https://<your-url>/api/health`
- [ ] No console errors in browser DevTools

---

## Cache Headers Verification

### Test Static Assets (JS/CSS)
```bash
# Check JS file cache headers
curl -I https://<your-url>/assets/index-<hash>.js
```

**Expected Headers**:
```
Cache-Control: public, max-age=31536000, immutable
X-Content-Type-Options: nosniff
Access-Control-Allow-Origin: *
```

**Verify**:
- [ ] `Cache-Control` includes `immutable`
- [ ] `max-age=31536000` (1 year)
- [ ] `X-Content-Type-Options: nosniff` present

### Test Images
```bash
# Check image cache headers
curl -I https://<your-url>/assets/<image-filename>.jpg
```

**Expected Headers**:
```
Cache-Control: public, max-age=2592000, stale-while-revalidate=86400
X-Content-Type-Options: nosniff
```

**Verify**:
- [ ] `max-age=2592000` (30 days)
- [ ] `stale-while-revalidate=86400` (24 hours)

### Test HTML
```bash
# Check HTML cache headers
curl -I https://<your-url>/
```

**Expected Headers**:
```
Cache-Control: public, max-age=3600, must-revalidate
X-Frame-Options: SAMEORIGIN
Content-Security-Policy: (should be present)
```

**Verify**:
- [ ] `max-age=3600` (1 hour for index.html)
- [ ] Security headers present (CSP, X-Frame-Options, etc.)

### Test API Routes
```bash
# Check API cache headers
curl -I https://<your-url>/api/health
```

**Expected Headers**:
```
Cache-Control: public, max-age=300
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
```

**Verify**:
- [ ] Health check has 5-minute cache
- [ ] Other API routes have `no-store, no-cache`

---

## Browser Testing

### Step 1: Fresh Visit (Cold Cache)
1. Open browser in Incognito/Private mode
2. Open DevTools → Network tab
3. Visit: https://<your-url>
4. Observe requests

**Verify**:
- [ ] All assets load successfully (200 status)
- [ ] `cf-cache-status: MISS` on first request (normal)
- [ ] Security headers present in response

### Step 2: Repeat Visit (Warm Cache)
1. Refresh the page (F5 or Cmd+R)
2. Observe Network tab

**Verify**:
- [ ] Most assets serve from cache (gray text "from disk cache")
- [ ] `cf-cache-status: HIT` from Cloudflare edge
- [ ] Reduced load time (should be <1s)

### Step 3: Hard Refresh (Cache Bypass)
1. Hard refresh (Ctrl+Shift+R or Cmd+Shift+R)
2. Observe Network tab

**Verify**:
- [ ] All assets re-fetched from server
- [ ] `cf-cache-status: MISS` or `DYNAMIC`
- [ ] Headers still correct

---

## CORS Testing

### Test from Allowed Origin
```bash
# Test CORS from localhost (should work)
curl -X OPTIONS https://<your-url>/api/health \
  -H "Origin: http://localhost:3000" \
  -H "Access-Control-Request-Method: GET" \
  -v
```

**Expected**:
```
Access-Control-Allow-Origin: http://localhost:3000
Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS
Access-Control-Max-Age: 86400
```

**Verify**:
- [ ] Preflight succeeds (200 status)
- [ ] Correct CORS headers returned

### Test from Disallowed Origin
```bash
# Test CORS from unauthorized domain (should fail)
curl -X OPTIONS https://<your-url>/api/health \
  -H "Origin: https://evil.com" \
  -H "Access-Control-Request-Method: GET" \
  -v
```

**Expected**:
- [ ] No `Access-Control-Allow-Origin` header
- [ ] CORS error in browser (if testing via browser)

---

## Performance Auditing

### Lighthouse Audit
1. Open site in Chrome
2. Open DevTools → Lighthouse tab
3. Run audit (select "Performance" + "Best Practices" + "SEO")

**Target Scores**:
- [ ] Performance: >90
- [ ] Best Practices: >90
- [ ] SEO: >80

**Key Metrics**:
- [ ] LCP (Largest Contentful Paint): <2.5s
- [ ] FID (First Input Delay): <100ms
- [ ] CLS (Cumulative Layout Shift): <0.1
- [ ] TTFB (Time to First Byte): <600ms

### WebPageTest
1. Visit: https://www.webpagetest.org/
2. Enter your URL
3. Run test from multiple locations

**Verify**:
- [ ] First Byte Time: <500ms
- [ ] Start Render: <1.5s
- [ ] Fully Loaded: <3s
- [ ] Cache grade: A or B

---

## Cloudflare Analytics Verification

### Step 1: Enable Web Analytics
1. Go to Cloudflare Dashboard
2. Navigate to: Workers & Pages → Your Worker
3. Click on "Analytics" tab
4. Enable Web Analytics (if not already enabled)

### Step 2: Monitor Metrics (After 24 Hours)
**Cache Performance**:
- [ ] Cache hit ratio >80%
- [ ] Bandwidth savings >70%

**Response Times**:
- [ ] Edge response time <100ms (p95)
- [ ] Origin response time <500ms (p95)

**Error Rates**:
- [ ] 4xx error rate <1%
- [ ] 5xx error rate <0.1%

**Traffic**:
- [ ] Requests per second (baseline)
- [ ] Unique visitors (baseline)

---

## Custom Domain Setup (Optional)

### Step 1: Add Custom Domain
1. Go to Cloudflare Dashboard
2. Navigate to: Workers & Pages → Your Worker → Settings → Domains
3. Add custom domain (e.g., `purangesti.com`)
4. Follow DNS setup instructions

### Step 2: Update CORS Configuration
Edit `worker/index.ts`:
```typescript
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:4173',
  'https://dharma-sanctuary-jl1hzkvwnwxsiyu3dmgkv.workers.dev',
  'https://purangesti.com',  // Add your domain
  'https://www.purangesti.com', // Add www subdomain if needed
];
```

### Step 3: Redeploy
```bash
bun deploy
```

### Step 4: Verify Custom Domain
- [ ] Custom domain loads correctly
- [ ] CORS works with custom domain
- [ ] SSL certificate active (https://)
- [ ] Redirects work (if configured)

---

## Rollback Procedure (If Issues)

### If Deployment Fails
```bash
# Check deployment logs
wrangler tail

# Rollback to previous version (via Cloudflare Dashboard)
# 1. Go to Workers & Pages → Your Worker → Deployments
# 2. Click on previous deployment → Rollback
```

### If CORS Issues
1. Temporarily add wildcard for debugging:
   ```typescript
   app.use('/api/*', cors({ origin: '*' }))
   ```
2. Deploy fix: `bun deploy`
3. Verify CORS works
4. Revert to secure CORS configuration
5. Deploy again: `bun deploy`

### If Cache Issues
```bash
# Purge Cloudflare cache via API
curl -X POST "https://api.cloudflare.com/client/v4/zones/<zone-id>/purge_cache" \
  -H "Authorization: Bearer <api-token>" \
  -H "Content-Type: application/json" \
  --data '{"purge_everything":true}'
```

Or via Dashboard:
1. Go to Cloudflare Dashboard → Caching → Configuration
2. Click "Purge Everything"

---

## Post-Deployment Monitoring (First 7 Days)

### Daily Checks
- [ ] Monitor Cloudflare Analytics for cache hit ratio
- [ ] Check error logs for any issues
- [ ] Verify performance metrics stay within targets
- [ ] Monitor bandwidth usage

### Weekly Review
- [ ] Analyze traffic patterns
- [ ] Review cache hit ratio by asset type
- [ ] Optimize further if needed (identify large assets, reduce bundle size)
- [ ] Update documentation with findings

---

## Performance Optimization Checklist

### Already Completed ✅
- [x] 86% bundle size reduction (5.3MB → 760KB)
- [x] Code splitting (separate vendor chunks)
- [x] Aggressive tree-shaking
- [x] Minification with Terser
- [x] Cloudflare caching strategy implemented
- [x] Security headers configured
- [x] CORS fixed (no wildcard)
- [x] Observability enabled

### Future Optimizations (If Needed)
- [ ] **Image Optimization**:
  - Convert images to WebP format
  - Use responsive images with `srcset`
  - Implement lazy loading for below-fold images
  - Consider Cloudflare Images (paid service)

- [ ] **Advanced Caching**:
  - Implement service worker for offline support
  - Use Cache API for dynamic content caching
  - Preload critical assets with `<link rel="preload">`

- [ ] **Further Bundle Optimization**:
  - Analyze and remove unused dependencies
  - Use dynamic imports for large libraries
  - Implement route-based code splitting

- [ ] **Database Optimization** (If using Durable Objects heavily):
  - Implement query caching in Durable Objects
  - Optimize SQL queries
  - Add database indexes

- [ ] **CDN Features**:
  - Enable Brotli compression (already supported by Cloudflare)
  - Use Cloudflare Polish for automatic image optimization (paid)
  - Enable Argo Smart Routing for faster global delivery (paid)

---

## Success Criteria ✅

### Caching Targets
- [x] Static assets (JS/CSS): 1 year cache with `immutable`
- [x] Images: 30 days cache with stale-while-revalidate
- [x] HTML: 24 hours cache with revalidation
- [x] API routes: No cache by default (opt-in per endpoint)
- [x] Cache hit ratio: Target >80%

### Security Targets
- [x] CSP headers configured
- [x] X-Frame-Options enabled
- [x] X-Content-Type-Options: nosniff
- [x] CORS wildcard removed
- [x] Security headers on all responses

### Performance Targets
- [x] Bundle size optimized (86% reduction)
- [ ] Lighthouse score >90 (verify after deployment)
- [ ] Cache hit ratio >80% (monitor post-deployment)
- [ ] TTFB <600ms (verify after deployment)
- [ ] LCP <2.5s (verify after deployment)

---

## Troubleshooting Common Issues

### Issue: Headers Not Applied
**Symptoms**: Cache-Control headers missing or incorrect

**Solutions**:
1. Verify `_headers` file exists in `dist/client/`
2. Check file syntax (no extra spaces, correct paths)
3. Clear browser cache and test in Incognito mode
4. Check Cloudflare Workers Assets configuration in `wrangler.jsonc`

### Issue: CORS Errors
**Symptoms**: API requests fail with CORS error in browser console

**Solutions**:
1. Add your domain to `allowedOrigins` in `worker/index.ts`
2. Check browser DevTools → Network → Preflight request (OPTIONS)
3. Verify CORS middleware is before routes in worker
4. Test with curl to isolate issue

### Issue: Cache Not Working
**Symptoms**: All requests show `cf-cache-status: MISS`

**Solutions**:
1. Verify Cache-Control headers are set correctly
2. Check for query parameters in URLs (they prevent caching)
3. Ensure assets have consistent URLs (no random strings)
4. Review Cloudflare caching rules in dashboard

### Issue: Stale Content Served
**Symptoms**: Updated code not reflecting on production

**Solutions**:
1. Verify Vite is generating new hashes for changed files
2. Check HTML file has short cache duration (1 hour)
3. Purge Cloudflare cache via dashboard
4. Hard refresh browser (Ctrl+Shift+R)

---

## Documentation References

- [Cloudflare Caching Strategy](./CLOUDFLARE_CACHING_STRATEGY.md) - Detailed caching documentation
- [AGENTS.md](./AGENTS.md) - Development guidelines and commands
- [README.md](./README.md) - Project setup and overview

---

**Checklist Version**: 1.0.0  
**Last Updated**: 2025-11-18  
**Next Review**: After first deployment + 7 days
