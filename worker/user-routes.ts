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
      // Set httpOnly cookie - Secure flag only in production (HTTPS)
      const isLocalhost = c.req.header('Host')?.includes('localhost') || c.req.header('Host')?.includes('127.0.0.1');
      const secureFlag = isLocalhost ? '' : ' Secure;';
      c.header('Set-Cookie', `auth=true; HttpOnly;${secureFlag} SameSite=Lax; Path=/; Max-Age=86400`);
      return ok(c, { message: 'Login successful' });
    }
    
    // Generic error message to prevent username enumeration
    return c.json({ success: false, error: 'Invalid credentials' }, 401);
  });

  app.post('/api/admin/logout', async (c) => {
    const isLocalhost = c.req.header('Host')?.includes('localhost') || c.req.header('Host')?.includes('127.0.0.1');
    const secureFlag = isLocalhost ? '' : ' Secure;';
    c.header('Set-Cookie', `auth=; HttpOnly;${secureFlag} SameSite=Lax; Path=/; Max-Age=0`);
    return ok(c, { message: 'Logout successful' });
  });

  // Check auth status by verifying cookie
  app.get('/api/admin/check', async (c) => {
    const cookie = c.req.header('Cookie') || '';
    const isAuthenticated = cookie.includes('auth=true');
    return c.json({ success: true, data: { isAuthenticated } });
  });
  // ARTICLES
  app.get('/api/articles', async (c) => {
    try {
      const includeDrafts = c.req.query('include_drafts') === 'true';
      const statusFilter = includeDrafts ? '' : "WHERE (status = 'published' OR status IS NULL)";
      
      const { results } = await c.env.DB.prepare(
        `SELECT * FROM articles ${statusFilter} ORDER BY date DESC`
      ).all<Article>();
      return ok(c, { items: results || [], pagination: { total: results?.length || 0 } });
    } catch (error) {
      console.error('Failed to fetch articles:', error);
      return bad(c, 'Failed to fetch articles');
    }
  });
  
  app.get('/api/articles/:slug', async (c) => {
    const slug = c.req.param('slug');
    const includeDrafts = c.req.query('include_drafts') === 'true';
    
    // Validate slug format
    if (!isValidSlug(slug)) {
      return bad(c, 'Invalid slug format. Use lowercase alphanumeric with hyphens only.');
    }
    
    try {
      // Filter by status unless include_drafts is true (for admin)
      const statusFilter = includeDrafts ? '' : "AND (status = 'published' OR status IS NULL)";
      const { results } = await c.env.DB.prepare(
        `SELECT * FROM articles WHERE slug = ? ${statusFilter}`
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
      const status = articleData.status || 'published';
      await c.env.DB.prepare(
        `INSERT INTO articles (id, slug, title, author, date, imageUrl, excerpt, content, status, category)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        articleData.id,
        articleData.slug,
        articleData.title,
        articleData.author,
        articleData.date,
        articleData.imageUrl || '',
        articleData.excerpt,
        articleData.content,
        status,
        articleData.category || null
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
      const bindValues: (string | number | boolean | null)[] = [];
      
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
      if (articleData.status !== undefined) {
        updateFields.push('status = ?');
        bindValues.push(articleData.status);
      }
      if (articleData.category !== undefined) {
        updateFields.push('category = ?');
        bindValues.push(articleData.category || null);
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
  // GALLERY - with pagination support for thousands of images
  app.get('/api/gallery', async (c) => {
    try {
      const url = new URL(c.req.url);
      const limit = Math.min(parseInt(url.searchParams.get('limit') || '50'), 100);
      const cursor = url.searchParams.get('cursor'); // Use created_at as cursor
      
      let query = 'SELECT * FROM gallery_images';
      const params: string[] = [];
      
      if (cursor) {
        query += ' WHERE created_at < ?';
        params.push(cursor);
      }
      
      query += ' ORDER BY created_at DESC LIMIT ?';
      params.push(String(limit + 1)); // Fetch one extra to check if there's more
      
      const stmt = c.env.DB.prepare(query);
      const { results } = await stmt.bind(...params).all<GalleryImage>();
      
      const items = results || [];
      const hasMore = items.length > limit;
      const data = hasMore ? items.slice(0, limit) : items;
      const nextCursor = hasMore && data.length > 0 ? data[data.length - 1].created_at : null;
      
      // Also return total count for UI
      const { results: countResult } = await c.env.DB.prepare(
        'SELECT COUNT(*) as total FROM gallery_images'
      ).all<{ total: number }>();
      const total = countResult?.[0]?.total || 0;
      
      return ok(c, {
        items: data,
        nextCursor,
        hasMore,
        total,
      });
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
      const bindValues: (string | number | boolean | null)[] = [];
      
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