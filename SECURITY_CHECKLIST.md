# Security Checklist - Pura Ngesti Dharma

## 🔴 CRITICAL - Before Production Deploy

- [ ] **Set Admin Password Secret**
  ```bash
  wrangler secret put ADMIN_PASSWORD
  # Enter a strong password (minimum 16 characters, mixed case, numbers, symbols)
  ```

- [ ] **Update CORS Allowed Origins**
  - Edit `worker/index.ts`
  - Add production domain to `allowedOrigins` array
  - Remove localhost entries (keep for staging only)

- [ ] **Configure Cloudflare Rate Limiting**
  - Dashboard → Security → WAF → Rate Limiting Rules
  - Rule 1: `/api/admin/login` - 5 requests per 15 minutes per IP
  - Rule 2: `/api/*` (write operations) - 100 requests per minute per IP

- [ ] **Enable Cloudflare WAF**
  - Dashboard → Security → WAF
  - Enable OWASP Core Ruleset
  - Set to "Managed Challenge" mode initially

## 🟡 HIGH PRIORITY - Recommended

- [ ] **Enable Security Monitoring**
  - Cloudflare Analytics enabled
  - Error tracking configured
  - Failed login attempt monitoring

- [ ] **Review CSP Policy**
  - Test with production domain
  - Consider nonce-based CSP (remove unsafe-inline)
  - Verify all external resources whitelisted

- [ ] **Test HTTPS Enforcement**
  - Verify HTTP → HTTPS redirect
  - Test HSTS header
  - Validate SSL certificate

- [ ] **Configure Backup Strategy**
  - Durable Objects backup plan
  - Disaster recovery documentation
  - Data retention policy

## 🟢 MEDIUM PRIORITY - Good to Have

- [ ] **Submit to HSTS Preload**
  - Visit: https://hstspreload.org/
  - Submit production domain

- [ ] **Enable Bot Protection**
  - Cloudflare Dashboard → Security → Bots
  - Configure challenge rules

- [ ] **Set Up Logging**
  - API request logging
  - Admin action audit trail
  - Security event logging

- [ ] **Privacy & Compliance**
  - Privacy policy
  - Cookie consent (if needed)
  - GDPR compliance review

## 🔵 LOW PRIORITY - Future Enhancements

- [ ] **Enhanced Authentication**
  - Implement bcrypt password hashing
  - Add JWT tokens with refresh
  - Implement 2FA/MFA

- [ ] **Dependency Updates**
  - Upgrade to Tailwind CSS V4
  - Regular npm audit schedule
  - Automated security scanning

- [ ] **Advanced Security**
  - API request signing
  - Subresource Integrity (SRI)
  - Content Security Policy nonces

## Security Testing Checklist

### Before Each Deployment

- [ ] Run `npm audit` and review vulnerabilities
- [ ] Test authentication flows
- [ ] Verify CORS configuration
- [ ] Check security headers (use securityheaders.com)
- [ ] Test input validation on all forms
- [ ] Review error messages (no sensitive data leak)

### After Deployment

- [ ] Verify HTTPS certificate
- [ ] Test rate limiting rules
- [ ] Check WAF logs for false positives
- [ ] Monitor error rates
- [ ] Review security analytics

## Current Security Status

### ✅ Implemented (Phase 5)

- [x] Fixed hardcoded admin password
- [x] Verified secure CORS configuration
- [x] Implemented security headers (CSP, HSTS, etc.)
- [x] Added input validation and sanitization
- [x] Added image URL validation
- [x] HTTPS enforcement verified
- [x] No secrets in source code

### ⚠️ Documented (Needs Action)

- [ ] Admin password secret not set (required before production)
- [ ] Rate limiting not configured (recommended)
- [ ] WAF not enabled (recommended)
- [ ] Dependency vulnerabilities (3 HIGH - build-time only)

### 🔄 Future Enhancements

- [ ] Password hashing (bcrypt)
- [ ] 2FA/MFA for admin
- [ ] Distributed rate limiting (Durable Objects)
- [ ] Tailwind V4 upgrade
- [ ] Nonce-based CSP

## Quick Security Verification

```bash
# 1. Check for secrets in code
git grep -i "password\|secret\|key" worker/

# 2. Audit dependencies
npm audit

# 3. Test build
npm run build

# 4. Deploy to staging first
wrangler deploy --env staging

# 5. Test security headers
curl -I https://your-domain.com/api/health
```

## Security Contacts

- **Security Issues:** Report via GitHub Issues (mark as security)
- **Emergency:** [Add emergency contact]
- **Audit Schedule:** Every 90 days or before major releases

---

**Last Updated:** 2025-11-18  
**Next Review:** 2026-02-18 (90 days)
