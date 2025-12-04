import { Hono } from 'hono';
import { Env } from '../core-utils';

export function uploadRoutes(app: Hono<{ Bindings: Env }>) {
  // Upload image to R2 bucket
  app.post('/upload/image', async (c) => {
    try {
      if (!c.env.R2_IMAGES) {
        console.error('[UPLOAD ERROR] R2_IMAGES binding not available');
        return c.json({ 
          success: false, 
          error: 'Storage not configured. Please check R2 binding.' 
        }, 503);
      }

      const formData = await c.req.formData();
      const file = formData.get('file') as File | null;
      const folder = (formData.get('folder') as string) || 'uploads';

      if (!file) {
        return c.json({ success: false, error: 'No file provided' }, 400);
      }

      const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif'];
      if (!allowedTypes.includes(file.type)) {
        return c.json({ 
          success: false, 
          error: 'Invalid file type. Allowed: JPEG, PNG, GIF, WebP, AVIF' 
        }, 400);
      }

      const maxSize = 5 * 1024 * 1024;
      if (file.size > maxSize) {
        return c.json({ 
          success: false, 
          error: 'File too large. Maximum size: 5MB' 
        }, 400);
      }

      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const timestamp = Date.now();
      const randomStr = Math.random().toString(36).substring(2, 10);
      const filename = `${folder}/${timestamp}-${randomStr}.${ext}`;

      const arrayBuffer = await file.arrayBuffer();
      await c.env.R2_IMAGES.put(filename, arrayBuffer, {
        httpMetadata: {
          contentType: file.type,
          // Browser cache: 1 year immutable
          cacheControl: 'public, max-age=31536000, immutable',
        },
        customMetadata: {
          originalName: file.name,
          uploadedAt: new Date().toISOString(),
          // CDN cache hint (stored in metadata for reference)
          cdnCache: 'public, max-age=31536000, immutable',
        },
      });

      // Use R2 custom domain in production, fallback to Worker API route in dev
      // Check if request is from localhost (dev mode) - use local path for dev
      const host = c.req.header('host') || '';
      const isLocalDev = host.includes('localhost') || host.includes('127.0.0.1');
      const r2PublicUrl = c.env.R2_PUBLIC_URL || '';
      const imageUrl = (r2PublicUrl && !isLocalDev) ? `${r2PublicUrl}/${filename}` : `/api/images/${filename}`;

      return c.json({
        success: true,
        data: {
          url: imageUrl,
          filename,
          size: file.size,
          type: file.type,
        },
      });
    } catch (error) {
      console.error('[UPLOAD ERROR]', error);
      return c.json({ success: false, error: 'Upload failed' }, 500);
    }
  });

  // Serve optimized image from R2 with caching and optional transformation
  // Query params: ?w=width&q=quality&f=format (webp/avif/auto)
  app.get('/images/:path{.+}', async (c) => {
    try {
      if (!c.env.R2_IMAGES) {
        return c.json({ success: false, error: 'Storage not configured' }, 503);
      }

      const path = c.req.param('path');
      
      // Parse transformation query params
      const url = new URL(c.req.url);
      const width = url.searchParams.get('w');
      const quality = url.searchParams.get('q') || '80';
      const format = url.searchParams.get('f'); // webp, avif, or auto
      
      // Try to get from cache (include query params in cache key)
      let response: Response | undefined;
      const cacheKey = new Request(c.req.url);
      // @ts-expect-error - caches is available in Workers environment
      const cache = typeof caches !== 'undefined' ? caches.default : null;
      
      try {
        if (cache) {
          response = await cache.match(cacheKey);
        }
      } catch (e) {
        console.warn('[CACHE ERROR]', e);
      }
      
      if (response) {
        return response;
      }

      const object = await c.env.R2_IMAGES.get(path);

      if (!object) {
        return c.json({ success: false, error: 'Image not found' }, 404);
      }

      // Determine output format based on Accept header or query param
      const acceptHeader = c.req.header('Accept') || '';
      let outputFormat = format;
      if (format === 'auto' || !format) {
        if (acceptHeader.includes('image/avif')) {
          outputFormat = 'avif';
        } else if (acceptHeader.includes('image/webp')) {
          outputFormat = 'webp';
        }
      }

      const headers = new Headers();
      let contentType = object.httpMetadata?.contentType || 'image/jpeg';
      
      // If transformation params are provided and Cloudflare Image Resizing is available
      // Note: Image Resizing requires paid plan - fallback to original if not available
      if ((width || outputFormat) && c.req.raw.cf) {
        try {
          // Build transformation URL for Cloudflare Image Resizing
          // This uses the cf.image option which requires Image Resizing enabled
          const r2PublicUrl = c.env.R2_PUBLIC_URL || '';
          const imageUrl = r2PublicUrl ? `${r2PublicUrl}/${path}` : c.req.url.split('?')[0];
          
          const cfOptions: RequestInitCfProperties['image'] = {
            quality: parseInt(quality, 10),
          };
          
          if (width) {
            cfOptions.width = parseInt(width, 10);
            cfOptions.fit = 'scale-down'; // Don't upscale
          }
          
          if (outputFormat === 'webp') {
            cfOptions.format = 'webp';
            contentType = 'image/webp';
          } else if (outputFormat === 'avif') {
            cfOptions.format = 'avif';
            contentType = 'image/avif';
          }
          
          // Try Cloudflare Image Resizing
          const transformedResponse = await fetch(imageUrl, {
            cf: { image: cfOptions },
          });
          
          if (transformedResponse.ok) {
            headers.set('Content-Type', contentType);
            headers.set('Cache-Control', 'public, max-age=31536000, immutable');
            headers.set('CDN-Cache-Control', 'public, max-age=31536000, immutable');
            headers.set('Access-Control-Allow-Origin', '*');
            headers.set('Vary', 'Accept');
            headers.set('X-Image-Transformed', 'true');
            
            response = new Response(transformedResponse.body, { headers });
            
            if (cache) {
              c.executionCtx.waitUntil(cache.put(cacheKey, response.clone()));
            }
            
            return response;
          }
        } catch (transformError) {
          // Image Resizing not available or failed, fall through to serve original
          console.warn('[IMAGE TRANSFORM] Fallback to original:', transformError);
        }
      }

      // Serve original image (no transformation or transformation failed)
      headers.set('Content-Type', contentType);
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      headers.set('CDN-Cache-Control', 'public, max-age=31536000, immutable');
      headers.set('ETag', object.httpEtag);
      headers.set('X-R2-Size', object.size.toString());
      headers.set('Access-Control-Allow-Origin', '*');
      headers.set('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
      headers.set('Vary', 'Accept');

      response = new Response(object.body, { headers });
      
      try {
        if (cache) {
          c.executionCtx.waitUntil(cache.put(cacheKey, response.clone()));
        }
      } catch (e) {
        console.warn('[CACHE PUT ERROR]', e);
      }
      
      return response;
    } catch (error) {
      console.error('[IMAGE SERVE ERROR]', error);
      if (error instanceof Error) {
        console.error('Error details:', error.message, error.stack);
      }
      return c.json({ success: false, error: 'Failed to serve image' }, 500);
    }
  });

  // Delete image from R2 bucket
  app.delete('/upload/image/:path{.+}', async (c) => {
    try {
      if (!c.env.R2_IMAGES) {
        return c.json({ success: false, error: 'Storage not configured' }, 503);
      }

      const path = c.req.param('path');
      
      if (!path) {
        return c.json({ success: false, error: 'Path required' }, 400);
      }

      await c.env.R2_IMAGES.delete(path);

      // Purge from cache
      const cacheKey = new Request(`${new URL(c.req.url).origin}/api/images/${path}`);
      const cache = caches.default;
      await cache.delete(cacheKey);

      return c.json({ success: true });
    } catch (error) {
      console.error('[DELETE ERROR]', error);
      return c.json({ success: false, error: 'Delete failed' }, 500);
    }
  });

  // List images in a folder
  app.get('/upload/list/:folder', async (c) => {
    try {
      if (!c.env.R2_IMAGES) {
        return c.json({ success: false, error: 'Storage not configured' }, 503);
      }

      const folder = c.req.param('folder');
      const listed = await c.env.R2_IMAGES.list({ prefix: `${folder}/`, limit: 100 });

      const images = listed.objects.map(obj => ({
        key: obj.key,
        url: `/api/images/${obj.key}`,
        size: obj.size,
        uploaded: obj.uploaded,
      }));

      return c.json({ success: true, data: images });
    } catch (error) {
      console.error('[LIST ERROR]', error);
      return c.json({ success: false, error: 'Failed to list images' }, 500);
    }
  });
}
