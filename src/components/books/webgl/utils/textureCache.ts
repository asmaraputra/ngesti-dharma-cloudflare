import * as THREE from 'three';

export type TextureTier = 'thumb' | 'page' | 'hq';

interface CacheEntry {
  texture: THREE.Texture;
  tier: TextureTier;
  url: string;
  /** Monotonically increasing access counter; used as LRU score. */
  lastAccess: number;
  /** Number of meshes currently referencing this texture; pinned entries are
   *  never evicted. */
  refCount: number;
}

interface CacheKey {
  pageIndex: number;
  tier: TextureTier;
}

const tierRank: Record<TextureTier, number> = { thumb: 0, page: 1, hq: 2 };

function keyToString({ pageIndex, tier }: CacheKey): string {
  return `${pageIndex}:${tier}`;
}

/**
 * LRU texture cache with explicit disposal. Multi-tier (thumb / page / hq).
 * - Pin a texture to prevent eviction while a mesh is using it.
 * - When upgrading a page from one tier to a higher tier, callers should
 *   dispose the lower tier explicitly via `release` after the new tier's
 *   texture has loaded.
 */
export class PageTextureCache {
  private readonly entries = new Map<string, CacheEntry>();
  private accessTick = 0;
  private readonly loader = new THREE.TextureLoader();

  constructor(private readonly maxEntries: number = 24) {}

  has(key: CacheKey): boolean {
    return this.entries.has(keyToString(key));
  }

  get(key: CacheKey): THREE.Texture | null {
    const entry = this.entries.get(keyToString(key));
    if (!entry) return null;
    entry.lastAccess = ++this.accessTick;
    return entry.texture;
  }

  /**
   * Return the highest-tier texture currently available for the page, or
   * null if no tier is loaded. Useful while a higher tier is still loading.
   */
  getBestAvailable(pageIndex: number): { tier: TextureTier; texture: THREE.Texture } | null {
    let best: { tier: TextureTier; texture: THREE.Texture } | null = null;
    for (const tier of ['hq', 'page', 'thumb'] as TextureTier[]) {
      const entry = this.entries.get(keyToString({ pageIndex, tier }));
      if (entry) {
        if (!best || tierRank[tier] > tierRank[best.tier]) {
          best = { tier, texture: entry.texture };
          // Highest priority: hq → return immediately.
          if (tier === 'hq') break;
        }
      }
    }
    if (best) {
      const entry = this.entries.get(keyToString({ pageIndex, tier: best.tier }));
      if (entry) entry.lastAccess = ++this.accessTick;
    }
    return best;
  }

  /**
   * Load (or reuse) a texture for the given key. Resolves once the image is
   * uploaded to the GPU. The returned texture has `colorSpace = SRGBColorSpace`
   * and minFilter = LinearFilter to avoid mipmap allocation cost.
   */
  async load(key: CacheKey, url: string): Promise<THREE.Texture> {
    const k = keyToString(key);
    const existing = this.entries.get(k);
    if (existing && existing.url === url) {
      existing.lastAccess = ++this.accessTick;
      return existing.texture;
    }

    const texture = await new Promise<THREE.Texture>((resolve, reject) => {
      this.loader.load(
        url,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.anisotropy = 4;
          tex.generateMipmaps = false;
          tex.needsUpdate = true;
          resolve(tex);
        },
        undefined,
        (err) => reject(err instanceof Error ? err : new Error('Texture load failed')),
      );
    });

    // If somehow another concurrent load finished first, dispose ours and
    // return the cached one to avoid VRAM duplication.
    const racing = this.entries.get(k);
    if (racing && racing.url === url) {
      texture.dispose();
      racing.lastAccess = ++this.accessTick;
      return racing.texture;
    }
    if (racing) {
      // Different url under same key → replace and dispose the old.
      this.disposeEntry(racing);
      this.entries.delete(k);
    }

    this.entries.set(k, {
      texture,
      tier: key.tier,
      url,
      lastAccess: ++this.accessTick,
      refCount: 0,
    });

    this.evictIfNeeded();
    return texture;
  }

  pin(key: CacheKey): void {
    const entry = this.entries.get(keyToString(key));
    if (entry) entry.refCount += 1;
  }

  unpin(key: CacheKey): void {
    const entry = this.entries.get(keyToString(key));
    if (entry && entry.refCount > 0) entry.refCount -= 1;
  }

  /** Explicit disposal for tier-upgrade handoff (KOREKSI-08). */
  release(key: CacheKey): void {
    const k = keyToString(key);
    const entry = this.entries.get(k);
    if (!entry) return;
    if (entry.refCount > 0) {
      // Still referenced; defer.
      return;
    }
    this.disposeEntry(entry);
    this.entries.delete(k);
  }

  /** Dispose all textures and clear the cache. Call on unmount. */
  disposeAll(): void {
    for (const entry of this.entries.values()) {
      this.disposeEntry(entry);
    }
    this.entries.clear();
  }

  private disposeEntry(entry: CacheEntry): void {
    entry.texture.dispose();
  }

  private evictIfNeeded(): void {
    if (this.entries.size <= this.maxEntries) return;

    const evictable: Array<[string, CacheEntry]> = [];
    for (const [k, entry] of this.entries) {
      if (entry.refCount === 0) evictable.push([k, entry]);
    }
    evictable.sort((a, b) => a[1].lastAccess - b[1].lastAccess);

    let toRemove = this.entries.size - this.maxEntries;
    for (const [k, entry] of evictable) {
      if (toRemove <= 0) break;
      this.disposeEntry(entry);
      this.entries.delete(k);
      toRemove -= 1;
    }
  }
}
