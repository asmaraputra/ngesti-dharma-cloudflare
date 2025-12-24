import { Hono } from 'hono';
import type { Env } from '../core-utils';
import { ok, bad, notFound, sanitizeString, sanitizeHtml, isValidUrl, isValidSlug } from '../core-utils';
import type { Article } from '@shared/types';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;

export function articleRoutes(app: Hono<{ Bindings: Env }>) {
  app.get('/articles', async (c) => {
    try {
      const page = parseInt(c.req.query('page') || String(DEFAULT_PAGE));
      const limit = parseInt(c.req.query('limit') || String(DEFAULT_LIMIT));
      const includeDrafts = c.req.query('include_drafts') === 'true';
      const search = c.req.query('search')?.trim() || '';
      const category = c.req.query('category')?.trim() || '';

      const offset = (page - 1) * limit;

      // Build WHERE conditions
      const conditions: string[] = [];
      const bindValues: (string | number)[] = [];

      if (!includeDrafts) {
        conditions.push("(status = 'published' OR status IS NULL)");
      }

      if (search) {
        conditions.push("(title LIKE ? OR excerpt LIKE ? OR content LIKE ?)");
        const searchPattern = `%${search}%`;
        bindValues.push(searchPattern, searchPattern, searchPattern);
      }

      if (category) {
        conditions.push("category = ?");
        bindValues.push(category);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      
      // Query articles
      const queryBindValues = [...bindValues, limit, offset];
      const { results: articles } = await c.env.DB.prepare(
        `SELECT * FROM articles ${whereClause} ORDER BY date DESC LIMIT ? OFFSET ?`
      ).bind(...queryBindValues).all<Article>();

      // Count total
      const { results: countResult } = await c.env.DB.prepare(
        `SELECT COUNT(*) as total FROM articles ${whereClause}`
      ).bind(...bindValues).all<{ total: number }>();

      const total = countResult?.[0]?.total || 0;

      return ok(c, {
        items: articles || [],
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      });
    } catch (error) {
      console.error('Failed to fetch articles:', error);
      return bad(c, 'Failed to fetch articles');
    }
  });

  app.get('/articles/:slug', async (c) => {
    const slug = c.req.param('slug');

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

  app.post('/articles', async (c) => {
    const articleData = await c.req.json<Article>();

    if (!articleData.slug || !articleData.title) {
      return bad(c, 'Slug and title are required');
    }

    if (!isValidSlug(articleData.slug)) {
      return bad(c, 'Invalid slug format. Use lowercase alphanumeric with hyphens only.');
    }

    articleData.title = sanitizeString(articleData.title);
    articleData.author = sanitizeString(articleData.author || '');
    articleData.excerpt = sanitizeString(articleData.excerpt || '');
    // Sanitize content to prevent XSS (using DOMPurify via sanitizeHtml)
    articleData.content = sanitizeHtml(articleData.content || '');

    if (articleData.imageUrl && !isValidUrl(articleData.imageUrl)) {
      return bad(c, 'Invalid or untrusted image URL');
    }

    try {
      const { results: existing } = await c.env.DB.prepare(
        'SELECT id FROM articles WHERE slug = ?'
      ).bind(articleData.slug).all();

      if (existing && existing.length > 0) {
        return bad(c, 'Article with this slug already exists');
      }

      articleData.id = articleData.slug;
      const status = articleData.status || 'published';
      await c.env.DB.prepare(
        `INSERT INTO articles (id, slug, title, author, date, imageUrl, excerpt, content, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        articleData.id,
        articleData.slug,
        articleData.title,
        articleData.author,
        articleData.date,
        articleData.imageUrl,
        articleData.excerpt,
        articleData.content,
        status
      ).run();

      return ok(c, articleData);
    } catch (error) {
      console.error('Failed to create article:', error);
      return bad(c, 'Failed to create article');
    }
  });

  app.put('/articles/:slug', async (c) => {
    const slug = c.req.param('slug');

    if (!isValidSlug(slug)) {
      return bad(c, 'Invalid slug format');
    }

    const articleData = await c.req.json<Partial<Article>>();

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
      const { results } = await c.env.DB.prepare(
        'SELECT * FROM articles WHERE slug = ?'
      ).bind(slug).all<Article>();

      if (!results || results.length === 0) {
        return notFound(c, 'Article not found');
      }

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
        // Sanitize content updates
        bindValues.push(sanitizeHtml(articleData.content));
      }
      if (articleData.status !== undefined) {
        updateFields.push('status = ?');
        bindValues.push(articleData.status);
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

  app.delete('/articles/:slug', async (c) => {
    const slug = c.req.param('slug');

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
}
