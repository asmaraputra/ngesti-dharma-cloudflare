import { Hono } from 'hono';
import { Env, ok, bad } from '../core-utils';

interface Category {
  id: string;
  name: string;
  created_at?: string;
}

export function categoryRoutes(app: Hono<{ Bindings: Env }>) {
  // Get all categories
  app.get('/categories', async (c) => {
    try {
      const { results } = await c.env.DB.prepare(
        'SELECT * FROM categories ORDER BY name ASC'
      ).all<Category>();
      
      return ok(c, results || []);
    } catch (error) {
      console.error('[CATEGORIES ERROR]', error);
      return bad(c, 'Gagal memuat kategori');
    }
  });

  // Add new category
  app.post('/categories', async (c) => {
    try {
      const { name } = await c.req.json<{ name: string }>();
      
      if (!name || name.trim().length < 2) {
        return bad(c, 'Nama kategori minimal 2 karakter');
      }

      const trimmedName = name.trim();
      const id = crypto.randomUUID();

      // Check if category already exists
      const { results: existing } = await c.env.DB.prepare(
        'SELECT id FROM categories WHERE LOWER(name) = LOWER(?)'
      ).bind(trimmedName).all();

      if (existing && existing.length > 0) {
        return bad(c, 'Kategori sudah ada');
      }

      await c.env.DB.prepare(
        'INSERT INTO categories (id, name) VALUES (?, ?)'
      ).bind(id, trimmedName).run();

      const newCategory: Category = { id, name: trimmedName };
      return ok(c, newCategory);
    } catch (error) {
      console.error('[CATEGORIES ERROR]', error);
      return bad(c, 'Gagal menambah kategori');
    }
  });

  // Delete category
  app.delete('/categories/:id', async (c) => {
    try {
      const id = c.req.param('id');
      
      await c.env.DB.prepare(
        'DELETE FROM categories WHERE id = ?'
      ).bind(id).run();

      return ok(c, { deleted: true });
    } catch (error) {
      console.error('[CATEGORIES ERROR]', error);
      return bad(c, 'Gagal menghapus kategori');
    }
  });
}
