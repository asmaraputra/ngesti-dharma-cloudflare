import { forwardRef, useImperativeHandle } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computeZoomLayout } from "../book-reader-layout";
import { FlipbookZoomView } from "../FlipbookZoomView";

const turnToPageSpy = vi.fn();
let lastFlipBookProps: Record<string, unknown> | null = null;

vi.mock("react-pageflip", () => {
	return {
		default: forwardRef((props: Record<string, unknown>, ref) => {
			lastFlipBookProps = props;
			useImperativeHandle(ref, () => ({
				pageFlip: () => ({
					flipNext: vi.fn(),
					flipPrev: vi.fn(),
					turnToPage: turnToPageSpy,
					getCurrentPageIndex: () => 0,
					getPageCount: () => 2,
				}),
			}));
			return null;
		}),
	};
});

const props = {
	pageImages: ["blob:page-1", "blob:page-2"],
	currentPage: 0,
	numPages: 2,
	containerSize: { width: 1280, height: 900 },
	pageAspectRatio: 1.4,
	hiResImages: new Map<number, string>(),
	onRequestHiRes: vi.fn(),
	onFlip: vi.fn(),
	onExitZoom: vi.fn(),
};

interface MockObserver {
	callback: ResizeObserverCallback;
	target: Element | null;
}

let frames: FrameRequestCallback[];
let observers: MockObserver[];
let originalResizeObserver: typeof ResizeObserver;

function flushFrame() {
	act(() => {
		const pending = frames.splice(0);
		for (const callback of pending) callback(0);
	});
}

function mockStageRect(
	stage: HTMLElement,
	rect: { left: number; top: number; width: number; height: number },
) {
	Object.defineProperty(stage, "getBoundingClientRect", {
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
}

function parseTransform(el: HTMLElement): { x: number; y: number; scale: number } {
	const match = el.style.transform.match(/translate3d\(([^,]+)px,\s*([^,]+)px,\s*0\)\s*scale\(([^)]+)\)/);
	if (!match) return { x: 0, y: 0, scale: 1 };
	return { x: Number(match[1]), y: Number(match[2]), scale: Number(match[3]) };
}

describe("FlipbookZoomView", () => {
	beforeEach(() => {
		frames = [];
		observers = [];
		originalResizeObserver = globalThis.ResizeObserver;
		vi.stubGlobal(
			"ResizeObserver",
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
		turnToPageSpy.mockClear();
		lastFlipBookProps = null;
		vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
			frames.push(callback);
			return frames.length;
		});
		vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
	});

	afterEach(() => {
		vi.stubGlobal("ResizeObserver", originalResizeObserver);
		vi.restoreAllMocks();
	});

	it("applies every wheel zoom in a frame to the image and percentage", () => {
		const view = render(<FlipbookZoomView {...props} />);
		flushFrame();
		const stage = view.container.querySelector<HTMLElement>('[style*="touch-action: none"]')!;
		const wrapper = stage.querySelector<HTMLElement>('[style*="will-change: transform"]')!;

		act(() => {
			for (let index = 0; index < 3; index++) {
				const event = new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: -100 });
				// happy-dom omits the MouseEvent modifiers and coordinates on WheelEvent.
				Object.defineProperties(event, {
					ctrlKey: { value: true },
					clientX: { value: 640 },
					clientY: { value: 450 },
				});
				fireEvent(stage, event);
			}
		});
		flushFrame();

		const scale = Number(wrapper.style.transform.match(/scale\(([^)]+)\)/)?.[1]);
		expect(scale).toBeCloseTo(1.568312, 6);
		expect(screen.getByText("157%")).toBeInTheDocument();
	});

	it("preserves zoom scale and top-aligned reading point on resize", () => {
		const view = render(<FlipbookZoomView {...props} />);
		flushFrame();
		const stage = view.container.querySelector<HTMLElement>('[style*="touch-action: none"]')!;
		const wrapper = stage.querySelector<HTMLElement>('[style*="will-change: transform"]')!;

		fireEvent.keyDown(window, { key: "+" });
		flushFrame();
		expect(screen.getByText("150%")).toBeInTheDocument();

		// Pan to top-left edge before resize.
		fireEvent.pointerDown(stage, { pointerId: 1, clientX: 600, clientY: 200 });
		fireEvent.pointerMove(stage, { pointerId: 1, clientX: 600, clientY: 800 });
		fireEvent.pointerUp(stage, { pointerId: 1, clientX: 600, clientY: 800 });
		flushFrame();

		const beforeLayout = computeZoomLayout(1280, 900, 1.4);
		const before = parseTransform(wrapper);
		const topBefore = 900 / 2 + before.y - (beforeLayout.pageHeight * before.scale) / 2;
		expect(Math.abs(topBefore)).toBeLessThanOrEqual(1);

		view.rerender(<FlipbookZoomView {...props} containerSize={{ width: 1100, height: 820 }} />);
		flushFrame();

		const afterLayout = computeZoomLayout(1100, 820, 1.4);
		const after = parseTransform(wrapper);
		const topAfter = 820 / 2 + after.y - (afterLayout.pageHeight * after.scale) / 2;
		expect(after.scale).toBe(1.5);
		expect(Math.abs(topAfter)).toBeLessThanOrEqual(1);
		expect(screen.getByText("150%")).toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Tampilkan toolbar" }));
		expect(screen.getByRole("button", { name: "Reset zoom" })).toBeEnabled();
	});

	it("does not swipe-flip on pointercancel", () => {
		const view = render(<FlipbookZoomView {...props} />);
		flushFrame();
		const stage = view.container.querySelector<HTMLElement>('[style*="touch-action: none"]')!;

		fireEvent.pointerDown(stage, { pointerId: 1, clientX: 400, clientY: 300 });
		fireEvent.pointerMove(stage, { pointerId: 1, clientX: 200, clientY: 300 });
		fireEvent.pointerCancel(stage, { pointerId: 1, clientX: 200, clientY: 300 });
		flushFrame();

		expect(turnToPageSpy).not.toHaveBeenCalled();
	});

	it("ignores endPointer for an untracked pointer without throwing", () => {
		const view = render(<FlipbookZoomView {...props} />);
		flushFrame();
		const stage = view.container.querySelector<HTMLElement>('[style*="touch-action: none"]')!;

		fireEvent.pointerDown(stage, { pointerId: 1, clientX: 400, clientY: 300 });
		expect(() => {
			fireEvent.pointerUp(stage, { pointerId: 99, clientX: 200, clientY: 300 });
		}).not.toThrow();
		expect(turnToPageSpy).not.toHaveBeenCalled();
	});

	it("passes reducedMotion settings to flipbookConfig when prefers-reduced-motion matches", () => {
		vi.spyOn(window, "matchMedia").mockReturnValue({
			matches: true,
			media: "(prefers-reduced-motion: reduce)",
			onchange: null,
			addListener: vi.fn(),
			removeListener: vi.fn(),
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
			dispatchEvent: vi.fn(),
		});
		render(<FlipbookZoomView {...props} />);
		flushFrame();
		expect(lastFlipBookProps?.flippingTime).toBe(1);
		expect(lastFlipBookProps?.showPageCorners).toBe(false);
	});

	it("keeps measured full-viewport stage height authoritative when containerSize shrinks", () => {
		const view = render(
			<FlipbookZoomView
				{...props}
				containerSize={{ width: 360, height: 800 }}
				pageAspectRatio={1.4}
			/>,
		);
		const stage = view.container.querySelector<HTMLElement>('[style*="touch-action: none"]')!;
		const wrapper = stage.querySelector<HTMLElement>('[style*="will-change: transform"]')!;

		mockStageRect(stage, { left: 0, top: 0, width: 360, height: 800 });
		act(() => {
			for (const observer of observers) observer.callback([], {} as ResizeObserver);
		});
		flushFrame();

		// Zoom to 2x and pan to top edge against the full 360x800 stage.
		fireEvent.keyDown(window, { key: "+" });
		flushFrame();
		fireEvent.keyDown(window, { key: "+" });
		flushFrame();
		fireEvent.pointerDown(stage, { pointerId: 1, clientX: 180, clientY: 200 });
		fireEvent.pointerMove(stage, { pointerId: 1, clientX: 180, clientY: 800 });
		fireEvent.pointerUp(stage, { pointerId: 1, clientX: 180, clientY: 800 });
		flushFrame();

		const layout = computeZoomLayout(360, 800, 1.4);
		const before = parseTransform(wrapper);
		const expectedMaxY = (layout.pageHeight * 2 - 800) / 2;
		expect(before.scale).toBe(2);
		expect(before.y).toBeCloseTo(expectedMaxY, 4);

		// Shrink containerSize by 44px (header/banner toggle) while stage stays 360x800.
		view.rerender(
			<FlipbookZoomView
				{...props}
				containerSize={{ width: 360, height: 756 }}
				pageAspectRatio={1.4}
			/>,
		);
		flushFrame();

		const after = parseTransform(wrapper);
		expect(after.scale).toBe(2);
		expect(after.x).toBe(before.x);
		expect(after.y).toBeCloseTo(before.y, 4);
	});

	it("re-anchors pinch on 3-to-2 finger lift without jumping scale", () => {
		const view = render(<FlipbookZoomView {...props} />);
		const stage = view.container.querySelector<HTMLElement>('[style*="touch-action: none"]')!;
		const wrapper = stage.querySelector<HTMLElement>('[style*="will-change: transform"]')!;
		mockStageRect(stage, { left: 0, top: 0, width: 1280, height: 900 });
		act(() => {
			for (const observer of observers) observer.callback([], {} as ResizeObserver);
		});
		flushFrame();

		fireEvent.pointerDown(stage, { pointerId: 1, clientX: 540, clientY: 450 });
		fireEvent.pointerDown(stage, { pointerId: 2, clientX: 740, clientY: 450 });
		fireEvent.pointerMove(stage, { pointerId: 2, clientX: 940, clientY: 450 });
		expect(parseTransform(wrapper).scale).toBeCloseTo(2, 4);

		// Add a third finger, lift the first, then nudge the third by 1px.
		fireEvent.pointerDown(stage, { pointerId: 3, clientX: 1040, clientY: 450 });
		fireEvent.pointerUp(stage, { pointerId: 1, clientX: 540, clientY: 450 });
		fireEvent.pointerMove(stage, { pointerId: 3, clientX: 1041, clientY: 450 });

		expect(parseTransform(wrapper).scale).toBeCloseTo(2.02, 2);
	});
});
