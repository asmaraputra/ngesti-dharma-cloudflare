import { Hono } from "hono";
import type { Env } from './core-utils';
import { ArticleEntity, GalleryImageEntity } from "./entities";
import { ok, bad, notFound } from './core-utils';
import type { Article, GalleryImage } from "@shared/types";
export function userRoutes(app: Hono<{ Bindings: Env }>) {
  app.get('/api/test', (c) => c.json({ success: true, data: { name: 'CF Workers Demo' }}));
  // ADMIN
  app.post('/api/admin/login', async (c) => {
    const { password } = await c.req.json<{ password?: string }>();
    // In a real-world application, use a secure, hashed password comparison and proper secret management.
    if (password === 'dharma_admin_2024') {
      return ok(c, { message: 'Login successful' });
    }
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
    const article = new ArticleEntity(c.env, slug);
    if (!(await article.exists())) {
      return notFound(c, 'Article not found');
    }
    return ok(c, await article.getState());
  });
  app.post('/api/articles', async (c) => {
    const articleData = await c.req.json<Article>();
    if (!articleData.slug || !articleData.title) {
      return bad(c, 'Slug and title are required');
    }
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
    const articleData = await c.req.json<Partial<Article>>();
    const article = new ArticleEntity(c.env, slug);
    if (!(await article.exists())) {
      return notFound(c, 'Article not found');
    }
    await article.patch(articleData);
    return ok(c, await article.getState());
  });
  app.delete('/api/articles/:slug', async (c) => {
    const slug = c.req.param('slug');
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
    if (!imageData.src || !imageData.alt) {
      return bad(c, 'Image source URL and alt text are required');
    }
    const newImage: GalleryImage = {
      id: crypto.randomUUID(),
      src: imageData.src,
      alt: imageData.alt,
    };
    const createdImage = await GalleryImageEntity.create(c.env, newImage);
    return ok(c, createdImage);
  });
  app.put('/api/gallery/:id', async (c) => {
    const id = c.req.param('id');
    const imageData = await c.req.json<Partial<GalleryImage>>();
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