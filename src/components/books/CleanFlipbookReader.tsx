import { forwardRef, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import HTMLFlipBook from 'react-pageflip';
import { TransformWrapper, TransformComponent, type ReactZoomPanPinchContentRef } from 'react-zoom-pan-pinch';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Hand,
  Loader2,
  MousePointer2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface CleanFlipbookReaderProps {
  pdfUrl: string;
  pdfData?: ArrayBuffer | Uint8Array;
  title: string;
  initialPage?: number;
  onPageChange?: (page: number, totalPages: number) => void;
  extraToolbarSlot?: ReactNode;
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

type InteractionMode = 'arrow' | 'hand';

const RENDER_SCALE = 1.5;
const MIN_TWO_PAGE_WIDTH = 680;
const PAPER_FILTER_ID = 'cfr-paper-noise';
const PAGE_RATIO = 1.41; // A4-ish height/width ratio
const BOOK_PAD = 4; // px breathing room around the book

const FlipPage = forwardRef<HTMLDivElement, { src: string | null; pageNumber: number }>(
  ({ src, pageNumber }, ref) => (
    <div ref={ref} className="relative overflow-hidden bg-[#fdf8f0]">
      {src ? (
        <img
          src={src}
          alt={`Halaman ${pageNumber}`}
          className="h-full w-full object-contain select-none"
          draggable={false}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-stone-100">
          <Loader2 className="h-6 w-6 animate-spin text-stone-400" />
        </div>
      )}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ filter: `url(#${PAPER_FILTER_ID})`, opacity: 0.06, mixBlendMode: 'multiply' }}
      />
      <span
        className="pointer-events-none absolute bottom-2 right-3 select-none font-serif text-stone-500/60"
        style={{ fontSize: 'calc(10px / var(--czoom, 1))' }}
      >
        {pageNumber}
      </span>
    </div>
  ),
);
FlipPage.displayName = 'FlipPage';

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
  const [mode, setMode] = useState<InteractionMode>('arrow');
  const [zoom, setZoom] = useState(1);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });

  const flipBookRef = useRef<FlipBookHandle>(null);
  const transformRef = useRef<ReactZoomPanPinchContentRef>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new ResizeObserver(([entry]) => {
      setContainerSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const availW = Math.max(200, (containerSize.width || 0) - BOOK_PAD * 2);
  const availH = Math.max(300, (containerSize.height || 0) - BOOK_PAD * 2);
  const isTwoPage = availW >= MIN_TWO_PAGE_WIDTH;

  const [pageWidth, pageHeight] = (() => {
    if (!containerSize.width) return [400, 565] as const;
    if (isTwoPage) {
      const halfW = Math.floor(availW / 2);
      const hFromW = Math.floor(halfW * PAGE_RATIO);
      return hFromW <= availH
        ? ([halfW, hFromW] as const)
        : ([Math.floor(availH / PAGE_RATIO), availH] as const);
    }
    const hFromW = Math.floor(availW * PAGE_RATIO);
    return hFromW <= availH
      ? ([availW, hFromW] as const)
      : ([Math.floor(availH / PAGE_RATIO), availH] as const);
  })();

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    setPageImages([]);
    setNumPages(0);
    setRenderProgress(0);

    (async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

        const sourceData: Uint8Array | undefined = pdfData instanceof Uint8Array
          ? pdfData
          : pdfData ? new Uint8Array(pdfData) : undefined;

        const loadingTask = pdfjs.getDocument(
          sourceData ? { data: sourceData } : { url: pdfUrl },
        );
        const pdf = await loadingTask.promise;
        if (cancelled) return;

        const total = pdf.numPages;
        setNumPages(total);
        setPageImages(Array<null>(total).fill(null));

        for (let i = 1; i <= total; i++) {
          if (cancelled) break;
          const page = await pdf.getPage(i);
          const viewport = page.getViewport({ scale: 1 });
          const scale = Math.min(RENDER_SCALE, 1800 / viewport.width);
          const scaled = page.getViewport({ scale });

          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(scaled.width);
          canvas.height = Math.floor(scaled.height);
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;

          await page.render({ canvasContext: ctx, viewport: scaled, canvas, background: '#ffffff' }).promise;

          if (!cancelled) {
            const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
            setRenderProgress(Math.round((i / total) * 100));
            setPageImages((prev) => {
              const next = [...prev];
              next[i - 1] = dataUrl;
              return next;
            });
          }
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError('Gagal memuat PDF. Silakan coba lagi.');
          console.warn('[CleanFlipbookReader] load error', err);
        }
      }
    })();

    return () => { cancelled = true; };
  }, [pdfUrl, pdfData]);

  const handleFlip = useCallback(
    (e: { data: number }) => {
      setCurrentPage(e.data);
      onPageChange?.(e.data, numPages);
    },
    [numPages, onPageChange],
  );

  const flipNext = useCallback(() => flipBookRef.current?.pageFlip().flipNext(), []);
  const flipPrev = useCallback(() => flipBookRef.current?.pageFlip().flipPrev(), []);
  const zoomIn = useCallback(() => transformRef.current?.zoomIn(0.5), []);
  const zoomOut = useCallback(() => transformRef.current?.zoomOut(0.5), []);
  const resetZoom = useCallback(() => transformRef.current?.resetTransform(), []);

  if (loadError) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3">
        <AlertCircle className="h-10 w-10 text-red-400" />
        <p className="text-sm text-stone-400">{loadError}</p>
      </div>
    );
  }

  const firstPageReady = pageImages.length > 0 && pageImages[0] !== null;
  const isRendering = pageImages.length > 0 && renderProgress < 100;

  const bindingOpacity = Math.max(0, 1 - (zoom - 1) * 1.5);
  const isHandPanning = mode === 'hand' && zoom > 1;

  return (
    <div
      ref={containerRef}
      style={{ '--czoom': zoom } as React.CSSProperties}
      className="relative flex h-full flex-col overflow-hidden bg-stone-900"
    >
      {/* SVG paper-texture filter — defined once, referenced by all FlipPage overlays */}
      <svg width="0" height="0" className="absolute overflow-hidden" aria-hidden="true">
        <defs>
          <filter id={PAPER_FILTER_ID} x="0%" y="0%" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="3" stitchTiles="stitch" result="noise" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>
      </svg>

      {/* Full-screen loading + progressive render overlay */}
      <AnimatePresence>
        {!firstPageReady && (
          <motion.div
            key="loading-overlay"
            className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-5 bg-stone-900"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
          >
            <Loader2 className="h-10 w-10 animate-spin text-amber-400" />
            <div className="flex flex-col items-center gap-3">
              <span className="text-sm text-stone-300">
                {numPages > 0 ? 'Merender halaman…' : 'Memuat PDF…'}
              </span>
              {numPages > 0 && (
                <div className="w-52">
                  <div className="mb-1.5 flex justify-between text-xs text-stone-500">
                    <span>{renderProgress}%</span>
                    <span>
                      {Math.min(Math.round((numPages * renderProgress) / 100), numPages)} / {numPages}
                    </span>
                  </div>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-stone-800">
                    <div
                      className="h-full rounded-full bg-amber-400 transition-[width] duration-300"
                      style={{ width: `${renderProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Slim progress bar (remaining pages after first is visible) */}
      {isRendering && firstPageReady && (
        <div className="absolute inset-x-0 top-0 z-30 h-0.5 bg-stone-800">
          <div
            className="h-full bg-amber-400/70 transition-[width] duration-300"
            style={{ width: `${renderProgress}%` }}
          />
        </div>
      )}

      {/* Flipbook — fades in on first render */}
      <AnimatePresence>
        {firstPageReady && containerSize.width > 0 && (
          <motion.div
            key="flipbook"
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
          >
            <TransformWrapper
              ref={transformRef}
              className="h-full w-full"
              minScale={1}
              maxScale={4}
              initialScale={1}
              limitToBounds={false}
              panning={{ disabled: mode === 'arrow' || zoom <= 1 }}
              wheel={{ step: 0.08 }}
              doubleClick={{ disabled: true }}
              onTransform={(_ref, state) => setZoom(state.scale)}
              centerOnInit
            >
              <TransformComponent
                wrapperClass="!h-full !w-full"
                contentClass="flex items-center justify-center"
              >
                <div
                  className={cn(
                    'relative',
                    isHandPanning ? 'cursor-grab active:cursor-grabbing' : '',
                  )}
                >
                  {/* @ts-expect-error react-pageflip missing forwardRef types */}
                  <HTMLFlipBook
                    ref={flipBookRef}
                    width={pageWidth}
                    height={pageHeight}
                    size="fixed"
                    drawShadow
                    flippingTime={600}
                    usePortrait={!isTwoPage}
                    startPage={initialPage}
                    onFlip={handleFlip}
                    className="shadow-2xl"
                    style={{}}
                    startZIndex={0}
                    useMouseEvents={mode === 'arrow'}
                    swipeDistance={mode === 'arrow' ? 30 : 99999}
                    showPageCorners
                    disableFlipByClick={true}
                    mobileScrollSupport={false}
                  >
                    {pageImages.map((src, idx) => (
                      <FlipPage key={idx} src={src} pageNumber={idx + 1} />
                    ))}
                  </HTMLFlipBook>

                  {/* Centre binding shadow — fades out when zoomed in */}
                  {isTwoPage && bindingOpacity > 0 && (
                    <div
                      className="pointer-events-none absolute inset-y-0 left-1/2 z-10 w-16 -translate-x-1/2"
                      style={{
                        opacity: bindingOpacity,
                        background:
                          'linear-gradient(to right, transparent, rgba(0,0,0,0.12) 35%, rgba(0,0,0,0.20) 50%, rgba(0,0,0,0.12) 65%, transparent)',
                      }}
                    />
                  )}
                </div>
              </TransformComponent>
            </TransformWrapper>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Control overlay — appears only when zoomed in */}
      <AnimatePresence>
        {zoom > 1.05 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.18 }}
            className={cn(
              'absolute bottom-4 left-1/2 z-20 -translate-x-1/2',
              'flex items-center gap-1 rounded-full border border-white/10',
              'bg-stone-950/85 px-2 py-1.5 shadow-xl backdrop-blur-md',
            )}
          >
            <Button
              variant="ghost" size="icon"
              className="h-8 w-8 rounded-full text-stone-300 hover:bg-white/10 hover:text-white"
              onClick={flipPrev} disabled={currentPage <= 0} title="Halaman sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>

            <span className="min-w-[56px] text-center text-xs tabular-nums text-stone-400">
              {numPages > 0 ? `${currentPage + 1} / ${numPages}` : '—'}
            </span>

            <Button
              variant="ghost" size="icon"
              className="h-8 w-8 rounded-full text-stone-300 hover:bg-white/10 hover:text-white"
              onClick={flipNext} disabled={currentPage >= numPages - 1} title="Halaman berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>

            <div className="mx-1 h-4 w-px bg-white/20" />

            <Button
              variant="ghost" size="icon"
              className="h-8 w-8 rounded-full text-stone-300 hover:bg-white/10 hover:text-white"
              onClick={zoomOut} disabled={zoom <= 1} title="Perkecil"
            >
              <ZoomOut className="h-4 w-4" />
            </Button>

            <span className="min-w-[40px] text-center text-xs tabular-nums text-stone-400">
              {Math.round(zoom * 100)}%
            </span>

            <Button
              variant="ghost" size="icon"
              className="h-8 w-8 rounded-full text-stone-300 hover:bg-white/10 hover:text-white"
              onClick={zoomIn} disabled={zoom >= 4} title="Perbesar"
            >
              <ZoomIn className="h-4 w-4" />
            </Button>

            <Button
              variant="ghost" size="icon"
              className="h-8 w-8 rounded-full text-amber-400 hover:bg-white/10"
              onClick={resetZoom} title="Reset zoom"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>

            <div className="mx-1 h-4 w-px bg-white/20" />

            <Button
              variant="ghost" size="icon"
              className={cn(
                'h-8 w-8 rounded-full hover:bg-white/10',
                mode === 'arrow' ? 'text-stone-300 hover:text-white' : 'text-amber-400',
              )}
              onClick={() => setMode((m) => (m === 'arrow' ? 'hand' : 'arrow'))}
              title={mode === 'arrow' ? 'Aktifkan mode geser (Hand)' : 'Aktifkan mode balik (Arrow)'}
            >
              {mode === 'arrow' ? <MousePointer2 className="h-4 w-4" /> : <Hand className="h-4 w-4" />}
            </Button>

            {extraToolbarSlot && (
              <>
                <div className="mx-1 h-4 w-px bg-white/20" />
                {extraToolbarSlot}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default CleanFlipbookReader;
