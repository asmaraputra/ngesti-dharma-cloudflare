import { useCallback, useEffect, useRef, useState } from 'react';

export type FlipDirection = 'forward' | 'backward';

export interface FlipState {
  /** True while a flip animation or drag is in progress. */
  active: boolean;
  /** 0..1 progress of the current flip. Only meaningful when `active`. */
  progress: number;
  direction: FlipDirection;
}

interface FlipControllerOptions {
  /** Total page count. */
  totalPages: number;
  /** Whether the spread shows two pages (false = portrait/single page). */
  twoPage: boolean;
  /** Initial page index (0-based). */
  initialPage?: number;
  /** Auto-complete duration in ms. KOREKSI-02: progress-based easing. */
  autoCompleteDuration?: number;
  /** Lerp factor while dragging (0..1, higher = more responsive). KOREKSI-02. */
  dragLerpFactor?: number;
  /** Callback fired after a flip resolves (page committed). */
  onPageChange?: (page: number) => void;
}

interface FlipControllerHandle {
  /** Currently committed page index (left page when twoPage=true). */
  currentPage: number;
  flipState: FlipState;
  /** Immediately animate forward one spread (or one page in portrait). */
  flipNext: () => void;
  /** Immediately animate backward one spread. */
  flipPrev: () => void;
  /** Jump to a page without animation. */
  goToPage: (index: number) => void;
  /** Begin a user-driven drag. The leaf snaps in the given direction. */
  startDrag: (direction: FlipDirection) => boolean;
  /** Update target progress (0..1) during a drag. */
  updateDrag: (progress: number) => void;
  /** Release a drag; the controller decides whether to complete or snap back. */
  endDrag: (commit: boolean) => void;
  /** Cancel any in-progress animation/drag. */
  cancel: () => void;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function useFlipController({
  totalPages,
  twoPage,
  initialPage = 0,
  autoCompleteDuration = 650,
  dragLerpFactor = 0.35,
  onPageChange,
}: FlipControllerOptions): FlipControllerHandle {
  const [currentPage, setCurrentPage] = useState(() =>
    Math.max(0, Math.min(totalPages - 1, initialPage)),
  );
  const [flipState, setFlipState] = useState<FlipState>({
    active: false,
    progress: 0,
    direction: 'forward',
  });

  const stride = twoPage ? 2 : 1;

  // Refs mirror state for use inside the rAF loop without re-binding.
  const flipStateRef = useRef(flipState);
  flipStateRef.current = flipState;
  const currentPageRef = useRef(currentPage);
  currentPageRef.current = currentPage;
  const onPageChangeRef = useRef(onPageChange);
  onPageChangeRef.current = onPageChange;

  // Animation state (set by startAuto/dragMode)
  const animRef = useRef<{
    mode: 'auto' | 'drag' | null;
    direction: FlipDirection;
    /** Progress at the start of the current animation segment. */
    start: number;
    /** Target progress (1.0 for complete, 0.0 for snap-back). */
    target: number;
    /** Wall-clock time when the auto animation began. */
    startedAt: number;
    /** Drag target progress, updated externally; consumed by lerp. */
    dragTarget: number;
  }>({
    mode: null,
    direction: 'forward',
    start: 0,
    target: 0,
    startedAt: 0,
    dragTarget: 0,
  });

  const rafIdRef = useRef<number | null>(null);

  const stopRaf = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  const tick = useCallback(() => {
    rafIdRef.current = null;
    const anim = animRef.current;
    if (!anim.mode) return;

    const state = flipStateRef.current;

    if (anim.mode === 'auto') {
      // Progress-based easing (KOREKSI-02): elapsed/duration → easeInOutCubic.
      const now = performance.now();
      const elapsed = now - anim.startedAt;
      const duration = Math.max(autoCompleteDuration, 1);
      const t = Math.min(1, elapsed / duration);
      const eased = easeInOutCubic(t);
      const progress = anim.start + (anim.target - anim.start) * eased;
      setFlipState({ active: true, progress, direction: anim.direction });

      if (t >= 1) {
        // Animation complete; commit page change if target is 1.0.
        const completed = anim.target >= 0.999;
        anim.mode = null;
        if (completed) {
          const delta = anim.direction === 'forward' ? stride : -stride;
          const newPage = Math.max(
            0,
            Math.min(totalPages - 1, currentPageRef.current + delta),
          );
          setCurrentPage(newPage);
          onPageChangeRef.current?.(newPage);
        }
        setFlipState({ active: false, progress: 0, direction: anim.direction });
        return;
      }
      rafIdRef.current = requestAnimationFrame(tick);
      return;
    }

    if (anim.mode === 'drag') {
      // Lerp current progress toward dragTarget at `dragLerpFactor` per frame.
      const next = state.progress + (anim.dragTarget - state.progress) * dragLerpFactor;
      // Continue lerping until very close to target.
      if (Math.abs(next - anim.dragTarget) > 0.0005 || next !== state.progress) {
        setFlipState({ active: true, progress: next, direction: anim.direction });
        rafIdRef.current = requestAnimationFrame(tick);
      } else {
        // Settled at target; keep listening but don't churn.
        setFlipState({ active: true, progress: anim.dragTarget, direction: anim.direction });
      }
      return;
    }
  }, [autoCompleteDuration, dragLerpFactor, stride, totalPages]);

  const ensureRaf = useCallback(() => {
    if (rafIdRef.current === null) {
      rafIdRef.current = requestAnimationFrame(tick);
    }
  }, [tick]);

  // Cleanup on unmount.
  useEffect(() => {
    return () => stopRaf();
  }, [stopRaf]);

  const startAuto = useCallback(
    (direction: FlipDirection, fromProgress: number, toProgress: number) => {
      animRef.current = {
        mode: 'auto',
        direction,
        start: fromProgress,
        target: toProgress,
        startedAt: performance.now(),
        dragTarget: 0,
      };
      ensureRaf();
    },
    [ensureRaf],
  );

  const flipNext = useCallback(() => {
    if (flipStateRef.current.active) return;
    if (currentPageRef.current + stride >= totalPages) return;
    setFlipState({ active: true, progress: 0, direction: 'forward' });
    startAuto('forward', 0, 1);
  }, [stride, totalPages, startAuto]);

  const flipPrev = useCallback(() => {
    // MVP: backward navigation is instant. Forward-only animated flip keeps
    // the scene graph & shader logic simple. Backward animation can be added
    // in a follow-up iteration with a mirrored leaf mesh.
    if (flipStateRef.current.active) return;
    if (currentPageRef.current - stride < 0) return;
    stopRaf();
    animRef.current.mode = null;
    const newPage = Math.max(0, currentPageRef.current - stride);
    setFlipState({ active: false, progress: 0, direction: 'forward' });
    setCurrentPage(newPage);
    onPageChangeRef.current?.(newPage);
  }, [stride, stopRaf]);

  const goToPage = useCallback(
    (index: number) => {
      stopRaf();
      animRef.current.mode = null;
      const safe = Math.max(0, Math.min(totalPages - 1, Math.floor(index)));
      // Snap to spread boundary in two-page mode.
      const aligned = twoPage ? Math.floor(safe / 2) * 2 : safe;
      setFlipState({ active: false, progress: 0, direction: 'forward' });
      setCurrentPage(aligned);
      onPageChangeRef.current?.(aligned);
    },
    [stopRaf, totalPages, twoPage],
  );

  const startDrag = useCallback(
    (direction: FlipDirection): boolean => {
      if (flipStateRef.current.active) return false;
      const next =
        direction === 'forward'
          ? currentPageRef.current + stride
          : currentPageRef.current - stride;
      if (next < 0 || next >= totalPages) return false;
      animRef.current = {
        mode: 'drag',
        direction,
        start: 0,
        target: 0,
        startedAt: performance.now(),
        dragTarget: 0,
      };
      setFlipState({ active: true, progress: 0, direction });
      ensureRaf();
      return true;
    },
    [ensureRaf, stride, totalPages],
  );

  const updateDrag = useCallback(
    (progress: number) => {
      if (animRef.current.mode !== 'drag') return;
      animRef.current.dragTarget = Math.max(0, Math.min(1, progress));
      ensureRaf();
    },
    [ensureRaf],
  );

  const endDrag = useCallback(
    (commit: boolean) => {
      const anim = animRef.current;
      if (anim.mode !== 'drag') return;
      const fromProgress = flipStateRef.current.progress;
      startAuto(anim.direction, fromProgress, commit ? 1 : 0);
    },
    [startAuto],
  );

  const cancel = useCallback(() => {
    stopRaf();
    animRef.current.mode = null;
    setFlipState({ active: false, progress: 0, direction: 'forward' });
  }, [stopRaf]);

  return {
    currentPage,
    flipState,
    flipNext,
    flipPrev,
    goToPage,
    startDrag,
    updateDrag,
    endDrag,
    cancel,
  };
}
