import {
  forwardRef,
  memo,
  useCallback,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import HTMLFlipBook from 'react-pageflip';
import { ChevronLeft, ChevronRight, Loader2, Maximize2, ZoomIn } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface FlipBookHandle {
  pageFlip: () => {
    flipNext: () => void;
    flipPrev: () => void;
    turnToPage: (page: number) => void;
    getCurrentPageIndex: () => number;
    getPageCount: () => number;
  };
}

interface FlipbookNormalViewProps {
  pageImages: Array<string | null>;
  numPages: number;
  initialPage: number;
  currentPage: number;
  pageWidth: number;
  pageHeight: number;
  isTwoPage: boolean;
  onFlip: (page: number) => void;
  onEnterZoom: () => void;
  onFlipNext: () => void;
  onFlipPrev: () => void;
  onJumpToPage: (page: number) => void;
  onToggleFullscreen: () => void;
  isFullscreen: boolean;
  extraToolbarSlot?: ReactNode;
}

interface FlipPageProps {
  src: string | null;
  pageNumber: number;
}

// Memoized so a single page's src update does NOT re-render every other page.
// react-pageflip is sensitive to children churn — cascading re-renders during
// a flip animation are a primary cause of jitter and choppy transitions.
const FlipPage = memo(
  forwardRef<HTMLDivElement, FlipPageProps>(({ src, pageNumber }, ref) => (
    <div ref={ref} className="relative overflow-hidden bg-white">
      {src ? (
        <img
          src={src}
          alt={`Halaman ${pageNumber}`}
          className="h-full w-full object-contain select-none"
          draggable={false}
          loading="eager"
          decoding="async"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-white">
          <Loader2 className="h-6 w-6 animate-spin text-neutral-400" />
        </div>
      )}
    </div>
  )),
);
FlipPage.displayName = 'FlipPage';

export const FlipbookNormalView = memo(
  forwardRef<FlipBookHandle, FlipbookNormalViewProps>(function FlipbookNormalView(
    {
      pageImages,
      numPages,
      initialPage,
      currentPage,
      pageWidth,
      pageHeight,
      isTwoPage,
      onFlip,
      onEnterZoom,
      onFlipNext,
      onFlipPrev,
      onJumpToPage,
      onToggleFullscreen,
      isFullscreen,
      extraToolbarSlot,
    },
    ref,
  ) {
    const [isScrubbing, setIsScrubbing] = useState(false);
    const scrubberRef = useRef<HTMLDivElement>(null);

    const handleFlipEvent = useCallback(
      (e: { data: number }) => {
        onFlip(e.data);
      },
      [onFlip],
    );

    // Progress bar logic: map currentPage → 0..1 based on total pages
    const progressRatio = numPages > 0 ? currentPage / Math.max(1, numPages - 1) : 0;

    const jumpFromClientX = useCallback(
      (clientX: number) => {
        const el = scrubberRef.current;
        if (!el || numPages === 0) return;
        const rect = el.getBoundingClientRect();
        const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
        const target = Math.round(ratio * (numPages - 1));
        onJumpToPage(target);
      },
      [numPages, onJumpToPage],
    );

    const handleScrubberPointerDown = useCallback(
      (e: React.PointerEvent) => {
        e.preventDefault();
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        setIsScrubbing(true);
        jumpFromClientX(e.clientX);
      },
      [jumpFromClientX],
    );

    const handleScrubberPointerMove = useCallback(
      (e: React.PointerEvent) => {
        if (!isScrubbing) return;
        jumpFromClientX(e.clientX);
      },
      [isScrubbing, jumpFromClientX],
    );

    const handleScrubberPointerUp = useCallback((e: React.PointerEvent) => {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      setIsScrubbing(false);
    }, []);

    // Label showing current spread (e.g. "1" for cover, "2-3" for spread)
    const pageLabel = useMemo(() => {
      if (numPages === 0) return '—';
      if (!isTwoPage) return `${currentPage + 1} / ${numPages}`;
      if (currentPage === 0 || currentPage === numPages - 1) {
        return `${currentPage + 1} / ${numPages}`;
      }
      return `${currentPage + 1}–${Math.min(currentPage + 2, numPages)} / ${numPages}`;
    }, [currentPage, numPages, isTwoPage]);

    // Memoize the page elements array so that unchanged slots return the same
    // React element reference across renders. Combined with FlipPage's memo,
    // this prevents react-pageflip from rebuilding every page node when a
    // single slot finishes loading — the root cause of visible jitter mid-flip.
    const pageElements = useMemo(
      () => pageImages.map((src, idx) => <FlipPage key={idx} src={src} pageNumber={idx + 1} />),
      [pageImages],
    );

    const atStart = currentPage <= 0;
    const atEnd = currentPage >= numPages - 1;

    return (
      <div className="relative flex h-full w-full flex-col">
        {/* Stage with book + side chevrons */}
        <div className="relative flex min-h-0 flex-1 items-center justify-center py-3">
          {/* Left ghost chevron */}
          <button
            type="button"
            onClick={onFlipPrev}
            disabled={atStart}
            aria-label="Halaman sebelumnya"
            className={cn(
              'group absolute left-2 top-1/2 z-10 -translate-y-1/2 sm:left-4',
              'flex h-16 w-10 items-center justify-center rounded-full',
              'text-white/70 transition-all hover:bg-white/10 hover:text-white',
              'disabled:pointer-events-none disabled:opacity-0',
            )}
          >
            <ChevronLeft className="h-10 w-10 drop-shadow" strokeWidth={1.5} />
          </button>

          {/* The flipbook itself */}
          <div style={{ width: pageWidth * (isTwoPage ? 2 : 1), height: pageHeight }}>
            {/* @ts-expect-error react-pageflip exports lack proper ref types */}
            <HTMLFlipBook
              ref={ref}
              width={pageWidth}
              height={pageHeight}
              size="fixed"
              minWidth={200}
              maxWidth={2400}
              minHeight={280}
              maxHeight={3200}
              drawShadow
              maxShadowOpacity={0.5}
              flippingTime={650}
              usePortrait
              showCover
              startPage={initialPage}
              startZIndex={0}
              autoSize={false}
              useMouseEvents
              swipeDistance={24}
              showPageCorners
              disableFlipByClick
              clickEventForward={false}
              mobileScrollSupport={false}
              onFlip={handleFlipEvent}
              className=""
              style={{}}
            >
              {pageElements}
            </HTMLFlipBook>
          </div>

          {/* Right ghost chevron */}
          <button
            type="button"
            onClick={onFlipNext}
            disabled={atEnd}
            aria-label="Halaman berikutnya"
            className={cn(
              'group absolute right-2 top-1/2 z-10 -translate-y-1/2 sm:right-4',
              'flex h-16 w-10 items-center justify-center rounded-full',
              'text-white/70 transition-all hover:bg-white/10 hover:text-white',
              'disabled:pointer-events-none disabled:opacity-0',
            )}
          >
            <ChevronRight className="h-10 w-10 drop-shadow" strokeWidth={1.5} />
          </button>
        </div>

        {/* Bottom toolbar */}
        <div className="relative z-10 flex h-11 shrink-0 items-center gap-3 border-t border-white/5 bg-black/30 px-3 backdrop-blur-sm sm:px-4">
          <span className="hidden shrink-0 text-xs tabular-nums text-white/70 sm:inline-block sm:min-w-[82px]">
            {pageLabel}
          </span>

          {/* Progress scrubber */}
          <div
            ref={scrubberRef}
            role="slider"
            aria-label="Progres halaman"
            aria-valuemin={1}
            aria-valuemax={Math.max(1, numPages)}
            aria-valuenow={currentPage + 1}
            tabIndex={0}
            onPointerDown={handleScrubberPointerDown}
            onPointerMove={handleScrubberPointerMove}
            onPointerUp={handleScrubberPointerUp}
            onPointerCancel={handleScrubberPointerUp}
            className="group relative flex h-6 min-w-0 flex-1 cursor-pointer items-center touch-none"
          >
            <div className="pointer-events-none h-[3px] w-full rounded-full bg-white/15" />
            <div
              className="pointer-events-none absolute left-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-white/60"
              style={{ width: `${Math.max(2, progressRatio * 100)}%` }}
            />
            <div
              className={cn(
                'pointer-events-none absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-white shadow',
                'transition-transform group-hover:scale-125',
                isScrubbing && 'scale-125',
              )}
              style={{ left: `calc(${progressRatio * 100}% - 6px)` }}
            />
          </div>

          <span className="sm:hidden shrink-0 text-xs tabular-nums text-white/70 min-w-[56px] text-right">
            {pageLabel}
          </span>

          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onEnterZoom}
              title="Perbesar"
              aria-label="Perbesar"
              className="h-8 w-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white"
            >
              <ZoomIn className="h-4 w-4" />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
              aria-label={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
              className="h-8 w-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white"
            >
              <Maximize2 className="h-4 w-4" />
            </Button>

            {extraToolbarSlot ? (
              <>
                <div className="mx-1 h-4 w-px bg-white/15" aria-hidden="true" />
                {extraToolbarSlot}
              </>
            ) : null}
          </div>
        </div>
      </div>
    );
  }),
);

export default FlipbookNormalView;
