import { act, render, waitFor } from "@testing-library/react";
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
	pageRequests: [] as number[],
	firstPageRender: null as { resolve: () => void } | null,
	getDocument: vi.fn(),
}));

vi.mock("pdfjs-dist", () => ({
	GlobalWorkerOptions: { workerSrc: "" },
	getDocument: mocks.getDocument,
}));
vi.mock("pdfjs-dist/build/pdf.worker.min.mjs?url", () => ({
	default: "/pdf.worker.mjs",
}));
vi.mock("../FlipbookNormalView", () => ({
	FlipbookNormalView: () => null,
}));
vi.mock("../FlipbookZoomView", () => ({ FlipbookZoomView: () => null }));
vi.mock("../MobilePageReader", () => ({ MobilePageReader: () => null }));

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
		mocks.pageRequests.length = 0;
		mocks.firstPageRender = { resolve: () => undefined };
		mocks.getDocument.mockReset().mockImplementation(() => {
			const task: LoadingTaskMock = {
				promise: Promise.resolve(makePdfDocument()),
				destroy: vi.fn().mockResolvedValue(undefined),
			};
			mocks.loadingTasks.push(task);
			return task;
		});
		globalThis.ResizeObserver = class ResizeObserver {
			observe() {}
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
});
