import {
  forwardRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import HTMLFlipBook from 'react-pageflip';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  LayoutGrid,
  Loader2,
  Maximize2,
  Minimize2,
  Share2,
  Smartphone,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface PdfFlipbookProps {
  pdfUrl: string;
  /** Pre-loaded PDF binary (e.g. from IndexedDB offline cache). Takes precedence over `pdfUrl`. */
  pdfData?: ArrayBuffer | Uint8Array;
  title: string;
  expectedPageCount?: number;
  onShare?: () => void;
  initialPage?: number;
  onPageChange?: (page: number, totalPages: number) => void;
  /** Optional element rendered inside the toolbar (right of zoom controls). */
  extraToolbarSlot?: ReactNode;
}

interface PdfPageImage {
  index: number;
  objectUrl: string | null;
  width: number;
  height: number;
  renderedScale: number;
}

const RENDER_SCALE_DESKTOP = 2.0;
const RENDER_SCALE_MOBILE = 1.6;
const THUMBNAIL_SCALE = 0.22;
const MAX_DPR = 2; // cap device pixel ratio to limit memory
const HQ_ZOOM_THRESHOLD = 1.4; // re-render at higher resolution above this zoom
const INITIAL_BATCH = 4;
const PRELOAD_AHEAD = 8;
const PRELOAD_BEHIND = 3;
// Pages outside this window (in pages) are evicted to free memory.
const EVICT_AHEAD = 16;
const EVICT_BEHIND = 8;
const ZOOM_MIN = 0.6;
const ZOOM_MAX = 5.0;
const ZOOM_STEP = 0.2;
// Below this width we always force single-page (portrait) layout regardless of orientation,
// so very tiny screens still get a readable single-page view.
const MIN_TWO_PAGE_WIDTH = 520;

function isViewportPortrait(width: number, height: number) {
  // Two-page (landscape) layout when the viewport is wider than tall and wide enough.
  // Otherwise fall back to single-page (portrait) layout.
  if (width < MIN_TWO_PAGE_WIDTH) return true;
  return width < height;
}

interface FlipBookHandle {
  pageFlip: () => {
    flipNext: () => void;
    flipPrev: () => void;
    turnToPage: (page: number) => void;
    getCurrentPageIndex: () => number;
    getPageCount: () => number;
  };
}

export function PdfFlipbook({
  pdfUrl,
  pdfData,
  title,
  expectedPageCount,
  onShare,
  initialPage,
  onPageChange,
  extraToolbarSlot,
}: PdfFlipbookProps) {
  const [pdf, setPdf] = useState<import('pdfjs-dist').PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(expectedPageCount ?? 0);
  const [pages, setPages] = useState<PdfPageImage[]>([]);
  const [thumbs, setThumbs] = useState<Record<number, string>>({});
  const [currentPage, setCurrentPage] = useState(() =>
    Math.max(0, Math.floor(initialPage ?? 0))
  );
  const [error, setError] = useState<string | null>(null);
  const [loadProgress, setLoadProgress] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [showThumbs, setShowThumbs] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPortrait, setIsPortrait] = useState(() =>
    typeof window !== 'undefined'
      ? isViewportPortrait(window.innerWidth, window.innerHeight)
      : false
  );
  const [pageInputValue, setPageInputValue] = useState('1');
  const [pageDimensions, setPageDimensions] = useState({ width: 600, height: 800 });
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const [orientationHintDismissed, setOrientationHintDismissed] = useState(
    () => typeof window !== 'undefined' && sessionStorage.getItem('flipbook-hint-dismissed') === '1'
  );
  // Detect once: touch devices use overlay arrow buttons instead of swipe
  // gestures (which conflict with pinch-zoom and produce flaky page flips).
  const [isTouchDevice] = useState(
    () =>
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0)
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const flipBookRef = useRef<FlipBookHandle>(null);
  const renderQueueRef = useRef<Set<string>>(new Set());
  const readerScrollRef = useRef<HTMLDivElement>(null);
  // Wrappers around HTMLFlipBook used to apply zoom via CSS transform.
  // We mutate their styles directly during pinch to avoid React re-render churn.
  const outerWrapperRef = useRef<HTMLDivElement>(null);
  const innerWrapperRef = useRef<HTMLDivElement>(null);
  const renderingRef = useRef<Promise<void> | null>(null);
  // Mirrors of pages/thumbs to read latest values inside callbacks without
  // adding them to dependency arrays (which would churn effects on every render).
  const pagesRef = useRef<PdfPageImage[]>([]);
  const thumbsRef = useRef<Record<number, string>>({});

  // Track viewport for portrait/landscape mode and responsive sizing
  useEffect(() => {
    const handleResize = () => {
      setIsPortrait(isViewportPortrait(window.innerWidth, window.innerHeight));
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  // Track fullscreen state
  useEffect(() => {
    const handleChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handleChange);
    return () => document.removeEventListener('fullscreenchange', handleChange);
  }, []);

  // Mirror current zoom for native event handlers without re-binding listeners.
  const zoomRef = useRef(zoom);
  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  // Touch handling: pinch-to-zoom and disabling react-pageflip's swipe gesture
  // on touch devices. We attach native non-passive listeners in capture phase
  // so we (a) preventDefault on pinch and (b) stop single-finger touches from
  // bubbling into the flipbook (which otherwise misinterprets pans/taps as
  // page-flip swipes and produces flaky behaviour). Single-finger browser
  // scrolling still works because we never preventDefault on it.
  //
  // For performance, during a pinch we mutate the wrapper DOM nodes directly
  // and only commit `setZoom` (a React re-render) once on touchend.
  useEffect(() => {
    const el = readerScrollRef.current;
    if (!el) return;

    let pinch:
      | { dist: number; zoom: number; live: number; baseW: number; baseH: number }
      | null = null;

    const distance = (a: Touch, b: Touch) =>
      Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

    const applyDuringPinch = (next: number) => {
      const inner = innerWrapperRef.current;
      const outer = outerWrapperRef.current;
      if (inner) inner.style.transform = `scale(${next})`;
      if (outer && pinch) {
        outer.style.width = `${pinch.baseW * next}px`;
        outer.style.height = `${pinch.baseH * next}px`;
      }
    };

    const onStart = (event: TouchEvent) => {
      if (event.touches.length === 2) {
        const inner = innerWrapperRef.current;
        const baseW = inner?.offsetWidth ?? 0;
        const baseH = inner?.offsetHeight ?? 0;
        pinch = {
          dist: distance(event.touches[0], event.touches[1]),
          zoom: zoomRef.current,
          live: zoomRef.current,
          baseW,
          baseH,
        };
        event.stopPropagation();
      } else if (event.touches.length === 1) {
        // Disable flipbook's swipe-to-flip on touch devices.
        event.stopPropagation();
      }
    };
    const onMove = (event: TouchEvent) => {
      if (event.touches.length === 2 && pinch) {
        event.preventDefault();
        event.stopPropagation();
        const dist = distance(event.touches[0], event.touches[1]);
        const ratio = dist / pinch.dist;
        const next = Math.max(
          ZOOM_MIN,
          Math.min(ZOOM_MAX, pinch.zoom * ratio)
        );
        pinch.live = next;
        applyDuringPinch(next);
      } else if (event.touches.length === 1) {
        event.stopPropagation();
      }
    };
    const onEnd = (event: TouchEvent) => {
      if (pinch && event.touches.length < 2) {
        const committed = +pinch.live.toFixed(3);
        pinch = null;
        // Commit once: triggers a single React re-render that syncs all the
        // size/transform styles we mutated directly.
        setZoom(committed);
      }
    };

    el.addEventListener('touchstart', onStart, { passive: true, capture: true });
    el.addEventListener('touchmove', onMove, { passive: false, capture: true });
    el.addEventListener('touchend', onEnd, { passive: true, capture: true });
    el.addEventListener('touchcancel', onEnd, { passive: true, capture: true });
    return () => {
      el.removeEventListener('touchstart', onStart, true);
      el.removeEventListener('touchmove', onMove, true);
      el.removeEventListener('touchend', onEnd, true);
      el.removeEventListener('touchcancel', onEnd, true);
    };
  }, []);

  // Revoke all object URLs on unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      pagesRef.current.forEach((p) => {
        if (p.objectUrl) URL.revokeObjectURL(p.objectUrl);
      });
      Object.values(thumbsRef.current).forEach((url) => URL.revokeObjectURL(url));
      pagesRef.current = [];
      thumbsRef.current = {};
    };
  }, []);

  // Load PDF document once
  useEffect(() => {
    let cancelled = false;
    let loadingTask: import('pdfjs-dist').PDFDocumentLoadingTask | null = null;

    (async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

        loadingTask = pdfData
          ? pdfjs.getDocument({ data: pdfData, disableRange: true, disableStream: true })
          : pdfjs.getDocument({ url: pdfUrl, withCredentials: true });
        const doc = await loadingTask.promise;
        if (cancelled) return;

        setPdf(doc);
        setNumPages(doc.numPages);
        const initialPages: PdfPageImage[] = Array.from(
          { length: doc.numPages },
          (_, i) => ({
            index: i,
            objectUrl: null,
            width: 0,
            height: 0,
            renderedScale: 0,
          })
        );
        pagesRef.current = initialPages;
        setPages(initialPages);

        // Capture intrinsic page size from page 1 to size the flipbook container
        const firstPage = await doc.getPage(1);
        const viewport = firstPage.getViewport({ scale: 1 });
        if (!cancelled) {
          setPageDimensions({ width: viewport.width, height: viewport.height });
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Gagal memuat PDF');
        }
      }
    })();

    return () => {
      cancelled = true;
      loadingTask?.destroy();
    };
  }, [pdfUrl, pdfData]);

  // Render a single page to a Blob URL at the given target scale.
  // Reads existing page state via ref to keep this callback stable.
  const renderPage = useCallback(
    async (pageIndex: number, targetScale?: number) => {
      if (!pdf || pageIndex < 0 || pageIndex >= numPages) return;
      const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, MAX_DPR);
      const baseScale = isPortrait ? RENDER_SCALE_MOBILE : RENDER_SCALE_DESKTOP;
      const scale = (targetScale ?? baseScale) * dpr;
      const queueKey = `${pageIndex}:${scale.toFixed(2)}`;
      if (renderQueueRef.current.has(queueKey)) return;
      const existing = pagesRef.current[pageIndex];
      if (existing?.objectUrl && existing.renderedScale >= scale - 0.01) return;

      renderQueueRef.current.add(queueKey);
      try {
        const page = await pdf.getPage(pageIndex + 1);
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
        const blob: Blob | null = await new Promise((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9)
        );
        if (!blob) return;
        const objectUrl = URL.createObjectURL(blob);

        setPages((current) => {
          const slot = current[pageIndex];
          if (!slot) {
            URL.revokeObjectURL(objectUrl);
            return current;
          }
          // Don't downgrade quality: a higher-scale render may have completed
          // first (e.g. HQ zoom render winning the race against base preload).
          if (slot.objectUrl && slot.renderedScale >= scale - 0.01) {
            URL.revokeObjectURL(objectUrl);
            return current;
          }
          if (slot.objectUrl) URL.revokeObjectURL(slot.objectUrl);
          const next = [...current];
          next[pageIndex] = {
            index: pageIndex,
            objectUrl,
            width: viewport.width,
            height: viewport.height,
            renderedScale: scale,
          };
          pagesRef.current = next;
          return next;
        });
      } catch (err) {
        console.error('[PDF] Failed to render page', pageIndex + 1, err);
      } finally {
        renderQueueRef.current.delete(queueKey);
      }
    },
    [pdf, numPages, isPortrait]
  );

  // Render thumbnail for a page (Blob URL)
  const renderThumbnail = useCallback(
    async (pageIndex: number) => {
      if (!pdf || thumbsRef.current[pageIndex]) return;
      try {
        const page = await pdf.getPage(pageIndex + 1);
        const viewport = page.getViewport({ scale: THUMBNAIL_SCALE });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
        const blob: Blob | null = await new Promise((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.7)
        );
        if (!blob) return;
        const objectUrl = URL.createObjectURL(blob);
        setThumbs((prev) => {
          if (prev[pageIndex]) {
            URL.revokeObjectURL(objectUrl);
            return prev;
          }
          const next = { ...prev, [pageIndex]: objectUrl };
          thumbsRef.current = next;
          return next;
        });
      } catch (err) {
        console.error('[PDF] Failed to render thumbnail', pageIndex + 1, err);
      }
    },
    [pdf]
  );

  // Sequentially render a list of page indexes (skip already rendered).
  // Reads page status via ref to avoid effect churn on every state update.
  const renderBatch = useCallback(
    (indexes: number[], targetScale?: number) => {
      const pending = indexes.filter(
        (i) => i >= 0 && i < numPages && !pagesRef.current[i]?.objectUrl
      );
      if (pending.length === 0) return;

      const run = async () => {
        for (const i of pending) {
          await renderPage(i, targetScale);
          setLoadProgress((p) => Math.max(p, (i + 1) / Math.max(numPages, 1)));
        }
      };

      renderingRef.current = (renderingRef.current || Promise.resolve()).then(run);
    },
    [numPages, renderPage]
  );

  // Initial render: only the first batch. Remaining pages are rendered
  // on-demand by the preload effect below as the user navigates.
  useEffect(() => {
    if (!pdf || numPages === 0) return;
    const initial = Array.from({ length: Math.min(INITIAL_BATCH, numPages) }, (_, i) => i);
    renderBatch(initial);
  }, [pdf, numPages, renderBatch]);

  // Render thumbnails when panel opens
  useEffect(() => {
    if (!showThumbs || !pdf) return;
    for (let i = 0; i < numPages; i += 1) {
      if (!thumbs[i]) {
        void renderThumbnail(i);
      }
    }
  }, [showThumbs, pdf, numPages, thumbs, renderThumbnail]);

  // Preload window around current page and evict pages outside the eviction
  // range to keep memory bounded for long PDFs.
  useEffect(() => {
    if (!pdf || numPages === 0) return;
    const ahead = Array.from({ length: PRELOAD_AHEAD }, (_, i) => currentPage + i + 1);
    const behind = Array.from({ length: PRELOAD_BEHIND }, (_, i) => currentPage - i - 1);
    renderBatch([...ahead, ...behind]);

    const keepFrom = Math.max(0, currentPage - EVICT_BEHIND);
    const keepTo = Math.min(numPages - 1, currentPage + EVICT_AHEAD);
    setPages((current) => {
      let mutated = false;
      const next = current.map((p) => {
        if (p.objectUrl && (p.index < keepFrom || p.index > keepTo)) {
          URL.revokeObjectURL(p.objectUrl);
          mutated = true;
          return { ...p, objectUrl: null, renderedScale: 0 };
        }
        return p;
      });
      if (!mutated) return current;
      pagesRef.current = next;
      return next;
    });
  }, [currentPage, pdf, numPages, renderBatch]);

  // Re-render the visible spread at higher resolution when user zooms in
  useEffect(() => {
    if (!pdf || zoom < HQ_ZOOM_THRESHOLD) return;
    const baseScale = isPortrait ? RENDER_SCALE_MOBILE : RENDER_SCALE_DESKTOP;
    const targetScale = baseScale * Math.min(zoom, 2.4);
    const visible = effectivePortrait
      ? [currentPage]
      : [currentPage, currentPage + 1];
    visible.forEach((i) => {
      if (i >= 0 && i < numPages) {
        void renderPage(i, targetScale);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, currentPage, pdf, numPages]);

  // Clamp currentPage if it exceeds numPages (e.g. saved progress points to
  // a page that no longer exists after the PDF was replaced with a shorter one).
  useEffect(() => {
    if (numPages > 0 && currentPage >= numPages) {
      setCurrentPage(numPages - 1);
    }
  }, [numPages, currentPage]);

  // Sync input field with current page
  useEffect(() => {
    setPageInputValue(String(currentPage + 1));
  }, [currentPage]);

  // Notify parent of page changes (after document is loaded so total is known)
  const onPageChangeRef = useRef(onPageChange);
  useEffect(() => {
    onPageChangeRef.current = onPageChange;
  });
  useEffect(() => {
    if (numPages > 0) {
      onPageChangeRef.current?.(currentPage, numPages);
    }
  }, [currentPage, numPages]);

  // When transitioning into zoom mode for the first time (zoom: 1 -> >1),
  // center the scroll position once so the book is in view. Subsequent zoom
  // changes preserve the user's current pan position so the book doesn't
  // feel "magnetic" — they're free to drag the book anywhere on screen.
  const prevZoomRef = useRef(zoom);
  useEffect(() => {
    const el = readerScrollRef.current;
    const prev = prevZoomRef.current;
    prevZoomRef.current = zoom;
    if (!el) return;
    if (prev <= 1 && zoom > 1) {
      requestAnimationFrame(() => {
        el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
        el.scrollTop = (el.scrollHeight - el.clientHeight) / 2;
      });
    }
  }, [zoom]);

  const flipNext = useCallback(() => flipBookRef.current?.pageFlip()?.flipNext(), []);
  const flipPrev = useCallback(() => flipBookRef.current?.pageFlip()?.flipPrev(), []);
  const goToPage = useCallback(
    (target: number) => {
      const safe = Math.max(0, Math.min(numPages - 1, target));
      flipBookRef.current?.pageFlip()?.turnToPage(safe);
    },
    [numPages]
  );

  const toggleFullscreen = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      void el.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const dismissOrientationHint = useCallback(() => {
    setOrientationHintDismissed(true);
    try {
      sessionStorage.setItem('flipbook-hint-dismissed', '1');
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleBookDoubleClick = useCallback(() => {
    setZoom((current) => (current >= 1.5 ? 1 : 1.5));
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        flipNext();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        flipPrev();
      } else if (event.key === 'Home') {
        event.preventDefault();
        goToPage(0);
      } else if (event.key === 'End') {
        event.preventDefault();
        goToPage(numPages - 1);
      } else if (event.key.toLowerCase() === 'f') {
        event.preventDefault();
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [flipNext, flipPrev, goToPage, numPages, toggleFullscreen]);

  const handlePageInputCommit = () => {
    const parsed = Number.parseInt(pageInputValue, 10);
    if (Number.isFinite(parsed)) {
      goToPage(parsed - 1);
    } else {
      setPageInputValue(String(currentPage + 1));
    }
  };

  // Compute responsive flipbook size
  const effectivePortrait = isPortrait || numPages === 1;
  const isMobile = viewport.width < 640;
  const isShortViewport = viewport.height < 600;

  const { bookWidth, bookHeight } = useMemo(() => {
    const ratio = pageDimensions.width / pageDimensions.height || 0.75;
    // Vertical chrome budget: site header + back nav + reader top bar + bottom toolbar
    const verticalChrome = isFullscreen
      ? 120
      : isShortViewport
      ? 180
      : isMobile
      ? 280
      : 240;
    const horizontalChrome = showThumbs && !isMobile ? 280 : isMobile ? 32 : 96;
    const minBookHeight = isShortViewport ? 220 : isMobile ? 360 : 420;
    const maxHeight = Math.max(minBookHeight, viewport.height - verticalChrome);
    const maxWidth = effectivePortrait
      ? Math.min(viewport.width - horizontalChrome, 640)
      : Math.min(viewport.width - horizontalChrome, 1400);
    let height = maxHeight;
    let width = effectivePortrait ? height * ratio : height * ratio * 2;
    if (width > maxWidth) {
      width = maxWidth;
      height = effectivePortrait ? width / ratio : (width / 2) / ratio;
    }
    return {
      bookWidth: Math.floor(effectivePortrait ? width : width / 2),
      bookHeight: Math.floor(height),
    };
  }, [pageDimensions, effectivePortrait, isFullscreen, viewport, showThumbs, isMobile, isShortViewport]);

  if (error) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center text-destructive">
        {error}
      </div>
    );
  }

  const ready = Boolean(pdf) && numPages > 0 && pages.some((p) => p.objectUrl);
  const progressPercent = Math.round(loadProgress * 100);

  return (
    <div
      ref={containerRef}
      style={
        isFullscreen
          ? undefined
          : {
              minHeight: `min(640px, calc(100dvh - ${isMobile ? 160 : 200}px))`,
            }
      }
      className={cn(
        'relative flex w-full flex-col overflow-hidden rounded-xl bg-gradient-to-br from-stone-900 via-stone-800 to-stone-900 shadow-2xl sm:rounded-2xl',
        isFullscreen && 'min-h-screen rounded-none'
      )}
    >
      {/* Top status bar */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2 text-xs text-stone-300 sm:px-4">
        <div className="min-w-0 flex-1 truncate font-medium text-stone-200">{title}</div>
        <div className="flex shrink-0 items-center gap-2">
          {numPages > 0 && (
            <span>
              {currentPage + 1} / {numPages}
            </span>
          )}
          {!ready && progressPercent < 100 && numPages > 0 && (
            <span className="hidden items-center gap-1 text-stone-400 sm:inline-flex">
              <Loader2 className="h-3 w-3 animate-spin" />
              {progressPercent}%
            </span>
          )}
        </div>
      </div>

      {/* Orientation hint for landscape mobile / short viewports */}
      {isShortViewport &&
        viewport.width > viewport.height &&
        viewport.width < 1100 &&
        !isFullscreen &&
        !orientationHintDismissed &&
        ready && (
          <div className="absolute inset-x-2 top-12 z-30 flex items-start gap-2 rounded-lg border border-brand-accent/40 bg-stone-950/95 p-3 text-xs text-stone-100 shadow-lg backdrop-blur sm:inset-x-4 sm:text-sm">
            <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
            <div className="flex-1">
              <p className="font-medium">Tampilan landscape kini menampilkan 2 halaman</p>
              <p className="mt-0.5 text-stone-300">
                Aktifkan layar penuh untuk pengalaman membaca yang lebih luas. Cubit dengan dua jari untuk zoom.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  className="h-7 bg-brand-accent text-stone-900 hover:bg-brand-accent-hover"
                  onClick={() => {
                    toggleFullscreen();
                    dismissOrientationHint();
                  }}
                >
                  <Maximize2 className="mr-1 h-3 w-3" />
                  Layar Penuh
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 text-stone-300 hover:bg-white/10 hover:text-white"
                  onClick={dismissOrientationHint}
                >
                  Lanjutkan
                </Button>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissOrientationHint}
              className="rounded p-1 text-stone-400 hover:bg-white/10 hover:text-white"
              aria-label="Tutup saran"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

      {/* Reader area */}
      <div className="relative flex flex-1 overflow-hidden">
        {showThumbs && (
          <ThumbnailPanel
            count={numPages}
            thumbs={thumbs}
            currentPage={currentPage}
            onSelect={(index) => {
              goToPage(index);
              if (isPortrait) setShowThumbs(false);
            }}
            onClose={() => setShowThumbs(false)}
          />
        )}

        <div
          ref={readerScrollRef}
          // Always overflow-auto + m-auto on the child so the book can be panned
          // freely at any zoom level. `m-auto` keeps the book centered when it
          // fits inside the viewport, and lets the user scroll without being
          // snapped back to a fixed position when it doesn't (no "magnet" feel).
          className="flex flex-1 overflow-auto p-2 sm:p-8 [&>*]:m-auto"
        >
          {!ready ? (
            <div className="flex flex-col items-center gap-3 text-stone-300">
              <Loader2 className="h-8 w-8 animate-spin text-brand-accent" />
              <span className="text-sm">Memuat flipbook…</span>
              {numPages > 0 && (
                <div className="h-1 w-48 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-brand-accent transition-all"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              )}
            </div>
          ) : (
            <div
              ref={outerWrapperRef}
              style={{
                width: bookWidth * (effectivePortrait ? 1 : 2) * zoom,
                height: bookHeight * zoom,
              }}
              className="shrink-0"
              onDoubleClick={handleBookDoubleClick}
            >
              {/*
                Apply zoom via CSS transform on a wrapper instead of resizing
                HTMLFlipBook. Resizing the flipbook (or changing its `key`) on
                every zoom step caused the library to re-mount, which made
                page-flip gestures fail intermittently on mobile.
              */}
              <div
                ref={innerWrapperRef}
                style={{
                  width: bookWidth * (effectivePortrait ? 1 : 2),
                  height: bookHeight,
                  transform: `scale(${zoom})`,
                  transformOrigin: 'top left',
                }}
              >
              <HTMLFlipBook
                key={`book-${effectivePortrait ? 'p' : 'l'}`}
                ref={flipBookRef as unknown as React.RefObject<HTMLDivElement>}
                width={bookWidth}
                height={bookHeight}
                size="fixed"
                minWidth={280}
                maxWidth={3000}
                minHeight={400}
                maxHeight={3600}
                drawShadow
                flippingTime={650}
                showCover
                mobileScrollSupport
                usePortrait={effectivePortrait}
                maxShadowOpacity={0.5}
                className="book-flip"
                style={{}}
                startPage={currentPage}
                startZIndex={0}
                autoSize
                clickEventForward
                useMouseEvents
                swipeDistance={30}
                showPageCorners
                disableFlipByClick={false}
                onFlip={(event: { data: number }) => setCurrentPage(event.data)}
              >
                {pages.map((page) => (
                  <PageFace key={page.index} page={page} />
                ))}
              </HTMLFlipBook>
              </div>
            </div>
          )}
        </div>

        {/* Overlay arrow buttons for touch devices.
            Touch swipe-to-flip is disabled on these devices (see touch
            handlers above), so users navigate via these buttons or via the
            bottom toolbar. Hidden when zoomed in to avoid covering the
            text the user is reading; bottom toolbar still has prev/next. */}
        {isTouchDevice && ready && zoom <= 1 && (
          <>
            <button
              type="button"
              onClick={flipPrev}
              disabled={currentPage <= 0}
              className="absolute left-1 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-stone-950/55 text-white shadow-lg backdrop-blur-sm transition hover:bg-stone-900/80 active:scale-95 disabled:opacity-30 sm:left-3 sm:h-14 sm:w-14"
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="h-6 w-6 sm:h-7 sm:w-7" />
            </button>
            <button
              type="button"
              onClick={flipNext}
              disabled={currentPage >= numPages - 1}
              className="absolute right-1 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-stone-950/55 text-white shadow-lg backdrop-blur-sm transition hover:bg-stone-900/80 active:scale-95 disabled:opacity-30 sm:right-3 sm:h-14 sm:w-14"
              aria-label="Halaman berikutnya"
            >
              <ChevronRight className="h-6 w-6 sm:h-7 sm:w-7" />
            </button>
          </>
        )}
      </div>

      {/* Bottom toolbar */}
      <div className="flex items-center justify-between gap-1 border-t border-white/10 bg-stone-950/60 px-2 py-1.5 backdrop-blur sm:gap-2 sm:px-3 sm:py-2">
        <div className="flex items-center gap-0.5 sm:gap-1">
          <ToolbarButton onClick={() => goToPage(0)} title="Halaman pertama (Home)" hideOnMobile>
            <ChevronsLeft className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton onClick={flipPrev} title="Sebelumnya (←)">
            <ChevronLeft className="h-4 w-4" />
          </ToolbarButton>
          <div className="flex items-center gap-1 text-xs text-stone-300">
            <Input
              type="text"
              inputMode="numeric"
              value={pageInputValue}
              onChange={(event) => setPageInputValue(event.target.value)}
              onBlur={handlePageInputCommit}
              onKeyDown={(event) => event.key === 'Enter' && handlePageInputCommit()}
              className="h-7 w-10 border-white/20 bg-white/10 px-1 text-center text-xs text-stone-100 focus-visible:ring-brand-accent sm:h-8 sm:w-14 sm:text-sm"
            />
            <span className="text-stone-400">/ {numPages || '—'}</span>
          </div>
          <ToolbarButton onClick={flipNext} title="Berikutnya (→)">
            <ChevronRight className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton onClick={() => goToPage(numPages - 1)} title="Halaman terakhir (End)" hideOnMobile>
            <ChevronsRight className="h-4 w-4" />
          </ToolbarButton>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1">
          <ToolbarButton
            onClick={() => setZoom((z) => Math.max(ZOOM_MIN, +(z - ZOOM_STEP).toFixed(2)))}
            title="Perkecil"
            disabled={zoom <= ZOOM_MIN}
          >
            <ZoomOut className="h-4 w-4" />
          </ToolbarButton>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="hidden rounded px-2 text-xs text-stone-300 hover:text-white sm:inline"
            title="Reset zoom"
          >
            {Math.round(zoom * 100)}%
          </button>
          <ToolbarButton
            onClick={() => setZoom((z) => Math.min(ZOOM_MAX, +(z + ZOOM_STEP).toFixed(2)))}
            title="Perbesar"
            disabled={zoom >= ZOOM_MAX}
          >
            <ZoomIn className="h-4 w-4" />
          </ToolbarButton>
          <div className="mx-1 hidden h-5 w-px bg-white/15 sm:block" />
          <ToolbarButton
            onClick={() => setShowThumbs((v) => !v)}
            active={showThumbs}
            title="Thumbnail halaman"
          >
            <LayoutGrid className="h-4 w-4" />
          </ToolbarButton>
          {extraToolbarSlot}
          {onShare && (
            <ToolbarButton onClick={onShare} title="Bagikan link">
              <Share2 className="h-4 w-4" />
            </ToolbarButton>
          )}
          <ToolbarButton asChild title="Unduh PDF" hideOnMobile>
            <a href={pdfUrl} download>
              <Download className="h-4 w-4" />
            </a>
          </ToolbarButton>
          <ToolbarButton onClick={toggleFullscreen} title="Layar penuh (F)">
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </ToolbarButton>
        </div>
      </div>
    </div>
  );
}

interface ToolbarButtonProps {
  children: ReactNode;
  onClick?: () => void;
  title: string;
  disabled?: boolean;
  active?: boolean;
  asChild?: boolean;
  hideOnMobile?: boolean;
}

function ToolbarButton({ children, onClick, title, disabled, active, asChild, hideOnMobile }: ToolbarButtonProps) {
  return (
    <Button
      type="button"
      size="icon"
      variant="ghost"
      onClick={onClick}
      disabled={disabled}
      title={title}
      asChild={asChild}
      className={cn(
        'h-9 min-h-9 w-9 min-w-9 text-stone-300 hover:bg-white/10 hover:text-white disabled:opacity-40 sm:h-9 sm:w-9',
        active && 'bg-white/10 text-white',
        hideOnMobile && 'hidden sm:inline-flex'
      )}
    >
      {children}
    </Button>
  );
}

const PageFace = forwardRef<HTMLDivElement, { page: PdfPageImage }>(({ page }, ref) => {
  return (
    <div
      ref={ref}
      className="book-page flex h-full w-full items-center justify-center overflow-hidden bg-white"
    >
      {page.objectUrl ? (
        <img
          src={page.objectUrl}
          alt={`Halaman ${page.index + 1}`}
          draggable={false}
          className="block h-full w-full select-none object-contain"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-stone-100 text-stone-500">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="text-xs">Memuat halaman {page.index + 1}…</span>
        </div>
      )}
    </div>
  );
});
PageFace.displayName = 'PageFace';

interface ThumbnailPanelProps {
  count: number;
  thumbs: Record<number, string>;
  currentPage: number;
  onSelect: (index: number) => void;
  onClose: () => void;
}

function ThumbnailPanel({ count, thumbs, currentPage, onSelect, onClose }: ThumbnailPanelProps) {
  return (
    <aside className="absolute inset-y-0 left-0 z-20 w-44 overflow-y-auto border-r border-white/10 bg-stone-950/95 p-3 backdrop-blur sm:relative sm:z-0 sm:w-56 sm:bg-stone-950/85">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-stone-300">Halaman</span>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-stone-400 hover:bg-white/10 hover:text-white sm:hidden"
          aria-label="Tutup"
        >
          ×
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {Array.from({ length: count }, (_, i) => i).map((i) => (
          <button
            key={i}
            type="button"
            onClick={() => onSelect(i)}
            className={cn(
              'group relative overflow-hidden rounded border border-white/10 bg-stone-800 transition hover:border-brand-accent',
              currentPage === i && 'border-brand-accent ring-2 ring-brand-accent/40'
            )}
            title={`Halaman ${i + 1}`}
          >
            {thumbs[i] ? (
              <img
                src={thumbs[i]}
                alt={`Thumb ${i + 1}`}
                className="block aspect-[3/4] w-full object-cover"
                draggable={false}
              />
            ) : (
              <div className="flex aspect-[3/4] w-full items-center justify-center text-stone-500">
                <Loader2 className="h-3 w-3 animate-spin" />
              </div>
            )}
            <span className="absolute bottom-1 right-1 rounded bg-black/60 px-1 text-[10px] text-white">
              {i + 1}
            </span>
          </button>
        ))}
      </div>
    </aside>
  );
}
