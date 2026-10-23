import { createRef } from "react";
import { act, render, screen } from "@testing-library/react";
import HTMLFlipBook from "react-pageflip";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flipbookConfig } from "../flipbook-spread";
import { FlipbookNormalView } from "../FlipbookNormalView";
import type { FlipBookHandle } from "../FlipbookNormalView";
import type { PageImageRegistry } from "../FlipPage";

let frames: Map<number, FrameRequestCallback>;
let nextFrameId: number;
function flushFrame() {
	act(() => {
		const pending = [...frames.values()];
		frames.clear();
		for (const callback of pending) callback(0);
	});
}

describe("real page-flip lifecycle", () => {
	beforeEach(() => {
		frames = new Map();
		nextFrameId = 0;
		vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
			const id = ++nextFrameId;
			frames.set(id, callback);
			return id;
		});
		vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
			frames.delete(id);
		});
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("stops the animation loop after the real wrapper unmounts", () => {
		const view = render(
			<HTMLFlipBook
				{...flipbookConfig({
					pageWidth: 400,
					pageHeight: 600,
					useMouseEvents: false,
					showPageCorners: false,
					mobileScrollSupport: false,
					maxWidth: 3200,
					maxHeight: 4000,
				})}
				startPage={0}
				showCover={false}
			>
				<div>First page</div>
				<div>Second page</div>
			</HTMLFlipBook>,
		);
		flushFrame();
		expect(frames.size).toBe(1);

		view.unmount();
		flushFrame();

		expect(frames.size).toBe(0);
	});

	it("releases the reader gate when an active flip is disposed without advancing it", () => {
		// Happy DOM has no layout; a real flip needs measured book geometry.
		vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(800);
		vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(600);
		const ref = createRef<FlipBookHandle>();
		const states: string[] = [];
		const pages: number[] = [];
		const view = render(
			<HTMLFlipBook
				ref={ref}
				{...flipbookConfig({
					pageWidth: 400, pageHeight: 600, useMouseEvents: false,
					showPageCorners: false, mobileScrollSupport: false,
					maxWidth: 3200, maxHeight: 4000,
				})}
				startPage={0}
				showCover={false}
				onChangeState={(event: { data: string }) => states.push(event.data)}
				onFlip={(event: { data: number }) => pages.push(event.data)}
			>
				<div>First page</div><div>Second page</div>
				<div>Third page</div><div>Fourth page</div>
			</HTMLFlipBook>,
		);
		flushFrame();
		act(() => ref.current?.pageFlip().flipNext());
		expect(states.at(-1)).toBe("flipping");
		const pageBeforeDisposal = [...pages];

		view.unmount();
		flushFrame();

		expect(states.at(-1)).toBe("read");
		expect(pages).toEqual(pageBeforeDisposal);
		expect(frames.size).toBe(0);
	});

	it("replays retained sharp images through the real wrapper's deferred remount", async () => {
		const subscribers = new Map<number, (src: string | null) => void>();
		const registry: PageImageRegistry = {
			getInitialSrc: () => "blob:standard",
			subscribe: (page, subscriber) => {
				subscribers.set(page, subscriber);
				return () => { subscribers.delete(page); };
			},
		};
		const props = {
			numPages: 4, currentPage: 0, pageWidth: 400, pageHeight: 600,
			isTwoPage: false, registry, inlineScale: 2,
			canInlineZoomIn: false, canInlineZoomOut: true,
			onFlip: vi.fn(), onEnterZoom: vi.fn(), onFlipNext: vi.fn(),
			onFlipPrev: vi.fn(), onJumpToPage: vi.fn(),
			onInlineZoomIn: vi.fn(), onInlineZoomOut: vi.fn(), onRequestHiRes: vi.fn(),
		};
		const view = render(<FlipbookNormalView {...props} hiResImages={new Map()} />);
		await screen.findByAltText("Halaman 1");
		const sharp = new Map([[1, "blob:sharp"]]);
		view.rerender(<FlipbookNormalView {...props} hiResImages={sharp} />);
		expect(screen.getByAltText("Halaman 1")).toHaveAttribute("src", "blob:sharp");

		view.rerender(<FlipbookNormalView {...props} pageWidth={360} hiResImages={sharp} />);

		expect(await screen.findByAltText("Halaman 1")).toHaveAttribute("src", "blob:sharp");
	});
});
