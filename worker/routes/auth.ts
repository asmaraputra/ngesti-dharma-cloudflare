import { Hono } from 'hono';
import type { Env } from '../core-utils';
import { ok } from '../core-utils';
import { 
  createSession, 
  setSessionCookie, 
  clearSessionCookie, 
  isAuthenticatedLegacy 
} from '../middleware/auth';

export function authRoutes(app: Hono<{ Bindings: Env }>) {
  app.post('/admin/login', async (c) => {
    const { password, recaptchaToken } = await c.req.json<{ password?: string; recaptchaToken?: string }>();

    const adminPassword = c.env.ADMIN_PASSWORD;
    if (!adminPassword) {
      console.error('[AUTH ERROR] ADMIN_PASSWORD not configured');
      return c.json({ success: false, error: 'Server configuration error' }, 500);
    }
    
    // Default to true if not specified, to enforce security
    const recaptchaEnabled = c.env.RECAPTCHA_ENABLED !== 'false'; 
    const recaptchaSecretKey = c.env.RECAPTCHA_SECRET_KEY;

    if (!password || typeof password !== 'string' || password.length === 0) {
      return c.json({ success: false, error: 'Password is required' }, 400);
    }

    if (recaptchaEnabled) {
      if (!recaptchaToken || typeof recaptchaToken !== 'string') {
        return c.json({ success: false, error: 'CAPTCHA verification failed' }, 400);
      }

      if (!recaptchaSecretKey) {
        console.error('RECAPTCHA_SECRET_KEY is not set');
        return c.json({ success: false, error: 'Server configuration error' }, 500);
      }

      try {
        const verifyResponse = await fetch('https://www.google.com/recaptcha/api/siteverify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: `secret=${recaptchaSecretKey}&response=${recaptchaToken}`,
        });

        const verifyData = await verifyResponse.json<{
          success: boolean;
          'error-codes'?: string[];
          challenge_ts?: string;
          hostname?: string;
        }>();

        if (!verifyData.success) {
          console.error('reCAPTCHA verification failed:', verifyData['error-codes']);
          return c.json({ success: false, error: 'CAPTCHA verification failed' }, 400);
        }
      } catch (error) {
        console.error('reCAPTCHA verification error:', error);
        return c.json({ success: false, error: 'CAPTCHA verification error' }, 500);
      }
    }

    if (password === adminPassword) {
      // Create signed session token (secure)
      const sessionToken = await createSession(c);
      setSessionCookie(c, sessionToken);
      
      return ok(c, { message: 'Login successful' });
    }

    return c.json({ success: false, error: 'Invalid credentials' }, 401);
  });

  app.post('/admin/logout', async (c) => {
    // Clear signed session cookie
    clearSessionCookie(c);
    return ok(c, { message: 'Logout successful' });
  });

  // Check auth status by verifying signed session token
  app.get('/admin/check', async (c) => {
    // Use backward-compatible check during migration
    const isAuthenticated = await isAuthenticatedLegacy(c);
    return c.json({ success: true, data: { isAuthenticated } });
  });
}
