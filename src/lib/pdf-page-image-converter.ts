import type { BookPageImage } from '@shared/types';

export interface ConvertProgressState {
  /** Total pages in the PDF. */
  total: number;
  /** Number of pages whose canvas rendering has completed. */
  rendered: number;
  /** Number of individual tile uploads (thumb / page / hq) that have completed. */
  uploaded: number;
  /** Total tile uploads expected = total * 3 (thumb + page + hq). */
  uploadTotal: number;
  /** Coarse phase indicator for UI labels. */
  phase: 'rendering' | 'uploading' | 'finalizing' | 'done';
}

interface ConvertPdfOptions {
  file: File;
  slug: string;
  version: number;
  onProgress?: (state: ConvertProgressState) => void;
  signal?: AbortSignal;
  /** Max parallel uploads. Default: clamp(navigator.hardwareConcurrency / 2, 2, 6). */
  uploadConcurrency?: number;
}

interface UploadedPageImage {
  key: string;
  size: number;
  type: string;
}

interface UploadedManifest {
  key: string;
  pageCount: number;
  version: number;
}

export interface ConvertedPageImageResult {
  manifestKey: string;
  pageCount: number;
  version: number;
}

const PAGE_MAX_WIDTH = 1699;
const HQ_MAX_WIDTH = 2400;
const THUMB_MAX_WIDTH = 371;
const PAGE_QUALITY = 0.95;
const HQ_QUALITY = 0.96;
const THUMB_QUALITY = 0.75;
const RENDER_SCALE_CAP = 2.4;

type Tier = 'thumb' | 'page' | 'hq';

interface RenderedTile {
  blob: Blob;
  width: number;
  height: number;
}

class AbortError extends Error {
  constructor(message = 'Konversi dibatalkan') {
    super(message);
    this.name = 'AbortError';
  }
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw new AbortError();
}

function defaultConcurrency(): number {
  const cores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4;
  return Math.min(6, Math.max(2, Math.floor(cores / 2)));
}

async function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Gagal membuat gambar halaman'));
    }, 'image/webp', quality);
  });
}

async function renderTile(
  pdf: import('pdfjs-dist').PDFDocumentProxy,
  pageNumber: number,
  maxWidth: number,
  quality: number,
): Promise<RenderedTile> {
  const page = await pdf.getPage(pageNumber);
  const baseViewport = page.getViewport({ scale: 1 });
  const scale = Math.min(maxWidth / baseViewport.width, RENDER_SCALE_CAP);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas tidak tersedia');

  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);

  await page.render({ canvasContext: context, viewport, canvas, background: 'rgb(255, 255, 255)' }).promise;
  const blob = await canvasToBlob(canvas, quality);
  return { blob, width: canvas.width, height: canvas.height };
}

async function uploadTile({
  blob,
  slug,
  version,
  page,
  kind,
  signal,
}: {
  blob: Blob;
  slug: string;
  version: number;
  page: number;
  kind: Tier;
  signal?: AbortSignal;
}): Promise<UploadedPageImage> {
  const formData = new FormData();
  formData.append('file', blob, `${kind}-${page}.webp`);
  formData.append('slug', slug);
  formData.append('version', String(version));
  formData.append('page', String(page));
  formData.append('kind', kind);

  const response = await fetch('/api/v1/books/upload/page-image', {
    method: 'POST',
    credentials: 'include',
    body: formData,
    signal,
  });
  const result = await response.json();
  if (!response.ok || !result.success || !result.data) {
    throw new Error(result.error || 'Upload gambar halaman gagal');
  }
  return result.data as UploadedPageImage;
}

async function uploadManifest({
  slug,
  version,
  pages,
}: {
  slug: string;
  version: number;
  pages: Array<{
    index: number;
    key: string;
    thumbKey: string;
    width: number;
    height: number;
    size: number;
    contentType: string;
    hqKey?: string;
    hqWidth?: number;
    hqHeight?: number;
  }>;
}): Promise<UploadedManifest> {
  const response = await fetch('/api/v1/books/upload/page-manifest', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ slug, version, pages }),
  });
  const result = await response.json();
  if (!response.ok || !result.success || !result.data) {
    throw new Error(result.error || 'Upload manifest halaman gagal');
  }
  return result.data as UploadedManifest;
}

/**
 * Simple async semaphore used to cap concurrent uploads. Renders run on the
 * main thread and are intrinsically serial, but uploads can be pipelined to
 * mask network latency.
 */
class Semaphore {
  private active = 0;
  private queue: Array<() => void> = [];

  constructor(private readonly max: number) {}

  async acquire(): Promise<void> {
    if (this.active < this.max) {
      this.active += 1;
      return;
    }
    await new Promise<void>((resolve) => this.queue.push(resolve));
    this.active += 1;
  }

  release(): void {
    this.active -= 1;
    const next = this.queue.shift();
    if (next) next();
  }
}

interface PendingUpload {
  index: number;
  kind: Tier;
  promise: Promise<UploadedPageImage>;
  width: number;
  height: number;
}

export async function convertPdfToPageImages({
  file,
  slug,
  version,
  onProgress,
  signal,
  uploadConcurrency,
}: ConvertPdfOptions): Promise<ConvertedPageImageResult> {
  const pdfjs = await import('pdfjs-dist');
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjs.getDocument({ data, disableRange: true, disableStream: true });

  const semaphore = new Semaphore(uploadConcurrency ?? defaultConcurrency());

  try {
    const pdf = await loadingTask.promise;
    const total = pdf.numPages;
    const uploadTotal = total * 3;
    const state: ConvertProgressState = {
      total,
      rendered: 0,
      uploaded: 0,
      uploadTotal,
      phase: 'rendering',
    };
    onProgress?.({ ...state });

    // Per-page metadata accumulator, indexed by 0-based page index.
    const pageMeta: Array<{
      index: number;
      width: number;
      height: number;
      hqWidth: number;
      hqHeight: number;
      keys: Partial<Record<Tier, UploadedPageImage>>;
    }> = Array.from({ length: total }, (_, i) => ({
      index: i,
      width: 0,
      height: 0,
      hqWidth: 0,
      hqHeight: 0,
      keys: {},
    }));

    const pendingUploads: PendingUpload[] = [];

    const startUpload = (
      pageNumber: number,
      kind: Tier,
      tile: RenderedTile,
    ): PendingUpload => {
      const promise = (async () => {
        await semaphore.acquire();
        try {
          throwIfAborted(signal);
          const uploaded = await uploadTile({
            blob: tile.blob,
            slug,
            version,
            page: pageNumber,
            kind,
            signal,
          });
          state.uploaded += 1;
          if (state.phase === 'rendering' && state.rendered === state.total) {
            state.phase = 'uploading';
          }
          onProgress?.({ ...state });
          return uploaded;
        } finally {
          semaphore.release();
        }
      })();
      const pending: PendingUpload = {
        index: pageNumber - 1,
        kind,
        promise,
        width: tile.width,
        height: tile.height,
      };
      pendingUploads.push(pending);
      return pending;
    };

    // Renders are serial (single canvas thread), uploads pipeline via semaphore.
    for (let pageNumber = 1; pageNumber <= total; pageNumber += 1) {
      throwIfAborted(signal);

      const [thumb, page, hq] = await Promise.all([
        renderTile(pdf, pageNumber, THUMB_MAX_WIDTH, THUMB_QUALITY),
        renderTile(pdf, pageNumber, PAGE_MAX_WIDTH, PAGE_QUALITY),
        renderTile(pdf, pageNumber, HQ_MAX_WIDTH, HQ_QUALITY),
      ]);

      pageMeta[pageNumber - 1].width = page.width;
      pageMeta[pageNumber - 1].height = page.height;
      pageMeta[pageNumber - 1].hqWidth = hq.width;
      pageMeta[pageNumber - 1].hqHeight = hq.height;

      startUpload(pageNumber, 'thumb', thumb);
      startUpload(pageNumber, 'page', page);
      startUpload(pageNumber, 'hq', hq);

      state.rendered += 1;
      onProgress?.({ ...state });
    }

    // All renders done; remaining work is uploads draining through semaphore.
    if (state.phase === 'rendering') state.phase = 'uploading';
    onProgress?.({ ...state });

    for (const pending of pendingUploads) {
      throwIfAborted(signal);
      const uploaded = await pending.promise;
      pageMeta[pending.index].keys[pending.kind] = uploaded;
    }

    state.phase = 'finalizing';
    onProgress?.({ ...state });

    const pages: BookPageImage[] = pageMeta.map((meta) => {
      const pageUpload = meta.keys.page;
      const thumbUpload = meta.keys.thumb;
      const hqUpload = meta.keys.hq;
      if (!pageUpload || !thumbUpload) {
        throw new Error(`Upload halaman ${meta.index + 1} tidak lengkap`);
      }
      return {
        index: meta.index,
        imageUrl: pageUpload.key,
        thumbUrl: thumbUpload.key,
        width: meta.width,
        height: meta.height,
        size: pageUpload.size,
        contentType: pageUpload.type || 'image/webp',
        hqUrl: hqUpload?.key,
        hqWidth: hqUpload ? meta.hqWidth : undefined,
        hqHeight: hqUpload ? meta.hqHeight : undefined,
      };
    });

    const manifest = await uploadManifest({
      slug,
      version,
      pages: pages.map((page) => ({
        index: page.index,
        key: page.imageUrl,
        thumbKey: page.thumbUrl,
        width: page.width,
        height: page.height,
        size: page.size,
        contentType: page.contentType,
        hqKey: page.hqUrl,
        hqWidth: page.hqWidth,
        hqHeight: page.hqHeight,
      })),
    });

    state.phase = 'done';
    onProgress?.({ ...state });

    return {
      manifestKey: manifest.key,
      pageCount: manifest.pageCount,
      version: manifest.version,
    };
  } finally {
    await loadingTask.destroy();
  }
}
