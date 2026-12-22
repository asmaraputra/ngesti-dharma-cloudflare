import { act, fireEvent, render, screen } from "@testing-library/react";
import { useEffect, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FlipbookNormalView } from "../FlipbookNormalView";
import { FlipPage } from "../FlipPage";
import type { PageImageRegistry, PageSrcSubscriber } from "../FlipPage";

let flipBookMounts = 0;
let lastFlipBookProps: Record<string, unknown> | null = null;

vi.mock("react-pageflip", () => {
	function MockFlipBook(props: { children?: ReactNode } & Record<string, unknown>) {
		lastFlipBookProps = props;
		useEffect(() => {
			flipBookMounts += 1;
		}, []);
		return <div data-testid="mock-flipbook">{props.children}</div>;
	}
	return { default: MockFlipBook };
});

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

function makeRegistry() {
	const subscribers = new Map<number, PageSrcSubscriber>();
	const sources = new Map<number, string | null>([[1, "blob:standard-1"], [2, "blob:standard-2"]]);
	const registry: PageImageRegistry = {
		getInitialSrc: (page) => sources.get(page) ?? null,
		subscribe: (page, callback) => {
			subscribers.set(page, callback);
			return () => { subscribers.delete(page); };
		},
	};
	return {
		registry,
		publish: (page: number, source: string | null) => {
			sources.set(page, source);
			subscribers.get(page)?.(source);
		},
	};
}

function normalProps(registry: PageImageRegistry) {
	return {
		numPages: 2,
		currentPage: 0,
		pageWidth: 800,
		pageHeight: 1067,
		isTwoPage: false,
		registry,
		onFlip: vi.fn(),
		onEnterZoom: vi.fn(),
		onFlipNext: vi.fn(),
		onFlipPrev: vi.fn(),
		onJumpToPage: vi.fn(),
		inlineScale: 2,
		canInlineZoomIn: false,
		canInlineZoomOut: true,
		onInlineZoomIn: vi.fn(),
		onInlineZoomOut: vi.fn(),
		hiResImages: new Map<number, string>([[1, "blob:sharp-1"]]),
		onRequestHiRes: vi.fn(),
	};
}

describe("FlipbookNormalView image channels", () => {
	beforeEach(() => {
		flipBookMounts = 0;
		lastFlipBookProps = null;
	});

	it("restores the latest standard URL when a hi-res override disappears", () => {
		const { registry, publish } = makeRegistry();
		const props = normalProps(registry);
		const view = render(<FlipbookNormalView {...props} />);
		expect(screen.getByAltText("Halaman 1")).toHaveAttribute("src", "blob:sharp-1");
		act(() => publish(1, "blob:standard-upgraded"));
		expect(screen.getByAltText("Halaman 1")).toHaveAttribute("src", "blob:sharp-1");
		view.rerender(<FlipbookNormalView {...props} hiResImages={new Map()} />);
		expect(screen.getByAltText("Halaman 1")).toHaveAttribute("src", "blob:standard-upgraded");
	});

	it("restores the placeholder when neither channel retains an image", () => {
		const { registry, publish } = makeRegistry();
		const props = normalProps(registry);
		const view = render(<FlipbookNormalView {...props} />);
		act(() => publish(1, null));
		expect(screen.getByAltText("Halaman 1")).toHaveAttribute("src", "blob:sharp-1");
		view.rerender(<FlipbookNormalView {...props} hiResImages={new Map()} />);
		expect(screen.queryByAltText("Halaman 1")).toBeNull();
	});

	it("refreshes a null standard snapshot when the registry changes", () => {
		const { registry } = makeRegistry();
		const view = render(<FlipPage pageNumber={1} registry={registry} />);
		expect(screen.getByAltText("Halaman 1")).toHaveAttribute("src", "blob:standard-1");
		view.rerender(<FlipPage pageNumber={1} registry={{ ...registry, getInitialSrc: () => null }} />);
		expect(screen.queryByAltText("Halaman 1")).toBeNull();
	});
});

describe("FlipbookNormalView spread, reduced motion, and resize pan", () => {
	beforeEach(() => {
		flipBookMounts = 0;
		lastFlipBookProps = null;
		observers = [];
		frames = [];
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

	it("remounts HTMLFlipBook and flips usePortrait when isTwoPage changes with identical WxH", () => {
		const { registry } = makeRegistry();
		const props = normalProps(registry);
		const view = render(<FlipbookNormalView {...props} isTwoPage={false} />);
		expect(flipBookMounts).toBe(1);
		expect(lastFlipBookProps?.usePortrait).toBe(true);

		view.rerender(<FlipbookNormalView {...props} isTwoPage={true} />);
		expect(flipBookMounts).toBe(2);
		expect(lastFlipBookProps?.usePortrait).toBe(false);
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
		const { registry } = makeRegistry();
		render(<FlipbookNormalView {...normalProps(registry)} />);
		expect(lastFlipBookProps?.flippingTime).toBe(1);
		expect(lastFlipBookProps?.showPageCorners).toBe(false);
	});

	it("steps by spread on scrubber Arrow keys including odd-page books", () => {
		const { registry } = makeRegistry();
		const onJumpToPage = vi.fn();
		const props = {
			...normalProps(registry),
			numPages: 9,
			isTwoPage: true,
			currentPage: 7,
			onJumpToPage,
		};
		const view = render(<FlipbookNormalView {...props} />);
		const slider = screen.getByRole("slider", { name: "Progres halaman" });

		fireEvent.keyDown(slider, { key: "ArrowRight" });
		expect(onJumpToPage).toHaveBeenLastCalledWith(8);

		view.rerender(<FlipbookNormalView {...props} currentPage={8} />);
		fireEvent.keyDown(slider, { key: "ArrowLeft" });
		expect(onJumpToPage).toHaveBeenLastCalledWith(6);

		view.rerender(<FlipbookNormalView {...props} currentPage={1} />);
		expect(screen.getByRole("button", { name: "Halaman sebelumnya" })).toBeDisabled();
	});

	it("adjusts pan on stage height shrink while inline zoomed even when book dimensions stay unchanged", () => {
		const { registry } = makeRegistry();
		const view = render(
			<FlipbookNormalView
				{...normalProps(registry)}
				pageWidth={400}
				pageHeight={600}
				inlineScale={1.5}
			/>,
		);
		const stage = view.container.querySelector<HTMLElement>("[data-reader-stage]")!;
		const wrapper = stage.querySelector<HTMLElement>(".bg-white")!;

		Object.defineProperty(stage, "getBoundingClientRect", {
			configurable: true,
			value: () => ({
				left: 0,
				top: 0,
				width: 600,
				height: 700,
				right: 600,
				bottom: 700,
				x: 0,
				y: 0,
				toJSON: () => ({}),
			}),
		});

		// Prime stageSizeRef with initial stage height (700) via ResizeObserver.
		act(() => {
			for (const observer of observers) observer.callback([], {} as ResizeObserver);
		});
		flushFrames();

		// Drag book all the way to the top edge (maxY = (1.5*600 - 700)/2 = 100).
		fireEvent.pointerDown(wrapper, { pointerId: 1, button: 0, clientX: 200, clientY: 200 });
		fireEvent.pointerMove(wrapper, { pointerId: 1, button: 0, clientX: 200, clientY: 600 });
		fireEvent.pointerUp(wrapper, { pointerId: 1, button: 0, clientX: 200, clientY: 600 });
		expect(wrapper.style.transform).toContain("translate3d(0px, 100px, 0)");

		// Shrink stage height by 100px while pageWidth/pageHeight stay 400x600.
		Object.defineProperty(stage, "getBoundingClientRect", {
			configurable: true,
			value: () => ({
				left: 0,
				top: 0,
				width: 600,
				height: 600,
				right: 600,
				bottom: 600,
				x: 0,
				y: 0,
				toJSON: () => ({}),
			}),
		});
		act(() => {
			for (const observer of observers) observer.callback([], {} as ResizeObserver);
		});
		flushFrames();

		// New top-aligned maxY = (1.5*600 - 600)/2 = 150.
		expect(wrapper.style.transform).toBe("translate3d(0px, 150px, 0) scale(1.5)");
		expect(wrapper.style.transition).toBe("none");
	});

	it("uses a 45px bordered toolbar so 44px touch buttons do not shift layout", () => {
		const { registry } = makeRegistry();
		const view = render(<FlipbookNormalView {...normalProps(registry)} />);
		const toolbar = view.container.querySelector<HTMLElement>(".border-t");
		expect(toolbar).toHaveClass("h-[45px]");
	});

	it("switches to vertical-scroll single-page layout in fit-width mode", () => {
		const { registry } = makeRegistry();
		const onToggleFitMode = vi.fn();
		const props = {
			...normalProps(registry),
			inlineScale: 1,
			canInlineZoomIn: true,
			canInlineZoomOut: false,
			onToggleFitMode,
		};
		const view = render(<FlipbookNormalView {...props} fitMode="page" />);
		fireEvent.click(screen.getByRole("button", { name: "Pas lebar" }));
		expect(onToggleFitMode).toHaveBeenCalledOnce();

		view.rerender(<FlipbookNormalView {...props} fitMode="width" currentPage={0} />);
		const stage = view.container.querySelector<HTMLElement>("[data-reader-stage]")!;
		const wrapper = stage.querySelector<HTMLElement>(".bg-white")!;
		expect(stage).toHaveClass("overflow-y-auto", "overflow-x-hidden", "flex-col");
		expect(wrapper).toHaveClass("shrink-0");
		expect(lastFlipBookProps?.useMouseEvents).toBe(false);
		expect(lastFlipBookProps?.showPageCorners).toBe(false);
		expect(lastFlipBookProps?.mobileScrollSupport).toBe(true);
		expect(screen.getByRole("button", { name: "Pas layar" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Perbesar" })).toBeDisabled();
		expect(screen.getByRole("button", { name: "Perkecil" })).toBeDisabled();

		stage.scrollTop = 240;
		view.rerender(<FlipbookNormalView {...props} fitMode="width" currentPage={1} />);
		expect(stage.scrollTop).toBe(0);
	});
});
