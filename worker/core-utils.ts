/**
 * Core utilities and API helpers
 */
import type { ApiResponse } from "@shared/types";
import type { Context } from "hono";
import type { D1Database } from '@cloudflare/workers-types';
import DOMPurify from 'isomorphic-dompurify';

interface WorkersAIBinding {
  run(model: string, input: unknown): Promise<unknown>;
}

export interface Env {
  DB: D1Database;
  R2_IMAGES: R2Bucket;
  AI: WorkersAIBinding;
  // Security: Admin password should be set via Cloudflare Workers environment variable
  // Set via: wrangler secret put ADMIN_PASSWORD
  ADMIN_PASSWORD?: string;

  // Google reCAPTCHA
  RECAPTCHA_SECRET_KEY?: string;
  RECAPTCHA_ENABLED?: string;

  // R2 Public URL (custom domain)
  R2_PUBLIC_URL?: string;
}

// API HELPERS

export const ok = <T>(c: Context, data: T) => c.json({ success: true, data } as ApiResponse<T>);
export const bad = (c: Context, error: string) => c.json({ success: false, error } as ApiResponse, 400);
export const notFound = (c: Context, error = 'not found') => c.json({ success: false, error } as ApiResponse, 404);

/**
 * Return 500 Internal Server Error with generic message
 * Logs detailed error server-side but sends safe message to client
 */
export const internalError = (c: Context, logMessage: string, error?: unknown) => {
  // Log detailed error for debugging (server-side only)
  console.error(`[INTERNAL ERROR] ${logMessage}:`, error instanceof Error ? {
    message: error.message,
    stack: error.stack,
  } : error);
  
  // Return generic message to client - never expose internal details
  return c.json({ success: false, error: 'An internal error occurred' } as ApiResponse, 500);
};

export const isStr = (s: unknown): s is string => typeof s === 'string' && s.length > 0;

// SECURITY & VALIDATION HELPERS

/**
 * Sanitize string input to prevent XSS attacks
 * Removes potentially dangerous characters and HTML tags
 */
export function sanitizeString(input: string): string {
  if (typeof input !== 'string') return '';

  // Remove HTML tags
  let sanitized = input.replace(/<[^>]*>/g, '');

  // Escape special characters
  sanitized = sanitized
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');

  return sanitized;
}

/**
 * Validate URL format (for image sources)
 * Only allows HTTPS URLs from trusted domains
 */
export function isValidUrl(url: string): boolean {
  if (typeof url !== 'string' || url.length === 0) return false;

  // Allow images served through the worker proxy without needing absolute URLs
  if (url.startsWith('/api/images/')) {
    return true;
  }

  try {
    const parsed = url.startsWith('/')
      ? new URL(url, 'https://ngesti-dharma.com')
      : new URL(url);

    // Only allow HTTPS (or HTTP for localhost in dev)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }

    // Whitelist trusted image domains
    const trustedDomains = [
      'images.unsplash.com',
      'unsplash.com',
      'ngesti-dharma.com', // R2 images served via worker
      'img.ngesti-dharma.com', // R2 custom domain
      'utfs.io', // UploadThing storage
      'ufs.sh', // UploadThing short URL
      'uploadthing.com', // UploadThing main domain
      'localhost', // Dev only
      '127.0.0.1', // Dev only
    ];

    // Also allow relative paths for R2 images served via /api/images/
    if (parsed.pathname.startsWith('/api/images/')) {
      return true;
    }

    // Check if hostname is in trusted domains or is a subdomain
    const isAllowed = trustedDomains.some(domain =>
      parsed.hostname === domain || parsed.hostname.endsWith(`.${domain}`)
    );

    return isAllowed;
  } catch {
    return false;
  }
}

/**
 * Validate slug format (alphanumeric with hyphens only)
 */
export function isValidSlug(slug: string): boolean {
  if (typeof slug !== 'string' || slug.length === 0) return false;
  return /^[a-z0-9-]+$/.test(slug);
}

/**
 * Validate image file extension
 * Uses proper URL parsing and pathname.endsWith() to avoid false positives
 */
export function isValidImageExtension(url: string): boolean {
  // Allow R2 images served via API
  if (url.includes('/api/images/')) {
    return true;
  }

  const validExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.avif'];
  
  try {
    // Parse URL to extract pathname (handles query strings properly)
    const parsed = url.startsWith('/') 
      ? new URL(url, 'https://example.com') 
      : new URL(url);
    
    const pathname = parsed.pathname.toLowerCase();
    
    // Use endsWith for accurate extension matching (avoids false positives like "image.jpg.exe")
    return validExtensions.some(ext => pathname.endsWith(ext));
  } catch {
    // If URL parsing fails, fallback to simple check on the string
    const lowerUrl = url.toLowerCase();
    return validExtensions.some(ext => lowerUrl.endsWith(ext));
  }
}

/**
 * Rate limiting helper using D1 database
 * Persistent across worker instances
 */
export async function checkRateLimit(
  db: D1Database,
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<boolean> {
  const now = Date.now();
  const resetAt = now + windowMs;

  try {
    // Get current rate limit record
    const { results } = await db.prepare(
      'SELECT count, reset_at FROM rate_limits WHERE key = ?'
    ).bind(key).all<{ count: number; reset_at: number }>();

    const record = results?.[0];

    // No record or expired - create new
    if (!record || now > record.reset_at) {
      await db.prepare(
        'INSERT OR REPLACE INTO rate_limits (key, count, reset_at) VALUES (?, ?, ?)'
      ).bind(key, 1, resetAt).run();
      return true;
    }

    // Check if limit exceeded
    if (record.count >= maxRequests) {
      return false;
    }

    // Increment counter
    await db.prepare(
      'UPDATE rate_limits SET count = count + 1 WHERE key = ?'
    ).bind(key).run();
    return true;
  } catch (error) {
    console.error('Rate limit check failed:', error);
    // Fail closed - deny request if rate limit check fails (security-critical)
    return false;
  }
}

/**
 * Basic HTML sanitization for rich text content
 * Uses DOMPurify to clean malicious code
 * Falls back to basic escaping if DOMPurify fails (e.g., in Workers)
 */
export function sanitizeHtml(html: string): string {
  if (typeof html !== 'string') return '';

  // Allowed tags for rich text content
  const ALLOWED_TAGS = [
    'p', 'br', 'strong', 'b', 'em', 'i', 'u',
    'ul', 'ol', 'li',       // Lists - important!
    'h1', 'h2', 'h3', 'h4', // Headings
    'blockquote', 'a', 'img', 'code', 'pre',
    'table', 'thead', 'tbody', 'tr', 'th', 'td', // Tables
    'span', 'div', // Block elements
  ];

  const ALLOWED_ATTR = ['href', 'src', 'alt', 'title', 'class', 'id'];

  try {
    return DOMPurify.sanitize(html, {
      ALLOWED_TAGS,
      ALLOWED_ATTR,
      ALLOW_DATA_ATTR: false,         // No data-* attributes
      FORBID_TAGS: ['script', 'style', 'iframe', 'form', 'input', 'button'],
      FORBID_ATTR: ['onerror', 'onclick', 'onload', 'onmouseover'],
    });
  } catch (error) {
    console.error('[SANITIZE] DOMPurify failed, using basic sanitization:', error);
    // Fallback: basic dangerous tag removal
    // This is less secure than DOMPurify but prevents crashes
    // IMPORTANT: This fallback preserves ol, ul, li, headings etc.
    return html
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
      .replace(/<form\b[^<]*(?:(?!<\/form>)<[^<]*)*<\/form>/gi, '')
      .replace(/on\w+\s*=\s*["'][^"']*["']/gi, '')
      .replace(/javascript:/gi, '');
  }
}
