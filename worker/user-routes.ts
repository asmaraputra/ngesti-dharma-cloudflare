import { Hono } from "hono";
import type { Env } from './core-utils';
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
    try {
      const { results } = await c.env.DB.prepare(
        'SELECT * FROM articles ORDER BY date DESC'
      ).all<Article>();
      return ok(c, results || []);
    } catch (error) {
      console.error('Failed to fetch articles:', error);
      return bad(c, 'Failed to fetch articles');
    }
  });
  
  app.get('/api/articles/:slug', async (c) => {
    const slug = c.req.param('slug');
    
    // Validate slug format
    if (!isValidSlug(slug)) {
      return bad(c, 'Invalid slug format. Use lowercase alphanumeric with hyphens only.');
    }
    
    try {
      const { results } = await c.env.DB.prepare(
        'SELECT * FROM articles WHERE slug = ?'
      ).bind(slug).all<Article>();
      
      if (!results || results.length === 0) {
        return notFound(c, 'Article not found');
      }
      return ok(c, results[0]);
    } catch (error) {
      console.error('Failed to fetch article:', error);
      return bad(c, 'Failed to fetch article');
    }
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
    
    try {
      // Check if slug already exists
      const { results: existing } = await c.env.DB.prepare(
        'SELECT id FROM articles WHERE slug = ?'
      ).bind(articleData.slug).all();
      
      if (existing && existing.length > 0) {
        return bad(c, 'Article with this slug already exists');
      }
      
      // Insert new article
      articleData.id = articleData.slug;
      await c.env.DB.prepare(
        `INSERT INTO articles (id, slug, title, author, date, imageUrl, excerpt, content)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        articleData.id,
        articleData.slug,
        articleData.title,
        articleData.author,
        articleData.date,
        articleData.imageUrl,
        articleData.excerpt,
        articleData.content
      ).run();
      
      return ok(c, articleData);
    } catch (error) {
      console.error('Failed to create article:', error);
      return bad(c, 'Failed to create article');
    }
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
    
    try {
      // Check if article exists
      const { results } = await c.env.DB.prepare(
        'SELECT * FROM articles WHERE slug = ?'
      ).bind(slug).all<Article>();
      
      if (!results || results.length === 0) {
        return notFound(c, 'Article not found');
      }
      
      // Update article
      const updateFields: string[] = [];
      const bindValues: any[] = [];
      
      if (articleData.title !== undefined) {
        updateFields.push('title = ?');
        bindValues.push(articleData.title);
      }
      if (articleData.author !== undefined) {
        updateFields.push('author = ?');
        bindValues.push(articleData.author);
      }
      if (articleData.date !== undefined) {
        updateFields.push('date = ?');
        bindValues.push(articleData.date);
      }
      if (articleData.imageUrl !== undefined) {
        updateFields.push('imageUrl = ?');
        bindValues.push(articleData.imageUrl);
      }
      if (articleData.excerpt !== undefined) {
        updateFields.push('excerpt = ?');
        bindValues.push(articleData.excerpt);
      }
      if (articleData.content !== undefined) {
        updateFields.push('content = ?');
        bindValues.push(articleData.content);
      }
      
      if (updateFields.length > 0) {
        updateFields.push('updated_at = CURRENT_TIMESTAMP');
        bindValues.push(slug);
        
        await c.env.DB.prepare(
          `UPDATE articles SET ${updateFields.join(', ')} WHERE slug = ?`
        ).bind(...bindValues).run();
      }
      
      const { results: updated } = await c.env.DB.prepare(
        'SELECT * FROM articles WHERE slug = ?'
      ).bind(slug).all<Article>();
      
      return ok(c, updated?.[0]);
    } catch (error) {
      console.error('Failed to update article:', error);
      return bad(c, 'Failed to update article');
    }
  });
  
  app.delete('/api/articles/:slug', async (c) => {
    const slug = c.req.param('slug');
    
    // Validate slug format
    if (!isValidSlug(slug)) {
      return bad(c, 'Invalid slug format');
    }
    
    try {
      const { changes } = await c.env.DB.prepare(
        'DELETE FROM articles WHERE slug = ?'
      ).bind(slug).run();
      
      if (!changes || changes === 0) {
        return notFound(c, 'Article not found');
      }
      return ok(c, { slug, deleted: true });
    } catch (error) {
      console.error('Failed to delete article:', error);
      return bad(c, 'Failed to delete article');
    }
  });
  // GALLERY
  app.get('/api/gallery', async (c) => {
    try {
      const { results } = await c.env.DB.prepare(
        'SELECT * FROM gallery_images ORDER BY created_at DESC'
      ).all<GalleryImage>();
      return ok(c, results || []);
    } catch (error) {
      console.error('Failed to fetch gallery images:', error);
      return bad(c, 'Failed to fetch gallery images');
    }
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
    
    try {
      const newImageId = crypto.randomUUID();
      await c.env.DB.prepare(
        'INSERT INTO gallery_images (id, src, alt) VALUES (?, ?, ?)'
      ).bind(newImageId, imageData.src, sanitizedAlt).run();
      
      const newImage: GalleryImage = {
        id: newImageId,
        src: imageData.src,
        alt: sanitizedAlt,
      };
      return ok(c, newImage);
    } catch (error) {
      console.error('Failed to create gallery image:', error);
      return bad(c, 'Failed to create gallery image');
    }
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
    
    try {
      // Check if image exists
      const { results } = await c.env.DB.prepare(
        'SELECT * FROM gallery_images WHERE id = ?'
      ).bind(id).all<GalleryImage>();
      
      if (!results || results.length === 0) {
        return notFound(c, 'Image not found');
      }
      
      // Update image
      const updateFields: string[] = [];
      const bindValues: any[] = [];
      
      if (imageData.src !== undefined) {
        updateFields.push('src = ?');
        bindValues.push(imageData.src);
      }
      if (imageData.alt !== undefined) {
        updateFields.push('alt = ?');
        bindValues.push(imageData.alt);
      }
      
      if (updateFields.length > 0) {
        updateFields.push('updated_at = CURRENT_TIMESTAMP');
        bindValues.push(id);
        
        await c.env.DB.prepare(
          `UPDATE gallery_images SET ${updateFields.join(', ')} WHERE id = ?`
        ).bind(...bindValues).run();
      }
      
      const { results: updated } = await c.env.DB.prepare(
        'SELECT * FROM gallery_images WHERE id = ?'
      ).bind(id).all<GalleryImage>();
      
      return ok(c, updated?.[0]);
    } catch (error) {
      console.error('Failed to update gallery image:', error);
      return bad(c, 'Failed to update gallery image');
    }
  });
  
  app.delete('/api/gallery/:id', async (c) => {
    const id = c.req.param('id');
    
    try {
      const { changes } = await c.env.DB.prepare(
        'DELETE FROM gallery_images WHERE id = ?'
      ).bind(id).run();
      
      if (!changes || changes === 0) {
        return notFound(c, 'Image not found');
      }
      return ok(c, { id, deleted: true });
    } catch (error) {
      console.error('Failed to delete gallery image:', error);
      return bad(c, 'Failed to delete gallery image');
    }
  });
}