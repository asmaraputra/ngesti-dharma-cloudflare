import { Hono } from 'hono';
import type { Env } from '../core-utils';
import { ok, bad, notFound, sanitizeString, isValidUrl, isValidImageExtension } from '../core-utils';
import type { GalleryImage } from '@shared/types';

export function galleryRoutes(app: Hono<{ Bindings: Env }>) {
  app.get('/gallery', async (c) => {
    try {
      const url = new URL(c.req.url);
      const limitRaw = url.searchParams.get('limit');
      const randomRaw = url.searchParams.get('random');

      const limit = limitRaw ? Math.min(Math.max(Number.parseInt(limitRaw, 10) || 0, 1), 100) : null;
      const isRandom = randomRaw === '1' || randomRaw === 'true';

      if (isRandom && limit) {
        const { results: countResult } = await c.env.DB.prepare(
          'SELECT COUNT(*) as total FROM gallery_images'
        ).all<{ total: number }>();

        const total = countResult?.[0]?.total ?? 0;
        if (total === 0) return ok(c, []);

        const maxOffset = Math.max(0, total - limit);
        const offset = maxOffset === 0 ? 0 : Math.floor(Math.random() * (maxOffset + 1));

        const { results } = await c.env.DB.prepare(
          'SELECT * FROM gallery_images ORDER BY created_at DESC LIMIT ? OFFSET ?'
        )
          .bind(limit, offset)
          .all<GalleryImage>();

        return ok(c, results || []);
      }

      if (limit) {
        const { results } = await c.env.DB.prepare(
          'SELECT * FROM gallery_images ORDER BY created_at DESC LIMIT ?'
        )
          .bind(limit)
          .all<GalleryImage>();
        return ok(c, results || []);
      }

      const { results } = await c.env.DB.prepare(
        'SELECT * FROM gallery_images ORDER BY created_at DESC'
      ).all<GalleryImage>();
      return ok(c, results || []);
    } catch (error) {
      console.error('Failed to fetch gallery images:', error);
      return bad(c, 'Failed to fetch gallery images');
    }
  });

  app.post('/gallery', async (c) => {
    const imageData = await c.req.json<Omit<GalleryImage, 'id'>>();

    if (!imageData.src || !imageData.alt) {
      return bad(c, 'Image source URL and alt text are required');
    }

    if (!isValidUrl(imageData.src)) {
      return bad(c, 'Invalid or untrusted image URL');
    }

    if (!isValidImageExtension(imageData.src)) {
      return bad(c, 'Invalid image file type. Allowed: jpg, jpeg, png, gif, webp');
    }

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

  app.put('/gallery/:id', async (c) => {
    const id = c.req.param('id');
    const imageData = await c.req.json<Partial<GalleryImage>>();

    if (imageData.src) {
      if (!isValidUrl(imageData.src)) {
        return bad(c, 'Invalid or untrusted image URL');
      }
      if (!isValidImageExtension(imageData.src)) {
        return bad(c, 'Invalid image file type. Allowed: jpg, jpeg, png, gif, webp');
      }
    }

    if (imageData.alt) {
      imageData.alt = sanitizeString(imageData.alt);
      if (imageData.alt.length === 0) {
        return bad(c, 'Alt text cannot be empty');
      }
    }

    try {
      const { results } = await c.env.DB.prepare(
        'SELECT * FROM gallery_images WHERE id = ?'
      ).bind(id).all<GalleryImage>();

      if (!results || results.length === 0) {
        return notFound(c, 'Image not found');
      }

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

  app.delete('/gallery/:id', async (c) => {
    const id = c.req.param('id');

    try {
      console.log(`[DELETE] Attempting to delete gallery image with id: ${id}`);
      
      const result = await c.env.DB.prepare(
        'DELETE FROM gallery_images WHERE id = ?'
      ).bind(id).run();

      console.log(`[DELETE] Result from database:`, result);
      
      if (!result.success) {
        console.error(`[DELETE] Database operation failed:`, result);
        return bad(c, 'Failed to delete image from database');
      }

      // Check if any rows were affected
      const changes = result.meta?.changes ?? 0;
      console.log(`[DELETE] Rows affected: ${changes}`);

      if (changes === 0) {
        return notFound(c, 'Image not found');
      }
      
      return ok(c, { id, deleted: true });
    } catch (error) {
      console.error('[DELETE] Exception caught:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      return bad(c, `Failed to delete gallery image: ${errorMessage}`);
    }
  });
}
