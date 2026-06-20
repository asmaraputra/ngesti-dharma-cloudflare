import { swaggerUI } from '@hono/swagger-ui';
import type { Hono } from 'hono';
import type { Env } from './core-utils';

const openApiSpec = {
  openapi: '3.0.0',
  info: {
    version: '1.0.0',
    title: 'Pura Ngesti Dharma API',
    description: 'RESTful API for Pura Ngesti Dharma digital sanctuary',
  },
  servers: [
    {
      url: 'https://ngesti-dharma.asmara-putra.workers.dev',
      description: 'Production server',
    },
    {
      url: 'http://localhost:3000',
      description: 'Development server',
    },
  ],
  paths: {
    '/api/v1/health': {
      get: {
        summary: 'Health check endpoint',
        responses: {
          '200': {
            description: 'Service is healthy',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    data: {
                      type: 'object',
                      properties: {
                        status: { type: 'string' },
                        timestamp: { type: 'string' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/articles': {
      get: {
        summary: 'Get all articles',
        parameters: [
          {
            name: 'page',
            in: 'query',
            schema: { type: 'integer', default: 1 },
            description: 'Page number',
          },
          {
            name: 'limit',
            in: 'query',
            schema: { type: 'integer', default: 10 },
            description: 'Items per page',
          },
        ],
        responses: {
          '200': {
            description: 'List of articles',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    data: {
                      type: 'object',
                      properties: {
                        items: {
                          type: 'array',
                          items: { $ref: '#/components/schemas/Article' },
                        },
                        pagination: {
                          type: 'object',
                          properties: {
                            page: { type: 'integer' },
                            limit: { type: 'integer' },
                            total: { type: 'integer' },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      post: {
        summary: 'Create new article',
        security: [{ adminAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Article' },
            },
          },
        },
        responses: {
          '200': {
            description: 'Article created',
          },
          '400': {
            description: 'Bad request',
          },
        },
      },
    },
    '/api/v1/articles/{slug}': {
      get: {
        summary: 'Get article by slug',
        parameters: [
          {
            name: 'slug',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: {
          '200': {
            description: 'Article found',
          },
          '404': {
            description: 'Article not found',
          },
        },
      },
      put: {
        summary: 'Update article',
        security: [{ adminAuth: [] }],
        parameters: [
          {
            name: 'slug',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: {
          '200': {
            description: 'Article updated',
          },
        },
      },
      delete: {
        summary: 'Delete article',
        security: [{ adminAuth: [] }],
        parameters: [
          {
            name: 'slug',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: {
          '200': {
            description: 'Article deleted',
          },
        },
      },
    },
    '/api/v1/gallery': {
      get: {
        summary: 'Get all gallery images',
        responses: {
          '200': {
            description: 'List of images',
          },
        },
      },
      post: {
        summary: 'Upload new image',
        security: [{ adminAuth: [] }],
        responses: {
          '200': {
            description: 'Image uploaded',
          },
        },
      },
    },
    '/api/v1/admin/login': {
      post: {
        summary: 'Admin login',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  password: { type: 'string' },
                  turnstileToken: { type: 'string' },
                },
                required: ['password'],
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Login successful',
          },
          '401': {
            description: 'Invalid credentials',
          },
        },
      },
    },
  },
  components: {
    schemas: {
      Article: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          slug: { type: 'string' },
          title: { type: 'string' },
          author: { type: 'string' },
          date: { type: 'string' },
          imageUrl: { type: 'string' },
          excerpt: { type: 'string' },
          content: { type: 'string' },
        },
        required: ['slug', 'title'],
      },
      GalleryImage: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          src: { type: 'string' },
          alt: { type: 'string' },
        },
      },
    },
    securitySchemes: {
      adminAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'auth',
      },
    },
  },
};

export function setupApiDocs(app: Hono<{ Bindings: Env }>) {
	// Only expose API docs in development environment
	// In production, protect docs behind admin auth to prevent API surface disclosure
	app.get('/api/openapi.json', async (c) => {
		const hostname = new URL(c.req.url).hostname;
		const isProduction = hostname !== "localhost" && hostname !== "127.0.0.1";
		if (isProduction) {
			return c.json({ success: false, error: 'Not found' }, 404);
		}
		return c.json(openApiSpec);
	});

	app.get('/api/docs', async (c) => {
		const hostname = new URL(c.req.url).hostname;
		const isProduction = hostname !== "localhost" && hostname !== "127.0.0.1";
		if (isProduction) {
			return c.json({ success: false, error: 'Not found' }, 404);
		}
		return swaggerUI({ url: '/api/openapi.json' })(c);
	});

	return app;
}
