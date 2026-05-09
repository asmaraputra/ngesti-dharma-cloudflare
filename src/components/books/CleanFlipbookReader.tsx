import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { FlipbookNormalView, type FlipBookHandle } from './FlipbookNormalView';
import { FlipbookZoomView } from './FlipbookZoomView';

interface CleanFlipbookReaderProps {
  pdfUrl: string;
  pdfData?: ArrayBuffer | Uint8Array;
  title: string;
  initialPage?: number;
  onPageChange?: (page: number, totalPages: number) => void;
  extraToolbarSlot?: ReactNode;
}

const RENDER_SCALE = 1.8;
const MAX_PIXEL_WIDTH = 2000;
const MIN_TWO_PAGE_WIDTH = 680;
const PAGE_RATIO = 1.41; // A4-ish height/width
const BOOK_PAD = 16; // breathing space around the book
const BOTTOM_TOOLBAR_HEIGHT = 44;
const INITIAL_EAGER_PAGES = 4;

function scheduleIdle(fn: () => void) {
  if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
    // Shorter deadline prevents long idle starvation under sustained load.
    window.requestIdleCallback(() => fn(), { timeout: 120 });
  } else {
    window.setTimeout(fn, 16);
  }
}

/**
 * Yield to the browser's compositor for one animation frame. Used between
 * page renders so flip transitions can paint without contention from the
 * render pipeline.
 */
function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => resolve());
    } else {
      window.setTimeout(resolve, 16);
    }
  });
}

interface Layout {
  isTwoPage: boolean;
  pageWidth: number;
  pageHeight: number;
}

function computeLayout(containerW: number, containerH: number): Layout {
  if (!containerW) return { isTwoPage: false, pageWidth: 360, pageHeight: 508 };
  const availW = Math.max(300, containerW - BOOK_PAD * 2);
  const availH = Math.max(400, containerH - BOTTOM_TOOLBAR_HEIGHT - BOOK_PAD * 2);
  const isTwoPage = availW >= MIN_TWO_PAGE_WIDTH;

  if (isTwoPage) {
    const halfW = Math.floor(availW / 2);
    const hFromW = Math.floor(halfW * PAGE_RATIO);
    if (hFromW <= availH) return { isTwoPage, pageWidth: halfW, pageHeight: hFromW };
    return { isTwoPage, pageWidth: Math.floor(availH / PAGE_RATIO), pageHeight: availH };
  }

  const hFromW = Math.floor(availW * PAGE_RATIO);
  if (hFromW <= availH) return { isTwoPage, pageWidth: availW, pageHeight: hFromW };
  return { isTwoPage, pageWidth: Math.floor(availH / PAGE_RATIO), pageHeight: availH };
}

export function CleanFlipbookReader({
  pdfUrl,
  pdfData,
  initialPage = 0,
  onPageChange,
  extraToolbarSlot,
}: CleanFlipbookReaderProps) {
  const [pageImages, setPageImages] = useState<Array<string | null>>([]);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [renderProgress, setRenderProgress] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);

  const flipBookRef = useRef<FlipBookHandle>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const blobUrlsRef = useRef<string[]>([]);

  // Observe container size for responsive layout.
  // Debounced via rAF batching so rapid resize events don't cascade re-renders
  // into the flipbook during a flip animation (primary jitter source).
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let rafId = 0;
    let pending: { width: number; height: number } | null = null;
    const obs = new ResizeObserver(([entry]) => {
      pending = { width: entry.contentRect.width, height: entry.contentRect.height };
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        if (pending) {
          const next = pending;
          pending = null;
          setContainerSize((prev) =>
            prev.width === next.width && prev.height === next.height ? prev : next,
          );
        }
      });
    });
    obs.observe(el);
    return () => {
      obs.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Observe fullscreen state
  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const { isTwoPage, pageWidth, pageHeight } = useMemo(
    () => computeLayout(containerSize.width, containerSize.height),
    [containerSize.width, containerSize.height],
  );

  // Load + progressively render the PDF.
  //
  // Jitter-reduction strategy:
  //   1. Canvas rendering + JPEG encoding happen off the flip path. Every state
  //      update during rendering is wrapped in startTransition so React can
  //      interrupt rendering work to keep flip animations responsive.
  //   2. `setRenderProgress` is throttled to at most ~1% steps (max ~100
  //      updates per book) instead of firing on every page.
  //   3. Between pages we yield to the browser via rAF + microtask, not
  //      requestIdleCallback alone — the latter can starve for minutes under
  //      load. This keeps compositor frames available for flip animations.
  useEffect(() => {
    let cancelled = false;

    setLoadError(null);
    setPageImages([]);
    setNumPages(0);
    setRenderProgress(0);

    // Revoke any leftover URLs from previous load
    blobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    blobUrlsRef.current = [];

    (async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

        const sourceData: Uint8Array | undefined =
          pdfData instanceof Uint8Array
            ? pdfData
            : pdfData
              ? new Uint8Array(pdfData)
              : undefined;

        const task = pdfjs.getDocument(sourceData ? { data: sourceData } : { url: pdfUrl });
        const pdf = await task.promise;
        if (cancelled) return;

        const total = pdf.numPages;
        setNumPages(total);
        setPageImages(Array<string | null>(total).fill(null));

        let lastProgressPercent = 0;
        const updateProgress = (current: number) => {
          const percent = Math.round((current / total) * 100);
          if (percent === lastProgressPercent) return;
          lastProgressPercent = percent;
          startTransition(() => setRenderProgress(percent));
        };

        const renderPage = async (pageNum: number) => {
          if (cancelled) return;
          const page = await pdf.getPage(pageNum);
          const baseViewport = page.getViewport({ scale: 1 });
          const scale = Math.min(RENDER_SCALE, MAX_PIXEL_WIDTH / baseViewport.width);
          const viewport = page.getViewport({ scale });

          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          const ctx = canvas.getContext('2d');
          if (!ctx) return;

          await page.render({ canvasContext: ctx, viewport, canvas, background: '#ffffff' })
            .promise;
          if (cancelled) return;

          const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, 'image/jpeg', 0.88),
          );
          if (!blob || cancelled) return;

          const url = URL.createObjectURL(blob);
          blobUrlsRef.current.push(url);

          // Low priority — do not block flip animations or user interaction.
          startTransition(() => {
            setPageImages((prev) => {
              const next = prev.slice();
              next[pageNum - 1] = url;
              return next;
            });
          });
        };

        // Eagerly render first few pages (for immediate cover visibility).
        // Yield after each one so the layout/loading overlay can paint.
        const eagerCount = Math.min(INITIAL_EAGER_PAGES, total);
        for (let i = 1; i <= eagerCount; i++) {
          if (cancelled) break;
          await renderPage(i);
          updateProgress(i);
          await nextFrame();
        }

        // Render the rest yielding to the browser between pages.
        for (let i = eagerCount + 1; i <= total; i++) {
          if (cancelled) break;
          await new Promise<void>((resolve) => scheduleIdle(resolve));
          if (cancelled) break;
          await renderPage(i);
          updateProgress(i);
          await nextFrame();
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError('Gagal memuat PDF. Silakan coba lagi.');
          console.warn('[CleanFlipbookReader] load error', err);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pdfUrl, pdfData]);

  // Revoke blob URLs on unmount
  useEffect(() => {
    return () => {
      blobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      blobUrlsRef.current = [];
    };
  }, []);

  const handleFlip = useCallback(
    (page: number) => {
      setCurrentPage(page);
      onPageChange?.(page, numPages);
    },
    [numPages, onPageChange],
  );

  const flipNext = useCallback(() => {
    flipBookRef.current?.pageFlip().flipNext();
  }, []);

  const flipPrev = useCallback(() => {
    flipBookRef.current?.pageFlip().flipPrev();
  }, []);

  const jumpToPage = useCallback(
    (page: number) => {
      const clamped = Math.max(0, Math.min(Math.max(0, numPages - 1), page));
      flipBookRef.current?.pageFlip().turnToPage(clamped);
    },
    [numPages],
  );

  const enterZoom = useCallback(() => setIsZoomed(true), []);
  const exitZoom = useCallback(() => setIsZoomed(false), []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await containerRef.current?.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (err) {
      console.warn('[CleanFlipbookReader] fullscreen toggle failed', err);
    }
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape' && isZoomed) {
        e.preventDefault();
        exitZoom();
        return;
      }
      if (isZoomed) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        flipPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        flipNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isZoomed, flipNext, flipPrev, exitZoom]);

  const firstPageReady = pageImages.length > 0 && pageImages[0] !== null;
  const isRendering = pageImages.length > 0 && renderProgress < 100;
  const layoutReady = containerSize.width > 0;

  if (loadError) {
    return (
      <div className="flex h-full items-center justify-center bg-[#6e6e6e]">
        <div className="flex flex-col items-center gap-3 text-white">
          <AlertCircle className="h-10 w-10 text-red-400" />
          <p className="text-sm">{loadError}</p>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative h-full overflow-hidden bg-[#6e6e6e]">
      {/* Initial loading overlay */}
      {!firstPageReady && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-5 bg-[#6e6e6e]">
          <Loader2 className="h-10 w-10 animate-spin text-white" />
          <div className="flex flex-col items-center gap-3">
            <span className="text-sm text-white/80">
              {numPages > 0 ? 'Merender halaman…' : 'Memuat PDF…'}
            </span>
            {numPages > 0 && (
              <div className="w-56">
                <div className="mb-1.5 flex justify-between text-xs text-white/60">
                  <span>{renderProgress}%</span>
                  <span>
                    {Math.min(Math.round((numPages * renderProgress) / 100), numPages)} / {numPages}
                  </span>
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-white/80 transition-[width] duration-300"
                    style={{ width: `${renderProgress}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Slim top progress bar while remaining pages render */}
      {isRendering && firstPageReady && (
        <div className="absolute inset-x-0 top-0 z-30 h-0.5 bg-black/10">
          <div
            className="h-full bg-amber-400/80 transition-[width] duration-300"
            style={{ width: `${renderProgress}%` }}
          />
        </div>
      )}

      {/* Normal flipbook view — always mounted so HTMLFlipBook preserves its state */}
      {firstPageReady && layoutReady && (
        <FlipbookNormalView
          ref={flipBookRef}
          pageImages={pageImages}
          numPages={numPages}
          initialPage={initialPage}
          currentPage={currentPage}
          pageWidth={pageWidth}
          pageHeight={pageHeight}
          isTwoPage={isTwoPage}
          onFlip={handleFlip}
          onEnterZoom={enterZoom}
          onFlipNext={flipNext}
          onFlipPrev={flipPrev}
          onJumpToPage={jumpToPage}
          onToggleFullscreen={toggleFullscreen}
          isFullscreen={isFullscreen}
          extraToolbarSlot={extraToolbarSlot}
        />
      )}

      {/* Zoom overlay */}
      {isZoomed && firstPageReady && layoutReady && (
        <FlipbookZoomView
          pageImages={pageImages}
          currentPage={currentPage}
          numPages={numPages}
          pageWidth={pageWidth}
          pageHeight={pageHeight}
          isTwoPage={isTwoPage}
          onExitZoom={exitZoom}
          onFlipNext={flipNext}
          onFlipPrev={flipPrev}
          extraToolbarSlot={extraToolbarSlot}
        />
      )}
    </div>
  );
}

export default CleanFlipbookReader;
