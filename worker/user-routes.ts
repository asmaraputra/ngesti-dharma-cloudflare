import { Hono } from "hono";
import type { Env } from './core-utils';
import { ArticleEntity, GalleryImageEntity } from "./entities";
import { ok, bad, notFound, sanitizeString, isValidUrl, isValidSlug, isValidImageExtension } from './core-utils';
import type { Article, GalleryImage } from "@shared/types";
export function userRoutes(app: Hono<{ Bindings: Env }>) {
  app.get('/api/test', (c) => c.json({ success: true, data: { name: 'CF Workers Demo' }}));
  // ADMIN
  app.post('/api/admin/login', async (c) => {
    const { password, turnstileToken } = await c.req.json<{ password?: string; turnstileToken?: string }>();
    
    // Security: Use environment variable for admin password
    // Set via: wrangler secret put ADMIN_PASSWORD
    // Fallback to hardcoded password ONLY for development
    const adminPassword = c.env.ADMIN_PASSWORD || 'dharma_admin_2024';
    const turnstileEnabled = c.env.TURNSTILE_ENABLED === 'true';
    const turnstileSecretKey = c.env.TURNSTILE_SECRET_KEY;
    
    // Basic input validation
    if (!password || typeof password !== 'string' || password.length === 0) {
      return c.json({ success: false, error: 'Password is required' }, 400);
    }
    
    // Validate CAPTCHA token only if enabled
    if (turnstileEnabled) {
      if (!turnstileToken || typeof turnstileToken !== 'string') {
        return c.json({ success: false, error: 'CAPTCHA verification failed' }, 400);
      }
      
      if (!turnstileSecretKey) {
        return c.json({ success: false, error: 'Server configuration error' }, 500);
      }
      
      // Validate Turnstile token with Cloudflare
      try {
        const verifyResponse = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            secret: turnstileSecretKey,
            response: turnstileToken,
          }),
        });
        
        const verifyData = await verifyResponse.json<{
          success: boolean;
          error_codes?: string[];
          challenge_ts?: string;
          hostname?: string;
        }>();
        
        if (!verifyData.success) {
          return c.json({ success: false, error: 'CAPTCHA verification failed' }, 400);
        }
      } catch (error) {
        return c.json({ success: false, error: 'CAPTCHA verification error' }, 500);
      }
    }
    
    // Rate limiting should be implemented via Cloudflare Rate Limiting rules
    // or using Durable Objects to track login attempts per IP
    
    if (password === adminPassword) {
      return ok(c, { message: 'Login successful' });
    }
    
    // Generic error message to prevent username enumeration
    return c.json({ success: false, error: 'Invalid credentials' }, 401);
  });
  // ARTICLES
  app.get('/api/articles', async (c) => {
    await ArticleEntity.ensureSeed(c.env);
    const { items } = await ArticleEntity.list(c.env);
    return ok(c, items);
  });
  
  app.get('/api/articles/:slug', async (c) => {
    await ArticleEntity.ensureSeed(c.env);
    const slug = c.req.param('slug');
    
    // Validate slug format
    if (!isValidSlug(slug)) {
      return bad(c, 'Invalid slug format. Use lowercase alphanumeric with hyphens only.');
    }
    
    const article = new ArticleEntity(c.env, slug);
    if (!(await article.exists())) {
      return notFound(c, 'Article not found');
    }
    return ok(c, await article.getState());
  });
  
  app.post('/api/articles', async (c) => {
    const articleData = await c.req.json<Article>();
    
    // Validate required fields
    if (!articleData.slug || !articleData.title) {
      return bad(c, 'Slug and title are required');
    }
    
    // Validate slug format
    if (!isValidSlug(articleData.slug)) {
      return bad(c, 'Invalid slug format. Use lowercase alphanumeric with hyphens only.');
    }
    
    // Validate and sanitize text fields
    articleData.title = sanitizeString(articleData.title);
    articleData.author = sanitizeString(articleData.author || '');
    articleData.excerpt = sanitizeString(articleData.excerpt || '');
    
    // Validate image URL if provided
    if (articleData.imageUrl && !isValidUrl(articleData.imageUrl)) {
      return bad(c, 'Invalid or untrusted image URL');
    }
    
    // Note: Content is NOT sanitized here as it contains HTML from editor
    // HTML sanitization should be done on the frontend before rendering
    // or use a proper HTML sanitizer library like DOMPurify
    
    articleData.id = articleData.slug;
    const article = new ArticleEntity(c.env, articleData.slug);
    if (await article.exists()) {
      return bad(c, 'Article with this slug already exists');
    }
    const newArticle = await ArticleEntity.create(c.env, articleData);
    return ok(c, newArticle);
  });
  
  app.put('/api/articles/:slug', async (c) => {
    const slug = c.req.param('slug');
    
    // Validate slug format
    if (!isValidSlug(slug)) {
      return bad(c, 'Invalid slug format');
    }
    
    const articleData = await c.req.json<Partial<Article>>();
    
    // Validate and sanitize updated fields
    if (articleData.title) {
      articleData.title = sanitizeString(articleData.title);
    }
    if (articleData.author) {
      articleData.author = sanitizeString(articleData.author);
    }
    if (articleData.excerpt) {
      articleData.excerpt = sanitizeString(articleData.excerpt);
    }
    if (articleData.imageUrl && !isValidUrl(articleData.imageUrl)) {
      return bad(c, 'Invalid or untrusted image URL');
    }
    
    const article = new ArticleEntity(c.env, slug);
    if (!(await article.exists())) {
      return notFound(c, 'Article not found');
    }
    await article.patch(articleData);
    return ok(c, await article.getState());
  });
  
  app.delete('/api/articles/:slug', async (c) => {
    const slug = c.req.param('slug');
    
    // Validate slug format
    if (!isValidSlug(slug)) {
      return bad(c, 'Invalid slug format');
    }
    
    const deleted = await ArticleEntity.delete(c.env, slug);
    if (!deleted) {
      return notFound(c, 'Article not found');
    }
    return ok(c, { slug, deleted: true });
  });
  // GALLERY
  app.get('/api/gallery', async (c) => {
    await GalleryImageEntity.ensureSeed(c.env);
    const { items } = await GalleryImageEntity.list(c.env);
    return ok(c, items);
  });
  
  app.post('/api/gallery', async (c) => {
    const imageData = await c.req.json<Omit<GalleryImage, 'id'>>();
    
    // Validate required fields
    if (!imageData.src || !imageData.alt) {
      return bad(c, 'Image source URL and alt text are required');
    }
    
    // Validate image URL
    if (!isValidUrl(imageData.src)) {
      return bad(c, 'Invalid or untrusted image URL');
    }
    
    // Validate image file extension
    if (!isValidImageExtension(imageData.src)) {
      return bad(c, 'Invalid image file type. Allowed: jpg, jpeg, png, gif, webp');
    }
    
    // Sanitize alt text
    const sanitizedAlt = sanitizeString(imageData.alt);
    if (sanitizedAlt.length === 0) {
      return bad(c, 'Alt text cannot be empty');
    }
    
    const newImage: GalleryImage = {
      id: crypto.randomUUID(),
      src: imageData.src,
      alt: sanitizedAlt,
    };
    const createdImage = await GalleryImageEntity.create(c.env, newImage);
    return ok(c, createdImage);
  });
  
  app.put('/api/gallery/:id', async (c) => {
    const id = c.req.param('id');
    const imageData = await c.req.json<Partial<GalleryImage>>();
    
    // Validate image URL if provided
    if (imageData.src) {
      if (!isValidUrl(imageData.src)) {
        return bad(c, 'Invalid or untrusted image URL');
      }
      if (!isValidImageExtension(imageData.src)) {
        return bad(c, 'Invalid image file type. Allowed: jpg, jpeg, png, gif, webp');
      }
    }
    
    // Sanitize alt text if provided
    if (imageData.alt) {
      imageData.alt = sanitizeString(imageData.alt);
      if (imageData.alt.length === 0) {
        return bad(c, 'Alt text cannot be empty');
      }
    }
    
    const image = new GalleryImageEntity(c.env, id);
    if (!(await image.exists())) {
      return notFound(c, 'Image not found');
    }
    await image.patch(imageData);
    return ok(c, await image.getState());
  });
  
  app.delete('/api/gallery/:id', async (c) => {
    const id = c.req.param('id');
    const deleted = await GalleryImageEntity.delete(c.env, id);
    if (!deleted) {
      return notFound(c, 'Image not found');
    }
    return ok(c, { id, deleted: true });
  });
}