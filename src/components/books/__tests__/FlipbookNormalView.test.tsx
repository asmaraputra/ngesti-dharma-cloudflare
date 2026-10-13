import { act, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { FlipbookNormalView } from "../FlipbookNormalView";
import { FlipPage } from "../FlipPage";
import type { PageImageRegistry, PageSrcSubscriber } from "../FlipPage";

vi.mock("react-pageflip", () => ({
	default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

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
