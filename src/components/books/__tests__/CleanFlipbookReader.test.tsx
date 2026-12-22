import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CleanFlipbookReader } from "../CleanFlipbookReader";

interface LoadingTaskMock {
	promise: Promise<PdfDocumentMock>;
	destroy: ReturnType<typeof vi.fn>;
}

interface PdfDocumentMock {
	numPages: number;
	getPage: ReturnType<typeof vi.fn>;
}

const mocks = vi.hoisted(() => ({
	loadingTasks: [] as LoadingTaskMock[],
	viewportWidth: 1000,
	pageRequests: [] as number[],
	firstPageRender: null as { resolve: () => void } | null,
	getDocument: vi.fn(),
	normalViewProps: null as {
		currentPage: number;
		pageWidth: number;
		pageHeight: number;
		isTwoPage: boolean;
		inlineScale: number;
		fitMode?: "page" | "width";
		onInlineZoomIn: () => void;
		onToggleFitMode?: () => void;
		hiResImages: Map<number, string>;
		onRequestHiRes: (pages: number[], zoomFactor: number, pageWidth: number) => void;
	} | null,
}));

vi.mock("pdfjs-dist", () => ({
	GlobalWorkerOptions: { workerSrc: "" },
	getDocument: mocks.getDocument,
}));
vi.mock("pdfjs-dist/build/pdf.worker.min.mjs?url", () => ({
	default: "/pdf.worker.mjs",
}));
vi.mock("../FlipbookNormalView", async () => {
	const { forwardRef } = await import("react");
	return {
		FlipbookNormalView: forwardRef(
			(props: NonNullable<typeof mocks.normalViewProps>, _ref) => {
				mocks.normalViewProps = props;
				return null;
			},
		),
	};
});
vi.mock("../FlipbookZoomView", () => ({ FlipbookZoomView: () => null }));

function makePdfDocument(): PdfDocumentMock {
	return {
		numPages: 4,
		getPage: vi.fn(async (pageNumber: number) => {
			mocks.pageRequests.push(pageNumber);
			return {
				getViewport: ({ scale }: { scale: number }) => ({
					width: 600 * scale,
					height: 800 * scale,
				}),
				render: () => {
					const isFirstPageRender =
						pageNumber === 1 &&
						mocks.pageRequests.filter((page) => page === 1).length === 1;
					return {
						cancel: vi.fn(),
						promise:
							isFirstPageRender && mocks.firstPageRender
								? new Promise<void>((resolve) => {
									mocks.firstPageRender = { resolve };
								})
								: Promise.resolve(),
					};
				},
			};
		}),
	};
}

function renderReader(pdfData = new Uint8Array([1])) {
	return render(
		<CleanFlipbookReader
			pdfUrl="/api/v1/books/book/read"
			pdfData={pdfData}
			title="Book"
		/>,
	);
}

describe("CleanFlipbookReader", () => {
	beforeEach(() => {
		mocks.loadingTasks.length = 0;
		mocks.viewportWidth = 1000;
		mocks.pageRequests.length = 0;
		mocks.firstPageRender = { resolve: () => undefined };
		mocks.normalViewProps = null;
		mocks.getDocument.mockReset().mockImplementation(() => {
			const task: LoadingTaskMock = {
				promise: Promise.resolve(makePdfDocument()),
				destroy: vi.fn().mockResolvedValue(undefined),
			};
			mocks.loadingTasks.push(task);
			return task;
		});
		globalThis.ResizeObserver = class ResizeObserver {
			constructor(
				private readonly callback: ResizeObserverCallback,
			) {}
			observe() {
				this.callback(
					[{ contentRect: { width: mocks.viewportWidth, height: 800 } } as ResizeObserverEntry],
					this,
				);
			}
			unobserve() {}
			disconnect() {}
		};
		vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
			{} as CanvasRenderingContext2D,
		);
		vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
			(callback) => callback(new Blob(["page"], { type: "image/webp" })),
		);
		vi.spyOn(URL, "createObjectURL").mockImplementation(
			() => `blob:page-${mocks.pageRequests.length}`,
		);
		vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
	});

	it("navigates mobile pages with the arrow keys", async () => {
		mocks.viewportWidth = 390;
		renderReader();
		await waitFor(() => expect(mocks.pageRequests).toContain(1));
		await act(async () => {
			mocks.firstPageRender?.resolve();
		});
		await screen.findByAltText("Halaman 1");

		fireEvent.keyDown(window, { key: "ArrowRight" });
		await screen.findByAltText("Halaman 2");
		fireEvent.keyDown(window, { key: "ArrowLeft" });
		await screen.findByAltText("Halaman 1");
	});

	it("retries a failed PDF load without reloading the route", async () => {
		mocks.viewportWidth = 390;
		mocks.getDocument.mockImplementationOnce(() => ({ promise: Promise.reject(new Error("Decoder failed")), destroy: vi.fn().mockResolvedValue(undefined) }));
		renderReader();
		fireEvent.click(await screen.findByRole("button", { name: "Coba Lagi" }));
		await waitFor(() => expect(mocks.getDocument).toHaveBeenCalledTimes(2));
		await act(async () => { mocks.firstPageRender?.resolve(); });
		expect(await screen.findByAltText("Halaman 1")).toBeInTheDocument();
	});

	it("does not render eager pages again in the window renderer", async () => {
		renderReader();

		await waitFor(() =>
			expect(mocks.pageRequests.filter((page) => page === 1)).toHaveLength(1),
		);
		await act(async () => {
			await Promise.resolve();
			mocks.firstPageRender?.resolve();
		});
		await waitFor(() => expect(mocks.pageRequests).toContain(3));

		expect(mocks.pageRequests.filter((page) => page === 1)).toHaveLength(1);
	});

	it("destroys the pdf.js loading task on unmount", async () => {
		const view = renderReader();
		await waitFor(() => expect(mocks.loadingTasks).toHaveLength(1));

		view.unmount();

		expect(mocks.loadingTasks[0].destroy).toHaveBeenCalledOnce();
	});

	it("destroys the previous loading task when pdfData changes", async () => {
		const view = renderReader();
		await waitFor(() => expect(mocks.loadingTasks).toHaveLength(1));

		view.rerender(
			<CleanFlipbookReader
				pdfUrl="/api/v1/books/book/read"
				pdfData={new Uint8Array([2])}
				title="Book"
			/>,
		);

		await waitFor(() => expect(mocks.loadingTasks).toHaveLength(2));
		expect(mocks.loadingTasks[0].destroy).toHaveBeenCalledOnce();
	});

	it("publishes a hi-res page requested by the desktop view", async () => {
		renderReader();
		await waitFor(() => expect(mocks.pageRequests).toContain(1));
		await act(async () => {
			mocks.firstPageRender?.resolve();
		});
		await waitFor(() => expect(mocks.normalViewProps).not.toBeNull());

		act(() => mocks.normalViewProps?.onRequestHiRes([1], 2, 800));

		await waitFor(() => expect(mocks.normalViewProps?.hiResImages.has(1)).toBe(true));
	});

	it("clamps an out-of-range initialPage once the PDF numPages is known", async () => {
		const view = render(
			<CleanFlipbookReader
				pdfUrl="/api/v1/books/book/read"
				pdfData={new Uint8Array([1])}
				title="Book"
				initialPage={99}
			/>,
		);
		await waitFor(() => expect(mocks.pageRequests).toContain(1));
		await act(async () => {
			mocks.firstPageRender?.resolve();
		});
		await waitFor(() => expect(mocks.normalViewProps?.currentPage).toBe(3));

		view.rerender(
			<CleanFlipbookReader
				pdfUrl="/api/v1/books/book/read"
				pdfData={new Uint8Array([1])}
				title="Book"
				initialPage={-2}
			/>,
		);
		await waitFor(() => expect(mocks.normalViewProps?.currentPage).toBe(0));
	});

	it("toggles fit-width mode and resets inline zoom to 1x", async () => {
		renderReader();
		await waitFor(() => expect(mocks.pageRequests).toContain(1));
		await act(async () => {
			mocks.firstPageRender?.resolve();
		});
		await waitFor(() => expect(mocks.normalViewProps).not.toBeNull());

		act(() => mocks.normalViewProps?.onInlineZoomIn());
		expect(mocks.normalViewProps?.inlineScale).toBe(1.25);

		act(() => mocks.normalViewProps?.onToggleFitMode?.());
		expect(mocks.normalViewProps?.fitMode).toBe("width");
		expect(mocks.normalViewProps?.inlineScale).toBe(1);
		expect(mocks.normalViewProps?.isTwoPage).toBe(false);
		// 1000 - 2*56 padX = 888 px wide.
		expect(mocks.normalViewProps?.pageWidth).toBe(888);

		act(() => mocks.normalViewProps?.onToggleFitMode?.());
		expect(mocks.normalViewProps?.fitMode).toBe("page");
	});
});
