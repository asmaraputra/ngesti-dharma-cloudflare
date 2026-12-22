import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useBookPageRendering } from "../useBookPageRendering";

interface Raster {
	book: string;
	page: number;
	width: number;
	resolve: () => void;
	cancelled: boolean;
}
interface PendingBlob {
	raster: Raster;
	type: string;
	release: () => void;
}
const mocks = vi.hoisted(() => ({ getDocument: vi.fn() }));
vi.mock("pdfjs-dist", () => ({
	GlobalWorkerOptions: { workerSrc: "" },
	getDocument: mocks.getDocument,
}));
vi.mock("pdfjs-dist/build/pdf.worker.min.mjs?url", () => ({ default: "/pdf.worker.mjs" }));

let frames: FrameRequestCallback[];
let idles: IdleRequestCallback[];
let rasters: Raster[];
let blobs: PendingBlob[];
let canvasRasters: WeakMap<HTMLCanvasElement, Raster>;
let encodedBlobs: WeakMap<Blob, Raster>;
let holdRender: (raster: Raster) => boolean;
let holdBlob: (raster: Raster, type: string) => boolean;
let urlId: number;

function makeDocument(book = "A", numPages = 4) {
	return {
		numPages,
		getPage: async (page: number) => ({
			getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 800 * scale }),
			render: ({ canvas }: { canvas: HTMLCanvasElement }) => {
				let rejectRender: (error: Error) => void = () => undefined;
				const raster: Raster = { book, page, width: canvas.width, resolve: () => undefined, cancelled: false };
				const promise = new Promise<void>((resolve, reject) => {
					raster.resolve = resolve;
					rejectRender = reject;
				});
				rasters.push(raster);
				canvasRasters.set(canvas, raster);
				if (!holdRender(raster)) raster.resolve();
				return {
					promise,
					cancel: () => {
						raster.cancelled = true;
						rejectRender(Object.assign(new Error("cancelled"), { name: "RenderingCancelledException" }));
					},
				};
			},
		}),
	};
}

async function advanceFrames(count = 1) {
	if (rasters.length === 0) await waitFor(() => expect(rasters.length).toBeGreaterThan(0));
	for (let frame = 0; frame < count; frame++) {
		await act(async () => {
			for (const callback of frames.splice(0)) callback(frame);
			for (let turn = 0; turn < 10; turn++) await Promise.resolve();
		});
	}
}

function mount(options: { currentPage?: number; mobile?: boolean } = {}) {
	const container = document.createElement("div");
	Object.defineProperty(container, "clientWidth", { value: options.mobile ? 390 : 1000, configurable: true });
	const props = {
		pdfUrl: "/book/read",
		pdfData: new Uint8Array([1]),
		containerRef: { current: container },
		currentPage: options.currentPage ?? 0,
		isMobileViewport: options.mobile ?? false,
		onBookLoadStart: vi.fn(),
	};
	const view = renderHook((next) => useBookPageRendering(next), { initialProps: props });
	return { ...view, props };
}

function expectPageSource(source: string | null | undefined, prefix: string) {
	expect(source).toMatch(new RegExp(`^blob:${prefix}-`));
}

describe("useBookPageRendering", () => {
	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});
	beforeEach(() => {
		frames = [];
		idles = [];
		rasters = [];
		blobs = [];
		canvasRasters = new WeakMap();
		encodedBlobs = new WeakMap();
		vi.stubGlobal("devicePixelRatio", 1);
		holdRender = () => false;
		holdBlob = () => false;
		urlId = 0;
		mocks.getDocument.mockReset().mockImplementation(() => ({ promise: Promise.resolve(makeDocument()), destroy: vi.fn().mockResolvedValue(undefined) }));
		vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => { frames.push(callback); return frames.length; });
		vi.stubGlobal("requestIdleCallback", (callback: IdleRequestCallback) => { idles.push(callback); return idles.length; });
		vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as CanvasRenderingContext2D);
		vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (this: HTMLCanvasElement, callback, type = "image/webp") {
			const raster = canvasRasters.get(this)!;
			const release = () => {
				const blob = new Blob(["page"], { type });
				encodedBlobs.set(blob, raster);
				callback(blob);
			};
			if (holdBlob(raster, type)) blobs.push({ raster, type, release });
			else release();
		});
		vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
			const raster = encodedBlobs.get(blob as Blob);
			return `blob:${raster?.book}-${raster?.page}-${raster?.width}-${(blob as Blob).type.split("/")[1]}-${++urlId}`;
		});
		vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
	});

	it("renders the restored current and next pages before irrelevant eager pages", async () => {
		mocks.getDocument.mockReturnValue({ promise: Promise.resolve(makeDocument("A", 160)), destroy: vi.fn().mockResolvedValue(undefined) });
		const view = mount({ currentPage: 99 });
		await advanceFrames(5);
		expect(rasters.slice(0, 2).map(({ page }) => page)).toEqual([100, 101]);
		expectPageSource(view.result.current.pageImages[99], "A-100-1500-webp");
		expect(view.result.current.pageAspectRatio).toBeCloseTo(4 / 3);
	});

	it("prioritizes a cold jump over ascending background pages", async () => {
		mocks.getDocument.mockReturnValue({ promise: Promise.resolve(makeDocument("A", 160)), destroy: vi.fn().mockResolvedValue(undefined) });
		const view = mount();
		await advanceFrames(8);
		const start = rasters.length;
		view.rerender({ ...view.props, currentPage: 99 });
		await advanceFrames(3);
		expect(rasters.slice(start, start + 2).map(({ page }) => page)).toEqual([100, 101]);
		expectPageSource(view.result.current.pageImages[99], "A-100-1500-webp");
	});

	it("keeps the replacement hi-res owner when the cancelled render rejects", async () => {
		const view = mount();
		await advanceFrames(8);
		holdRender = ({ width }) => width > 1500;
		act(() => view.result.current.requestHiRes([1], 4, 600));
		await advanceFrames();
		act(() => view.result.current.requestHiRes([1], 5, 600));
		await advanceFrames();
		await act(async () => rasters.at(-1)!.resolve());
		await advanceFrames();
		expectPageSource(view.result.current.hiResImages.get(1), "A-1-3000-jpeg");
	});

	it("never publishes a prior document's delayed hi-res blob", async () => {
		const view = mount();
		await advanceFrames(8);
		holdBlob = (_raster, type) => type === "image/jpeg";
		act(() => view.result.current.requestHiRes([1], 4, 600));
		await advanceFrames();
		const oldBlob = blobs[0];
		mocks.getDocument.mockReturnValue({ promise: Promise.resolve(makeDocument("B")), destroy: vi.fn().mockResolvedValue(undefined) });
		view.rerender({ ...view.props, pdfData: new Uint8Array([2]) });
		await advanceFrames(8);
		act(() => view.result.current.requestHiRes([1], 4, 600));
		await advanceFrames();
		await act(async () => oldBlob.release());
		expect(view.result.current.hiResImages.has(1)).toBe(false);
		await act(async () => blobs.at(-1)!.release());
		expectPageSource(view.result.current.hiResImages.get(1), "B-1-2400-jpeg");
	});

	it("evicts both snapshot channels without resetting reader readiness", async () => {
		mocks.getDocument.mockReturnValue({ promise: Promise.resolve(makeDocument("A", 160)), destroy: vi.fn().mockResolvedValue(undefined) });
		const view = mount();
		await advanceFrames(8);
		expectPageSource(view.result.current.pageImages[0], "A-1-1500-webp");
		view.rerender({ ...view.props, currentPage: 99 });
		await advanceFrames(2);
		expect(view.result.current.pageImages[0]).toBeNull();
		expect(view.result.current.pageRegistry.getInitialSrc(1)).toBeNull();
		expect(view.result.current.isReady).toBe(true);
	});

	it("does not publish an obsolete standard window's delayed blob", async () => {
		mocks.getDocument.mockReturnValue({ promise: Promise.resolve(makeDocument("A", 160)), destroy: vi.fn().mockResolvedValue(undefined) });
		holdBlob = ({ page }, type) => page === 5 && type === "image/webp";
		const view = mount();
		await advanceFrames(8);
		const oldBlob = blobs[0];
		view.rerender({ ...view.props, currentPage: 99 });
		await advanceFrames(2);
		await act(async () => oldBlob.release());
		expect(view.result.current.pageImages[4]).toBeNull();
		expect(view.result.current.pageRegistry.getInitialSrc(5)).toBeNull();
	});

	it("does not resurrect evicted notifications when a flip ends", async () => {
		mocks.getDocument.mockReturnValue({ promise: Promise.resolve(makeDocument("A", 160)), destroy: vi.fn().mockResolvedValue(undefined) });
		holdBlob = ({ page }, type) => page === 5 && type === "image/webp";
		const view = mount();
		await advanceFrames(8);
		act(() => view.result.current.handleChangeState("flipping"));
		await act(async () => blobs[0].release());
		view.rerender({ ...view.props, currentPage: 99 });
		await advanceFrames();
		act(() => {
			view.result.current.handleChangeState("read");
			for (const callback of idles.splice(0)) callback({ didTimeout: false, timeRemaining: () => 10 });
		});
		await advanceFrames(2);
		expect(view.result.current.pageImages[4]).toBeNull();
		expect(view.result.current.pageRegistry.getInitialSrc(5)).toBeNull();
	});

	it("invalidates deferred flip notifications when the document changes", async () => {
		mocks.getDocument.mockReturnValue({ promise: Promise.resolve(makeDocument("A", 160)), destroy: vi.fn().mockResolvedValue(undefined) });
		holdBlob = ({ page }, type) => page === 5 && type === "image/webp";
		const view = mount();
		await advanceFrames(8);
		act(() => view.result.current.handleChangeState("flipping"));
		await act(async () => blobs[0].release());
		act(() => view.result.current.handleChangeState("read"));
		mocks.getDocument.mockReturnValue({ promise: Promise.resolve(makeDocument("B")), destroy: vi.fn().mockResolvedValue(undefined) });
		view.rerender({ ...view.props, pdfData: new Uint8Array([2]) });
		await advanceFrames(8);
		act(() => {
			for (const callback of idles.splice(0)) callback({ didTimeout: false, timeRemaining: () => 10 });
		});
		await advanceFrames();
		expect(view.result.current.pageImages).toHaveLength(4);
		expect(view.result.current.pageRegistry.getInitialSrc(5)).toBeNull();
		expectPageSource(view.result.current.pageImages[0], "B-1-1500-webp");
	});

	it("uses fitted CSS width, zoom and DPR for useful hi-res pixels", async () => {
		const view = mount();
		await advanceFrames(8);
		vi.stubGlobal("devicePixelRatio", 2);
		act(() => view.result.current.requestHiRes([1], 1.5, 800));
		await advanceFrames();
		expectPageSource(view.result.current.hiResImages.get(1), "A-1-2400-jpeg");
	});

	it("does not replace sharper standard or hi-res images with lower density", async () => {
		const view = mount();
		await advanceFrames(8);
		act(() => view.result.current.requestHiRes([1], 1, 768));
		await advanceFrames();
		expect(view.result.current.hiResImages.has(1)).toBe(false);
		act(() => view.result.current.requestHiRes([1], 4, 600));
		await advanceFrames();
		const sharp = view.result.current.hiResImages.get(1);
		expectPageSource(sharp, "A-1-2400-jpeg");
		act(() => view.result.current.requestHiRes([1], 3, 600));
		await advanceFrames();
		expect(view.result.current.hiResImages.get(1)).toBe(sharp);
	});

	it("upgrades cached mobile pages on desktop without downsampling on return", async () => {
		const view = mount({ mobile: true });
		await advanceFrames(8);
		const mobile = view.result.current.pageImages[0];
		expectPageSource(mobile, "A-1-800-webp");
		act(() => view.result.current.requestHiRes([1], 2, 600));
		await advanceFrames();
		const mobileSharp = view.result.current.hiResImages.get(1);
		expectPageSource(mobileSharp, "A-1-1200-jpeg");
		Object.defineProperty(view.props.containerRef.current, "clientWidth", { value: 1000, configurable: true });
		view.rerender({ ...view.props, isMobileViewport: false });
		await advanceFrames(8);
		const desktop = view.result.current.pageImages[0];
		expectPageSource(desktop, "A-1-1500-webp");
		expect(view.result.current.hiResImages.has(1)).toBe(false);
		expect(URL.revokeObjectURL).toHaveBeenCalledWith(mobileSharp);
		expect(URL.revokeObjectURL).toHaveBeenCalledWith(mobile);
		Object.defineProperty(view.props.containerRef.current, "clientWidth", { value: 390, configurable: true });
		view.rerender(view.props);
		await advanceFrames(8);
		expect(view.result.current.pageImages[0]).toBe(desktop);
	});

	it("retains hi-res blobs only for the currently requested pages", async () => {
		const view = mount();
		await advanceFrames(8);
		for (const page of [1, 2, 3]) {
			act(() => view.result.current.requestHiRes([page], 4, 600));
			await advanceFrames();
			expect([...view.result.current.hiResImages.keys()]).toEqual([page]);
		}
		const last = view.result.current.hiResImages.get(3);
		act(() => view.result.current.requestHiRes([], 1, 600));
		expect(view.result.current.hiResImages.size).toBe(0);
		expect(URL.revokeObjectURL).toHaveBeenCalledWith(last);
	});

	it("decodes replacement hi-res blobs before revoking and revokes stale cancelled replacements", async () => {
		const pendingDecodes: Array<{ src: string; resolve: () => void }> = [];
		class DeferredImage {
			src = "";
			decode() {
				return new Promise<void>((resolve) => {
					pendingDecodes.push({ src: this.src, resolve });
				});
			}
		}
		vi.stubGlobal("Image", DeferredImage);

		const view = mount();
		await advanceFrames(8);

		act(() => view.result.current.requestHiRes([1], 4, 600));
		await waitFor(() => expect(pendingDecodes).toHaveLength(1));
		expect(view.result.current.hiResImages.has(1)).toBe(false);
		await act(async () => pendingDecodes[0].resolve());
		await advanceFrames();
		const firstHiRes = view.result.current.hiResImages.get(1)!;
		expectPageSource(firstHiRes, "A-1-2400-jpeg");

		act(() => view.result.current.requestHiRes([1], 5, 600));
		await waitFor(() => expect(pendingDecodes).toHaveLength(2));
		const staleHiRes = pendingDecodes[1].src;
		expect(staleHiRes).toMatch(/^blob:A-1-3000-jpeg-/);
		expect(view.result.current.hiResImages.get(1)).toBe(firstHiRes);
		expect(URL.revokeObjectURL).not.toHaveBeenCalledWith(firstHiRes);

		// Supersede while the 3000px replacement is still decoding.
		act(() => view.result.current.requestHiRes([1], 6, 600));
		await waitFor(() => expect(pendingDecodes).toHaveLength(3));
		const latestHiRes = pendingDecodes[2].src;
		await act(async () => pendingDecodes[1].resolve());
		await advanceFrames();
		expect(URL.revokeObjectURL).toHaveBeenCalledWith(staleHiRes);
		expect(URL.revokeObjectURL).not.toHaveBeenCalledWith(firstHiRes);
		expect(view.result.current.hiResImages.get(1)).toBe(firstHiRes);

		await act(async () => pendingDecodes[2].resolve());
		await advanceFrames();
		expect(URL.revokeObjectURL).toHaveBeenCalledWith(firstHiRes);
		expect(view.result.current.hiResImages.get(1)).toBe(latestHiRes);
	});

	it("keeps the previous standard image until a replacement decodes and revokes stale upgrades", async () => {
		const pendingDecodes: Array<{ src: string; resolve: () => void }> = [];
		class DeferredImage {
			src = "";
			decode() {
				return new Promise<void>((resolve) => {
					pendingDecodes.push({ src: this.src, resolve });
				});
			}
		}
		vi.stubGlobal("Image", DeferredImage);

		const view = mount({ mobile: true });
		await advanceFrames(8);
		const mobileUrl = view.result.current.pageImages[0]!;
		expectPageSource(mobileUrl, "A-1-800-webp");

		Object.defineProperty(view.props.containerRef.current, "clientWidth", { value: 1000, configurable: true });
		view.rerender({ ...view.props, isMobileViewport: false });
		await waitFor(() => expect(pendingDecodes).toHaveLength(1));
		const staleDesktopUrl = pendingDecodes[0].src;
		expect(staleDesktopUrl).toMatch(/^blob:A-1-1500-webp-/);
		expect(view.result.current.pageImages[0]).toBe(mobileUrl);
		expect(URL.revokeObjectURL).not.toHaveBeenCalledWith(mobileUrl);

		// Cancel desktop upgrade before decode finishes.
		Object.defineProperty(view.props.containerRef.current, "clientWidth", { value: 390, configurable: true });
		view.rerender({ ...view.props, isMobileViewport: true });
		await act(async () => pendingDecodes[0].resolve());
		await advanceFrames();
		expect(URL.revokeObjectURL).toHaveBeenCalledWith(staleDesktopUrl);
		expect(URL.revokeObjectURL).not.toHaveBeenCalledWith(mobileUrl);
		expect(view.result.current.pageImages[0]).toBe(mobileUrl);
	});
});
