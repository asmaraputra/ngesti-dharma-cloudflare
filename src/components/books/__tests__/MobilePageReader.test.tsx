import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MobilePageReader } from '../MobilePageReader';

interface MockObserver {
  callback: ResizeObserverCallback;
  target: Element | null;
}

let observers: MockObserver[];
let frames: FrameRequestCallback[];
let originalResizeObserver: typeof ResizeObserver;

function flushFrames() {
  act(() => {
    const pending = frames.splice(0);
    for (const callback of pending) callback(0);
  });
}

function parseTransform(el: HTMLElement): { x: number; y: number; scale: number } {
  const match = el.style.transform.match(/translate\(([^,]+)px,\s*([^)]+)px\)\s*scale\(([^)]+)\)/);
  if (!match) return { x: 0, y: 0, scale: 1 };
  return { x: Number(match[1]), y: Number(match[2]), scale: Number(match[3]) };
}

function mockStageAndImgGeometry(
  stage: HTMLElement,
  img: HTMLImageElement,
  rect: { left: number; top: number; width: number; height: number },
  content: { width: number; height: number },
) {
  Object.defineProperty(stage, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({
      ...rect,
      right: rect.left + rect.width,
      bottom: rect.top + rect.height,
      x: rect.left,
      y: rect.top,
      toJSON: () => rect,
    }),
  });
  Object.defineProperty(img, 'offsetWidth', { configurable: true, value: content.width });
  Object.defineProperty(img, 'offsetHeight', { configurable: true, value: content.height });
}

describe('mobile page navigation', () => {
  it('shows the current page and jumps using one-based page numbers', () => {
    const jump = vi.fn();
    render(<MobilePageReader pageImages={[]} numPages={300} currentPage={148} onFlipPrev={vi.fn()} onFlipNext={vi.fn()} onJumpToPage={jump} />);
    const input = screen.getByRole('spinbutton', { name: 'Nomor halaman' });
    expect(input).toHaveValue(149);
    expect(screen.getByText('/ 300')).toBeInTheDocument();
    fireEvent.change(input, { target: { value: '200' } });
    fireEvent.submit(input.closest('form')!);
    expect(jump).toHaveBeenCalledWith(199);
  });

  it('rejects invalid destinations and keeps navigation available when zoom controls are collapsed', () => {
    const jump = vi.fn();
    render(<MobilePageReader pageImages={[]} numPages={3} currentPage={0} onFlipPrev={vi.fn()} onFlipNext={vi.fn()} onJumpToPage={jump} />);
    const input = screen.getByRole('spinbutton', { name: 'Nomor halaman' });
    for (const value of ['', '0', '4', '1.5']) {
      fireEvent.change(input, { target: { value } });
      fireEvent.submit(input.closest('form')!);
    }
    expect(jump).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Sembunyikan toolbar' }));
    expect(input).toBeVisible();
    expect(screen.getByRole('button', { name: 'Halaman berikutnya' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Halaman sebelumnya' })).toBeDisabled();
  });

  it('keeps collapsed extraToolbarSlot inert and aria-hidden until expanded', () => {
    render(
      <MobilePageReader
        pageImages={[]}
        numPages={3}
        currentPage={0}
        onFlipPrev={vi.fn()}
        onFlipNext={vi.fn()}
        onJumpToPage={vi.fn()}
        extraToolbarSlot={<button type="button">Simpan offline</button>}
      />,
    );
    const slotButton = screen.getByRole('button', { name: 'Simpan offline' });
    const panel = slotButton.closest('[aria-hidden]') as HTMLElement;
    expect(panel).toHaveAttribute('aria-hidden', 'false');
    expect(panel.inert).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Sembunyikan toolbar' }));
    expect(panel).toHaveAttribute('aria-hidden', 'true');
    expect(panel.inert).toBe(true);
    expect(screen.queryByRole('button', { name: 'Simpan offline' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Tampilkan toolbar' }));
    expect(panel).toHaveAttribute('aria-hidden', 'false');
    expect(panel.inert).toBe(false);
    expect(screen.getByRole('button', { name: 'Simpan offline' })).toBeEnabled();
  });
});

describe('mobile gestures and resize anchoring', () => {
  beforeEach(() => {
    observers = [];
    frames = [];
    originalResizeObserver = globalThis.ResizeObserver;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        entry: MockObserver;
        constructor(callback: ResizeObserverCallback) {
          this.entry = { callback, target: null };
          observers.push(this.entry);
        }
        observe(target: Element) {
          this.entry.target = target;
        }
        unobserve() {}
        disconnect() {}
      },
    );
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frames.push(callback);
      return frames.length;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.stubGlobal('ResizeObserver', originalResizeObserver);
    vi.restoreAllMocks();
  });

  it('preserves scale and keeps top-aligned text within 1px when viewport height shrinks', () => {
    const view = render(
      <MobilePageReader
        pageImages={['blob:page-1']}
        numPages={3}
        currentPage={0}
        onFlipPrev={vi.fn()}
        onFlipNext={vi.fn()}
        onJumpToPage={vi.fn()}
      />,
    );
    const stage = view.container.querySelector<HTMLElement>('[style*="touch-action: none"]')!;
    const content = stage.firstElementChild as HTMLElement;
    const img = screen.getByAltText('Halaman 1') as HTMLImageElement;

    mockStageAndImgGeometry(stage, img, { left: 0, top: 44, width: 360, height: 659 }, { width: 360, height: 509 });
    fireEvent.load(img);

    // Zoom to 1.5x and pan all the way to top edge.
    fireEvent.click(screen.getByRole('button', { name: 'Perbesar' }));
    flushFrames();
    fireEvent.pointerDown(stage, { pointerId: 1, clientX: 180, clientY: 200 });
    fireEvent.pointerMove(stage, { pointerId: 1, clientX: 180, clientY: 450 });
    fireEvent.pointerUp(stage, { pointerId: 1, clientX: 180, clientY: 450 });
    flushFrames();

    const before = parseTransform(content);
    expect(before.scale).toBe(1.5);
    const topBefore = 659 / 2 + before.y - (509 * before.scale) / 2;
    expect(Math.abs(topBefore)).toBeLessThanOrEqual(1);

    // Shrink viewport height by 70px (360x800 -> 360x730).
    mockStageAndImgGeometry(stage, img, { left: 0, top: 44, width: 360, height: 589 }, { width: 360, height: 509 });
    act(() => {
      for (const observer of observers) {
        observer.callback([], {} as ResizeObserver);
      }
    });
    flushFrames();

    const after = parseTransform(content);
    expect(after.scale).toBe(1.5);
    expect(content.style.transition).toBe('none');
    const topAfter = 589 / 2 + after.y - (509 * after.scale) / 2;
    expect(Math.abs(topAfter)).toBeLessThanOrEqual(1);
  });

  it('does not trigger double-tap zoom on pointercancel', () => {
    const view = render(
      <MobilePageReader
        pageImages={['blob:page-1']}
        numPages={3}
        currentPage={0}
        onFlipPrev={vi.fn()}
        onFlipNext={vi.fn()}
        onJumpToPage={vi.fn()}
      />,
    );
    const stage = view.container.querySelector<HTMLElement>('[style*="touch-action: none"]')!;
    const content = stage.firstElementChild as HTMLElement;
    const img = screen.getByAltText('Halaman 1') as HTMLImageElement;
    mockStageAndImgGeometry(stage, img, { left: 0, top: 44, width: 360, height: 659 }, { width: 360, height: 509 });
    fireEvent.load(img);

    fireEvent.pointerDown(stage, { pointerId: 1, clientX: 180, clientY: 300 });
    fireEvent.pointerUp(stage, { pointerId: 1, clientX: 180, clientY: 300 });
    fireEvent.pointerDown(stage, { pointerId: 1, clientX: 180, clientY: 300 });
    fireEvent.pointerCancel(stage, { pointerId: 1, clientX: 180, clientY: 300 });
    flushFrames();

    expect(parseTransform(content).scale).toBe(1);

    // Follow-up single tap must also not pair with the cancelled gesture.
    fireEvent.pointerDown(stage, { pointerId: 2, clientX: 180, clientY: 300 });
    fireEvent.pointerUp(stage, { pointerId: 2, clientX: 180, clientY: 300 });
    flushFrames();

    expect(parseTransform(content).scale).toBe(1);
  });

  it('does not trigger double-tap zoom reset after a 2-to-1 finger lift', () => {
    const view = render(
      <MobilePageReader
        pageImages={['blob:page-1']}
        numPages={3}
        currentPage={0}
        onFlipPrev={vi.fn()}
        onFlipNext={vi.fn()}
        onJumpToPage={vi.fn()}
      />,
    );
    const stage = view.container.querySelector<HTMLElement>('[style*="touch-action: none"]')!;
    const content = stage.firstElementChild as HTMLElement;
    const img = screen.getByAltText('Halaman 1') as HTMLImageElement;
    mockStageAndImgGeometry(stage, img, { left: 0, top: 44, width: 360, height: 659 }, { width: 360, height: 509 });
    fireEvent.load(img);

    // Start zoomed at 1.5x.
    fireEvent.click(screen.getByRole('button', { name: 'Perbesar' }));
    flushFrames();
    expect(parseTransform(content).scale).toBe(1.5);

    // First single tap records lastTapRef.
    fireEvent.pointerDown(stage, { pointerId: 1, clientX: 180, clientY: 300 });
    fireEvent.pointerUp(stage, { pointerId: 1, clientX: 180, clientY: 300 });

    // Multi-touch gesture where finger 1 stays near touchdown and lifts last.
    fireEvent.pointerDown(stage, { pointerId: 2, clientX: 180, clientY: 300 });
    fireEvent.pointerDown(stage, { pointerId: 3, clientX: 260, clientY: 300 });
    fireEvent.pointerUp(stage, { pointerId: 3, clientX: 260, clientY: 300 });
    fireEvent.pointerUp(stage, { pointerId: 2, clientX: 180, clientY: 300 });
    flushFrames();

    expect(parseTransform(content).scale).toBe(1.5);
  });
});
