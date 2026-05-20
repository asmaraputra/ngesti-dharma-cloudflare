import { memo, useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  TransformComponent,
  TransformWrapper,
  type ReactZoomPanPinchContentRef,
} from 'react-zoom-pan-pinch';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface FlipbookZoomViewProps {
  pageImages: Array<string | null>;
  currentPage: number;
  numPages: number;
  pageWidth: number;
  pageHeight: number;
  isTwoPage: boolean;
  onExitZoom: () => void;
  onFlipNext: () => void;
  onFlipPrev: () => void;
  extraToolbarSlot?: ReactNode;
}

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const ZOOM_STEP = 0.5;

function ZoomPage({ src, pageNumber }: { src: string | null; pageNumber: number }) {
  return (
    <div
      className="relative overflow-hidden bg-white shadow-2xl"
      style={{ width: '50%', aspectRatio: 'auto' }}
    >
      {src ? (
        <img
          src={src}
          alt={`Halaman ${pageNumber}`}
          className="block h-full w-full object-contain select-none"
          draggable={false}
        />
      ) : (
        <div className="flex aspect-[1/1.41] w-full items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-neutral-400" />
        </div>
      )}
    </div>
  );
}

export const FlipbookZoomView = memo(function FlipbookZoomView({
  pageImages,
  currentPage,
  numPages,
  pageWidth,
  pageHeight,
  isTwoPage,
  onExitZoom,
  onFlipNext,
  onFlipPrev,
  extraToolbarSlot,
}: FlipbookZoomViewProps) {
  const transformRef = useRef<ReactZoomPanPinchContentRef>(null);
  const [scale, setScale] = useState(1);

  const atStart = currentPage <= 0;
  const atEnd = currentPage >= numPages - 1;

  const isCover = currentPage === 0;
  const isLast = currentPage === numPages - 1;
  const showSpread = isTwoPage && !isCover && !isLast && currentPage + 1 < numPages;

  const zoomIn = useCallback(() => transformRef.current?.zoomIn(ZOOM_STEP), []);
  const zoomOut = useCallback(() => transformRef.current?.zoomOut(ZOOM_STEP), []);
  const reset = useCallback(() => transformRef.current?.resetTransform(), []);

  // Reset zoom whenever the user flips a page
  const handleFlipPrev = useCallback(() => {
    transformRef.current?.resetTransform();
    onFlipPrev();
  }, [onFlipPrev]);

  const handleFlipNext = useCallback(() => {
    transformRef.current?.resetTransform();
    onFlipNext();
  }, [onFlipNext]);

  const pageLabel = useMemo(() => {
    if (numPages === 0) return '—';
    if (!showSpread) return `${currentPage + 1} / ${numPages}`;
    return `${currentPage + 1}–${currentPage + 2} / ${numPages}`;
  }, [currentPage, numPages, showSpread]);

  const spreadWidth = showSpread ? pageWidth * 2 : pageWidth;

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-[#444] select-none">
      {/* Zoomable canvas */}
      <div className="relative min-h-0 flex-1">
        <TransformWrapper
          ref={transformRef}
          minScale={MIN_SCALE}
          maxScale={MAX_SCALE}
          initialScale={1}
          centerOnInit
          centerZoomedOut
          limitToBounds
          doubleClick={{ mode: 'toggle', step: 1, animationTime: 220 }}
          wheel={{ step: 0.15, smoothStep: 0.008 }}
          panning={{ velocityDisabled: true }}
          onTransformed={(_ref, state) => setScale(state.scale)}
        >
          <TransformComponent
            wrapperStyle={{ width: '100%', height: '100%' }}
            contentStyle={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div
              className="relative flex items-stretch justify-center shadow-2xl"
              style={{ width: spreadWidth, height: pageHeight }}
            >
              {showSpread ? (
                <>
                  <ZoomPage src={pageImages[currentPage]} pageNumber={currentPage + 1} />
                  <ZoomPage src={pageImages[currentPage + 1]} pageNumber={currentPage + 2} />
                  {/* Soft binding shadow down the middle */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-1/2 w-12 -translate-x-1/2"
                    style={{
                      background:
                        'linear-gradient(to right, transparent, rgba(0,0,0,0.18) 45%, rgba(0,0,0,0.25) 50%, rgba(0,0,0,0.18) 55%, transparent)',
                    }}
                  />
                </>
              ) : (
                <div className="relative h-full w-full overflow-hidden bg-white shadow-2xl">
                  {pageImages[currentPage] ? (
                    <img
                      src={pageImages[currentPage] ?? undefined}
                      alt={`Halaman ${currentPage + 1}`}
                      className="block h-full w-full object-contain select-none"
                      draggable={false}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <Loader2 className="h-6 w-6 animate-spin text-neutral-400" />
                    </div>
                  )}
                </div>
              )}
            </div>
          </TransformComponent>
        </TransformWrapper>
      </div>

      {/* Floating top toolbar (FlipHTML5 style) */}
      <div
        className={cn(
          'pointer-events-none absolute left-1/2 top-4 z-40 -translate-x-1/2',
          'flex items-center gap-1 rounded-full border border-white/10',
          'bg-stone-950/85 px-2 py-1.5 shadow-2xl backdrop-blur-md',
        )}
      >
        <div className="pointer-events-auto flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={zoomIn}
            disabled={scale >= MAX_SCALE}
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
            onClick={zoomOut}
            disabled={scale <= MIN_SCALE}
            title="Perkecil"
            aria-label="Perkecil"
            className="h-8 w-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white"
          >
            <ZoomOut className="h-4 w-4" />
          </Button>

          <span className="min-w-[42px] text-center text-xs tabular-nums text-white/70">
            {Math.round(scale * 100)}%
          </span>

          <div className="mx-1 h-4 w-px bg-white/15" aria-hidden="true" />

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleFlipPrev}
            disabled={atStart}
            title="Halaman sebelumnya"
            aria-label="Halaman sebelumnya"
            className="h-8 w-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          <span className="min-w-[74px] text-center text-xs tabular-nums text-white/70">
            {pageLabel}
          </span>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleFlipNext}
            disabled={atEnd}
            title="Halaman berikutnya"
            aria-label="Halaman berikutnya"
            className="h-8 w-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>

          <div className="mx-1 h-4 w-px bg-white/15" aria-hidden="true" />

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={reset}
            disabled={scale === 1}
            title="Reset zoom"
            aria-label="Reset zoom"
            className="h-8 w-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-30"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>

          {extraToolbarSlot ? (
            <>
              <div className="mx-1 h-4 w-px bg-white/15" aria-hidden="true" />
              {extraToolbarSlot}
            </>
          ) : null}

          <div className="mx-1 h-4 w-px bg-white/15" aria-hidden="true" />

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onExitZoom}
            title="Keluar mode zoom"
            aria-label="Keluar mode zoom"
            className="h-8 w-8 rounded-full text-amber-300 hover:bg-white/10 hover:text-amber-200"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
});

export default FlipbookZoomView;
