import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { BookPageImageManifest } from '@shared/types';
import { PageTextureCache, type TextureTier } from '../utils/textureCache';

interface UsePageTexturesOptions {
  manifest: BookPageImageManifest;
  currentPage: number;
  /** When true, request HQ tier for the visible spread. */
  wantHQ: boolean;
  /** Number of pages preloaded ahead of currentPage (default 4). */
  preloadAhead?: number;
  /** Number of pages preloaded behind currentPage (default 2). */
  preloadBehind?: number;
  /** Pages outside this distance from currentPage are evicted. */
  evictAhead?: number;
  evictBehind?: number;
}

interface UsePageTexturesResult {
  /** Texture for a given page index, or null if no tier loaded yet. */
  getTexture: (pageIndex: number) => { texture: THREE.Texture; tier: TextureTier } | null;
  /** Map of page index → loaded tier (latest available). Triggers re-renders. */
  loadedTiers: Record<number, TextureTier>;
  /** Underlying cache, exposed for advanced callers (e.g. force-load thumb). */
  cache: PageTextureCache;
}

/**
 * Progressive texture loading strategy:
 *   1. Load all thumbnails immediately (low memory, fast first paint).
 *   2. Preload `page` (1699px) for currentPage ± window.
 *   3. When `wantHQ` is true, upgrade visible spread to `hq` (2400px).
 *   4. Pages outside the eviction window have their `page`/`hq` tiers
 *      released (KOREKSI-08); thumbs stay resident.
 */
export function usePageTextures({
  manifest,
  currentPage,
  wantHQ,
  preloadAhead = 4,
  preloadBehind = 2,
  evictAhead = 16,
  evictBehind = 8,
}: UsePageTexturesOptions): UsePageTexturesResult {
  const cacheRef = useRef<PageTextureCache | null>(null);
  if (!cacheRef.current) {
    cacheRef.current = new PageTextureCache(32);
  }
  const cache = cacheRef.current;

  // Disposal on unmount.
  useEffect(() => {
    return () => {
      cacheRef.current?.disposeAll();
      cacheRef.current = null;
    };
  }, []);

  const [loadedTiers, setLoadedTiers] = useState<Record<number, TextureTier>>({});
  const inFlightRef = useRef<Set<string>>(new Set());

  const totalPages = manifest.pageCount;
  const pages = manifest.pages;

  // Eager thumbnail load for all pages — happens once on manifest change.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (const page of pages) {
        if (cancelled) return;
        const k = `${page.index}:thumb`;
        if (cache.has({ pageIndex: page.index, tier: 'thumb' })) continue;
        if (inFlightRef.current.has(k)) continue;
        inFlightRef.current.add(k);
        try {
          await cache.load({ pageIndex: page.index, tier: 'thumb' }, page.thumbUrl);
          if (!cancelled) {
            setLoadedTiers((prev) => {
              if (prev[page.index]) return prev;
              return { ...prev, [page.index]: 'thumb' };
            });
          }
        } catch (error) {
          // Swallow; the shader will render a paper-white fallback.
          if (typeof console !== 'undefined') {
            console.warn('[WebGLFlipbook] thumb load failed', page.index + 1, error);
          }
        } finally {
          inFlightRef.current.delete(k);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pages, cache]);

  // Preload `page` tier around currentPage and upgrade to `hq` for visible spread when requested.
  useEffect(() => {
    let cancelled = false;
    const visibleSet = new Set<number>();
    visibleSet.add(currentPage);
    if (currentPage + 1 < totalPages) visibleSet.add(currentPage + 1);

    const windowSet = new Set<number>(visibleSet);
    for (let i = 1; i <= preloadAhead; i += 1) {
      const idx = currentPage + 1 + i;
      if (idx >= 0 && idx < totalPages) windowSet.add(idx);
    }
    for (let i = 1; i <= preloadBehind; i += 1) {
      const idx = currentPage - i;
      if (idx >= 0 && idx < totalPages) windowSet.add(idx);
    }

    const loadTier = async (pageIndex: number, tier: TextureTier, url: string) => {
      const k = `${pageIndex}:${tier}`;
      if (cache.has({ pageIndex, tier })) return;
      if (inFlightRef.current.has(k)) return;
      inFlightRef.current.add(k);
      try {
        await cache.load({ pageIndex, tier }, url);
        if (cancelled) return;
        setLoadedTiers((prev) => {
          const current = prev[pageIndex];
          // Don't downgrade tier; only upgrade.
          const rank = (t?: TextureTier) =>
            t === 'hq' ? 2 : t === 'page' ? 1 : t === 'thumb' ? 0 : -1;
          if (rank(tier) <= rank(current)) return prev;
          return { ...prev, [pageIndex]: tier };
        });
        // KOREKSI-08: dispose lower tier once higher is uploaded to GPU.
        if (tier === 'page') {
          cache.release({ pageIndex, tier: 'thumb' });
        } else if (tier === 'hq') {
          cache.release({ pageIndex, tier: 'page' });
        }
      } catch (error) {
        if (typeof console !== 'undefined') {
          console.warn(`[WebGLFlipbook] ${tier} load failed`, pageIndex + 1, error);
        }
      } finally {
        inFlightRef.current.delete(k);
      }
    };

    for (const idx of windowSet) {
      const meta = pages.find((p) => p.index === idx);
      if (!meta) continue;
      void loadTier(idx, 'page', meta.imageUrl);
    }

    if (wantHQ) {
      for (const idx of visibleSet) {
        const meta = pages.find((p) => p.index === idx);
        if (!meta || !meta.hqUrl) continue;
        void loadTier(idx, 'hq', meta.hqUrl);
      }
    }

    // Eviction: page+hq tiers outside the eviction window are released.
    const keepFrom = Math.max(0, currentPage - evictBehind);
    const keepTo = Math.min(totalPages - 1, currentPage + evictAhead);
    for (const meta of pages) {
      if (meta.index >= keepFrom && meta.index <= keepTo) continue;
      cache.release({ pageIndex: meta.index, tier: 'hq' });
      cache.release({ pageIndex: meta.index, tier: 'page' });
      // Thumbs stay resident — they are tiny.
    }

    return () => {
      cancelled = true;
    };
  }, [
    pages,
    currentPage,
    wantHQ,
    totalPages,
    preloadAhead,
    preloadBehind,
    evictAhead,
    evictBehind,
    cache,
  ]);

  const getTexture = useMemo(
    () => (pageIndex: number) => cache.getBestAvailable(pageIndex),
    [cache],
  );

  return { getTexture, loadedTiers, cache };
}
