import { Hono } from "hono";
import type { Env } from './core-utils';
import { UserEntity, ChatBoardEntity, ArticleEntity, GalleryImageEntity } from "./entities";
import { ok, bad, notFound, isStr } from './core-utils';
import type { Article } from "@shared/types";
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
  // USERS (Demo)
  app.get('/api/users', async (c) => {
    await UserEntity.ensureSeed(c.env);
    const cq = c.req.query('cursor');
    const lq = c.req.query('limit');
    const page = await UserEntity.list(c.env, cq ?? null, lq ? Math.max(1, (Number(lq) | 0)) : undefined);
    return ok(c, page);
  });
  app.post('/api/users', async (c) => {
    const { name } = (await c.req.json()) as { name?: string };
    if (!name?.trim()) return bad(c, 'name required');
    return ok(c, await UserEntity.create(c.env, { id: crypto.randomUUID(), name: name.trim() }));
  });
  // CHATS (Demo)
  app.get('/api/chats', async (c) => {
    await ChatBoardEntity.ensureSeed(c.env);
    const cq = c.req.query('cursor');
    const lq = c.req.query('limit');
    const page = await ChatBoardEntity.list(c.env, cq ?? null, lq ? Math.max(1, (Number(lq) | 0)) : undefined);
    return ok(c, page);
  });
  app.post('/api/chats', async (c) => {
    const { title } = (await c.req.json()) as { title?: string };
    if (!title?.trim()) return bad(c, 'title required');
    const created = await ChatBoardEntity.create(c.env, { id: crypto.randomUUID(), title: title.trim(), messages: [] });
    return ok(c, { id: created.id, title: created.title });
  });
  // MESSAGES (Demo)
  app.get('/api/chats/:chatId/messages', async (c) => {
    const chat = new ChatBoardEntity(c.env, c.req.param('chatId'));
    if (!await chat.exists()) return notFound(c, 'chat not found');
    return ok(c, await chat.listMessages());
  });
  app.post('/api/chats/:chatId/messages', async (c) => {
    const chatId = c.req.param('chatId');
    const { userId, text } = (await c.req.json()) as { userId?: string; text?: string };
    if (!isStr(userId) || !text?.trim()) return bad(c, 'userId and text required');
    const chat = new ChatBoardEntity(c.env, chatId);
    if (!await chat.exists()) return notFound(c, 'chat not found');
    return ok(c, await chat.sendMessage(userId, text.trim()));
  });
}