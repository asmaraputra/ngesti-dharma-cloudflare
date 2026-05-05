// @vitest-environment node
import { Hono } from 'hono';
import { describe, expect, it, vi } from 'vitest';
import { createSession } from '../middleware/auth';
import { authRoutes } from '../routes/auth';
import { articleRoutes } from '../routes/articles';
import { bookRoutes } from '../routes/books';

interface TestArticle {
  id: string;
  slug: string;
  title: string;
  author: string;
  date: string;
  imageUrl: string;
  excerpt: string;
  content: string;
  status?: 'draft' | 'published';
}

interface TestBook {
  id: string;
  slug: string;
  title: string;
  coverKey: string;
  pdfKey: string;
  status: 'published' | 'private';
  pageImageManifestKey?: string | null;
  pageImageReady?: number | null;
  pageImageVersion?: number | null;
  created_at: string;
  updated_at: string;
}

type RateLimitRecord = { count: number; reset_at: number };

class FakeDb {
  constructor(
    public articles: TestArticle[] = [],
    public books: TestBook[] = [],
    public rateLimits = new Map<string, RateLimitRecord>(),
  ) {}

  prepare(sql: string) {
    return {
      bind: (...params: unknown[]) => {
        return {
          all: async <T>() => {
            if (sql.includes('SELECT count, reset_at FROM rate_limits')) {
              const key = String(params[0]);
              const record = this.rateLimits.get(key);
              return { results: record ? [record] : [] as T[] };
            }

            if (sql.includes('SELECT * FROM articles WHERE slug = ?')) {
              const slug = String(params[0]);
              const onlyPublished = sql.includes("(status = 'published' OR status IS NULL)");
              const results = this.articles.filter((article) => {
                if (article.slug !== slug) return false;
                if (!onlyPublished) return true;
                return article.status === 'published' || article.status == null;
              });
              return { results: results as T[] };
            }

            if (sql.includes('FROM articles') && sql.includes('COUNT(*) OVER() as _total')) {
              const onlyPublished = sql.includes("(status = 'published' OR status IS NULL)");
              const filtered = this.articles.filter((article) =>
                onlyPublished ? article.status === 'published' || article.status == null : true,
              );
              const mapped = filtered.map((article) => ({ ...article, _total: filtered.length }));
              return { results: mapped as T[] };
            }

            if (sql.includes('SELECT * FROM books WHERE slug = ?')) {
              const slug = String(params[0]);
              const results = this.books.filter((book) => book.slug === slug);
              return { results: results as T[] };
            }

            throw new Error(`Unhandled SQL all(): ${sql}`);
          },

          run: async () => {
            if (sql.includes('INSERT OR REPLACE INTO rate_limits')) {
              const [key, count, resetAt] = params as [string, number, number];
              this.rateLimits.set(key, { count, reset_at: resetAt });
              return { success: true, meta: { changes: 1 } };
            }

            if (sql.includes('UPDATE rate_limits SET count = count + 1 WHERE key = ?')) {
              const key = String(params[0]);
              const record = this.rateLimits.get(key);
              if (!record) throw new Error(`Missing rate limit record for ${key}`);
              this.rateLimits.set(key, { ...record, count: record.count + 1 });
              return { success: true, meta: { changes: 1 } };
            }

            if (sql.includes('DELETE FROM books WHERE slug = ?')) {
              const slug = String(params[0]);
              const before = this.books.length;
              this.books = this.books.filter((book) => book.slug !== slug);
              return { success: true, meta: { changes: before - this.books.length } };
            }

            throw new Error(`Unhandled SQL run(): ${sql}`);
          },
        };
      },
    };
  }
}

type RangeShape = { offset?: number; length?: number; suffix?: number };

class FakeR2Bucket {
  public deletedKeys: string[] = [];

  constructor(private readonly objects = new Map<string, Uint8Array>()) {}

  async get(key: string, options?: { range?: Headers | RangeShape }) {
    const source = this.objects.get(key);
    if (!source) return null;

    const resolved = this.resolveRange(source, options?.range);
    const slice = source.slice(resolved.offset, resolved.end + 1);
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(slice);
        controller.close();
      },
    });

    return {
      size: source.byteLength,
      body,
      range: { offset: resolved.offset, length: slice.byteLength },
      httpMetadata: {
        contentType: key.endsWith('.json')
          ? 'application/json'
          : key.endsWith('.webp')
            ? 'image/webp'
            : 'application/pdf',
      },
    };
  }

  async delete(key: string) {
    this.deletedKeys.push(key);
    this.objects.delete(key);
  }

  private resolveRange(source: Uint8Array, input?: Headers | RangeShape) {
    const defaultRange = { offset: 0, end: source.byteLength - 1 };
    if (!input) return defaultRange;

    const rangeHeader = input instanceof Headers ? input.get('range') : null;
    if (rangeHeader) {
      const match = /^bytes=(\d+)-(\d+)?$/i.exec(rangeHeader.trim());
      if (match) {
        const offset = Number.parseInt(match[1], 10);
        const end = match[2] ? Number.parseInt(match[2], 10) : source.byteLength - 1;
        return {
          offset: Math.min(offset, source.byteLength - 1),
          end: Math.min(end, source.byteLength - 1),
        };
      }
    }

    if (input instanceof Headers) return defaultRange;

    if (typeof input.suffix === 'number') {
      const length = Math.min(input.suffix, source.byteLength);
      return { offset: source.byteLength - length, end: source.byteLength - 1 };
    }

    const offset = Math.max(0, input.offset ?? 0);
    const length = input.length ?? source.byteLength - offset;
    return {
      offset: Math.min(offset, source.byteLength - 1),
      end: Math.min(offset + length - 1, source.byteLength - 1),
    };
  }
}

function createTestApp(env: Record<string, unknown>) {
  const app = new Hono();
  authRoutes(app as never);
  articleRoutes(app as never);
  bookRoutes(app as never);
  return {
    app,
    env,
  };
}

async function issueSessionCookie(env: Record<string, unknown>) {
  const token = await createSession({ env } as never);
  return `session=${token}`;
}

describe('worker routes regressions', () => {
  it('does not expose drafts publicly via include_drafts=true', async () => {
    const env = {
      DB: new FakeDb([
        {
          id: 'published-post',
          slug: 'published-post',
          title: 'Published',
          author: 'Admin',
          date: '2026-04-28',
          imageUrl: '/cover.webp',
          excerpt: 'excerpt',
          content: 'content',
          status: 'published',
        },
        {
          id: 'draft-post',
          slug: 'draft-post',
          title: 'Draft',
          author: 'Admin',
          date: '2026-04-28',
          imageUrl: '/cover.webp',
          excerpt: 'excerpt',
          content: 'content',
          status: 'draft',
        },
      ]),
      R2_IMAGES: new FakeR2Bucket(),
      AI: { run: vi.fn() },
      ASSETS: {},
      ADMIN_PASSWORD: 'secret-password',
      RECAPTCHA_ENABLED: 'false',
      SESSION_SECRET: 'session-secret',
    };

    const { app } = createTestApp(env);
    const response = await app.request('http://localhost/articles?include_drafts=true', {}, env);
    const payload = await response.json() as { data: { items: TestArticle[] } };

    expect(response.status).toBe(200);
    expect(payload.data.items.map((item) => item.slug)).toEqual(['published-post']);
  });

  it('allows authenticated admin to fetch draft article detail', async () => {
    const env = {
      DB: new FakeDb([
        {
          id: 'draft-post',
          slug: 'draft-post',
          title: 'Draft',
          author: 'Admin',
          date: '2026-04-28',
          imageUrl: '/cover.webp',
          excerpt: 'excerpt',
          content: 'content',
          status: 'draft',
        },
      ]),
      R2_IMAGES: new FakeR2Bucket(),
      AI: { run: vi.fn() },
      ASSETS: {},
      ADMIN_PASSWORD: 'secret-password',
      RECAPTCHA_ENABLED: 'false',
      SESSION_SECRET: 'session-secret',
    };

    const { app } = createTestApp(env);
    const cookie = await issueSessionCookie(env);
    const response = await app.request(
      'http://localhost/articles/draft-post',
      { headers: { Cookie: cookie } },
      env,
    );
    const payload = await response.json() as { data: TestArticle };

    expect(response.status).toBe(200);
    expect(payload.data.slug).toBe('draft-post');
  });

  it('keeps the login rate limit active for more than one second', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-04-28T00:00:00Z'));

    const env = {
      DB: new FakeDb(),
      R2_IMAGES: new FakeR2Bucket(),
      AI: { run: vi.fn() },
      ASSETS: {},
      ADMIN_PASSWORD: 'secret-password',
      RECAPTCHA_ENABLED: 'false',
      SESSION_SECRET: 'session-secret',
    };

    const { app } = createTestApp(env);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await app.request(
        'http://localhost/admin/login',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: 'wrong-password' }),
        },
        env,
      );

      expect(response.status).toBe(401);
    }

    const blocked = await app.request(
      'http://localhost/admin/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: 'wrong-password' }),
      },
      env,
    );

    expect(blocked.status).toBe(429);

    vi.advanceTimersByTime(1000);

    const stillBlocked = await app.request(
      'http://localhost/admin/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: 'wrong-password' }),
      },
      env,
    );

    expect(stillBlocked.status).toBe(429);

    vi.useRealTimers();
  });

  it('serves PDF byte ranges with 206 responses', async () => {
    const env = {
      DB: new FakeDb([], [
        {
          id: 'sample-book',
          slug: 'sample-book',
          title: 'Sample Book',
          coverKey: 'books/covers/sample.webp',
          pdfKey: 'books/pdf/sample.pdf',
          status: 'published',
          created_at: '2026-04-28 10:00:00',
          updated_at: '2026-04-28 10:00:00',
        },
      ]),
      R2_IMAGES: new FakeR2Bucket(
        new Map([['books/pdf/sample.pdf', new TextEncoder().encode('abcdef')]]),
      ),
      AI: { run: vi.fn() },
      ASSETS: {},
      ADMIN_PASSWORD: 'secret-password',
      RECAPTCHA_ENABLED: 'false',
      SESSION_SECRET: 'session-secret',
    };

    const { app } = createTestApp(env);
    const response = await app.request(
      'http://localhost/books/sample-book/pdf',
      { headers: { Range: 'bytes=0-2' } },
      env,
    );

    expect(response.status).toBe(206);
    expect(response.headers.get('Content-Range')).toBe('bytes 0-2/6');
    expect(response.headers.get('Accept-Ranges')).toBe('bytes');
    expect(await response.text()).toBe('abc');
  });

  it('serves published page image manifests publicly', async () => {
    const manifest = JSON.stringify({
      version: 1,
      pages: [
        {
          index: 0,
          key: 'books/pages/sample-book/v1/page-1.webp',
          thumbKey: 'books/pages/sample-book/v1/thumb-1.webp',
          width: 1200,
          height: 1600,
          size: 1234,
          contentType: 'image/webp',
        },
      ],
    });
    const env = {
      DB: new FakeDb([], [
        {
          id: 'sample-book',
          slug: 'sample-book',
          title: 'Sample Book',
          coverKey: 'books/covers/sample.webp',
          pdfKey: 'books/pdf/sample.pdf',
          status: 'published',
          pageImageManifestKey: 'books/pages/sample-book/v1/manifest.json',
          pageImageReady: 1,
          pageImageVersion: 1,
          created_at: '2026-04-28 10:00:00',
          updated_at: '2026-04-28 10:00:00',
        },
      ]),
      R2_IMAGES: new FakeR2Bucket(
        new Map([['books/pages/sample-book/v1/manifest.json', new TextEncoder().encode(manifest)]]),
      ),
      AI: { run: vi.fn() },
      ASSETS: {},
      ADMIN_PASSWORD: 'secret-password',
      RECAPTCHA_ENABLED: 'false',
      SESSION_SECRET: 'session-secret',
    };

    const { app } = createTestApp(env);
    const response = await app.request('http://localhost/books/sample-book/pages', {}, env);
    const payload = await response.json() as { data: { pages: Array<{ imageUrl: string; thumbUrl: string }> } };

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toContain('public');
    expect(payload.data.pages[0].imageUrl).toBe('/api/v1/books/sample-book/pages/1');
    expect(payload.data.pages[0].thumbUrl).toBe('/api/v1/books/sample-book/pages/1?thumb=true');
  });

  it('does not expose private page image manifests publicly', async () => {
    const env = {
      DB: new FakeDb([], [
        {
          id: 'private-book',
          slug: 'private-book',
          title: 'Private Book',
          coverKey: 'books/covers/private.webp',
          pdfKey: 'books/pdf/private.pdf',
          status: 'private',
          pageImageManifestKey: 'books/pages/private-book/v1/manifest.json',
          pageImageReady: 1,
          pageImageVersion: 1,
          created_at: '2026-04-28 10:00:00',
          updated_at: '2026-04-28 10:00:00',
        },
      ]),
      R2_IMAGES: new FakeR2Bucket(),
      AI: { run: vi.fn() },
      ASSETS: {},
      ADMIN_PASSWORD: 'secret-password',
      RECAPTCHA_ENABLED: 'false',
      SESSION_SECRET: 'session-secret',
    };

    const { app } = createTestApp(env);
    const response = await app.request('http://localhost/books/private-book/pages', {}, env);

    expect(response.status).toBe(404);
  });

  it('serves published page images with image headers', async () => {
    const manifest = JSON.stringify({
      version: 1,
      pages: [
        {
          index: 0,
          key: 'books/pages/sample-book/v1/page-1.webp',
          thumbKey: 'books/pages/sample-book/v1/thumb-1.webp',
          width: 1200,
          height: 1600,
          size: 3,
          contentType: 'image/webp',
        },
      ],
    });
    const env = {
      DB: new FakeDb([], [
        {
          id: 'sample-book',
          slug: 'sample-book',
          title: 'Sample Book',
          coverKey: 'books/covers/sample.webp',
          pdfKey: 'books/pdf/sample.pdf',
          status: 'published',
          pageImageManifestKey: 'books/pages/sample-book/v1/manifest.json',
          pageImageReady: 1,
          pageImageVersion: 1,
          created_at: '2026-04-28 10:00:00',
          updated_at: '2026-04-28 10:00:00',
        },
      ]),
      R2_IMAGES: new FakeR2Bucket(
        new Map([
          ['books/pages/sample-book/v1/manifest.json', new TextEncoder().encode(manifest)],
          ['books/pages/sample-book/v1/page-1.webp', new TextEncoder().encode('img')],
        ]),
      ),
      AI: { run: vi.fn() },
      ASSETS: {},
      ADMIN_PASSWORD: 'secret-password',
      RECAPTCHA_ENABLED: 'false',
      SESSION_SECRET: 'session-secret',
    };

    const { app } = createTestApp(env);
    const response = await app.request('http://localhost/books/sample-book/pages/1', {}, env);

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('image/webp');
    expect(response.headers.get('Cache-Control')).toContain('public');
    expect(await response.text()).toBe('img');
  });

  it('does not expose private page images publicly', async () => {
    const manifest = JSON.stringify({
      version: 1,
      pages: [
        {
          index: 0,
          key: 'books/pages/private-book/v1/page-1.webp',
          thumbKey: 'books/pages/private-book/v1/thumb-1.webp',
          width: 1200,
          height: 1600,
          size: 3,
          contentType: 'image/webp',
        },
      ],
    });
    const env = {
      DB: new FakeDb([], [
        {
          id: 'private-book',
          slug: 'private-book',
          title: 'Private Book',
          coverKey: 'books/covers/private.webp',
          pdfKey: 'books/pdf/private.pdf',
          status: 'private',
          pageImageManifestKey: 'books/pages/private-book/v1/manifest.json',
          pageImageReady: 1,
          pageImageVersion: 1,
          created_at: '2026-04-28 10:00:00',
          updated_at: '2026-04-28 10:00:00',
        },
      ]),
      R2_IMAGES: new FakeR2Bucket(
        new Map([
          ['books/pages/private-book/v1/manifest.json', new TextEncoder().encode(manifest)],
          ['books/pages/private-book/v1/page-1.webp', new TextEncoder().encode('img')],
        ]),
      ),
      AI: { run: vi.fn() },
      ASSETS: {},
      ADMIN_PASSWORD: 'secret-password',
      RECAPTCHA_ENABLED: 'false',
      SESSION_SECRET: 'session-secret',
    };

    const { app } = createTestApp(env);
    const response = await app.request('http://localhost/books/private-book/pages/1', {}, env);

    expect(response.status).toBe(404);
  });

  it('deletes page image assets when deleting a book', async () => {
    const manifest = JSON.stringify({
      version: 1,
      pages: [
        {
          index: 0,
          key: 'books/pages/sample-book/v1/page-1.webp',
          thumbKey: 'books/pages/sample-book/v1/thumb-1.webp',
          width: 1200,
          height: 1600,
          size: 3,
          contentType: 'image/webp',
        },
      ],
    });
    const r2 = new FakeR2Bucket(
      new Map([
        ['books/covers/sample.webp', new TextEncoder().encode('cover')],
        ['books/pdf/sample.pdf', new TextEncoder().encode('pdf')],
        ['books/pages/sample-book/v1/manifest.json', new TextEncoder().encode(manifest)],
        ['books/pages/sample-book/v1/page-1.webp', new TextEncoder().encode('page')],
        ['books/pages/sample-book/v1/thumb-1.webp', new TextEncoder().encode('thumb')],
      ]),
    );
    const env = {
      DB: new FakeDb([], [
        {
          id: 'sample-book',
          slug: 'sample-book',
          title: 'Sample Book',
          coverKey: 'books/covers/sample.webp',
          pdfKey: 'books/pdf/sample.pdf',
          status: 'published',
          pageImageManifestKey: 'books/pages/sample-book/v1/manifest.json',
          pageImageReady: 1,
          pageImageVersion: 1,
          created_at: '2026-04-28 10:00:00',
          updated_at: '2026-04-28 10:00:00',
        },
      ]),
      R2_IMAGES: r2,
      AI: { run: vi.fn() },
      ASSETS: {},
      ADMIN_PASSWORD: 'secret-password',
      RECAPTCHA_ENABLED: 'false',
      SESSION_SECRET: 'session-secret',
    };

    const { app } = createTestApp(env);
    const cookie = await issueSessionCookie(env);
    const response = await app.request(
      'http://localhost/books/sample-book',
      { method: 'DELETE', headers: { Cookie: cookie } },
      env,
    );

    expect(response.status).toBe(200);
    expect(r2.deletedKeys).toEqual(expect.arrayContaining([
      'books/covers/sample.webp',
      'books/pdf/sample.pdf',
      'books/pages/sample-book/v1/manifest.json',
      'books/pages/sample-book/v1/page-1.webp',
      'books/pages/sample-book/v1/thumb-1.webp',
    ]));
  });
});
