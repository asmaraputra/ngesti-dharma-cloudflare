import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UnheadProvider, createHead } from "@unhead/react/client";
import { ArticlePage } from "../ArticlePage";

const toastMocks = vi.hoisted(() => ({
	success: vi.fn(),
	error: vi.fn(),
}));

vi.mock("@/components/ui/goey-toaster", () => ({
	toast: toastMocks,
}));

vi.mock("@/components/blog/CommentSection", () => ({
	CommentSection: () => null,
}));

function renderArticlePage(slug = "renungan-pagi") {
	const queryClient = new QueryClient({
		defaultOptions: {
			queries: { retry: false },
		},
	});
	const head = createHead();

	return render(
		<UnheadProvider head={head}>
			<QueryClientProvider client={queryClient}>
				<MemoryRouter initialEntries={[`/blog/${slug}`]}>
					<Routes>
						<Route path="/blog/:slug" element={<ArticlePage />} />
					</Routes>
				</MemoryRouter>
			</QueryClientProvider>
		</UnheadProvider>,
	);
}

describe("ArticlePage", () => {
	beforeEach(() => {
		window.scrollTo = vi.fn();
		toastMocks.success.mockReset();
		toastMocks.error.mockReset();
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("renders category link, reading time, share actions, and mobile-visible related section", async () => {
		const bodyWords = Array.from({ length: 420 }, (_, i) => `dharma${i}`).join(" ");
		vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
			const url = String(input);
			if (url.includes("/related")) {
				return new Response(
					JSON.stringify({
						success: true,
						data: {
							items: [
								{
									slug: "artikel-lain-1",
									title: "Artikel Terkait Satu",
									date: "2026-10-01",
									author: "Sari",
									excerpt: "Ringkasan",
									imageUrl: "/img1.webp",
									category: "Renungan",
								},
								{
									slug: "artikel-lain-2",
									title: "Artikel Terkait Dua",
									date: "2026-10-02",
									author: "Sari",
									excerpt: "Ringkasan",
									imageUrl: "/img2.webp",
									category: "Renungan",
								},
								{
									slug: "artikel-lain-3",
									title: "Artikel Terkait Tiga",
									date: "2026-10-03",
									author: "Sari",
									excerpt: "Ringkasan",
									imageUrl: "/img3.webp",
									category: "Renungan",
								},
							],
						},
					}),
					{ status: 200, headers: { "Content-Type": "application/json" } },
				);
			}
			if (url.includes("/adjacent")) {
				return new Response(
					JSON.stringify({ success: true, data: { previous: null, next: null, latest: [] } }),
					{ status: 200, headers: { "Content-Type": "application/json" } },
				);
			}
			return new Response(
				JSON.stringify({
					success: true,
					data: {
						slug: "renungan-pagi",
						title: "Renungan Pagi di Pura",
						author: "Dharmo",
						date: "2026-10-10",
						category: "Renungan",
						excerpt: "Ringkasan renungan.",
						imageUrl: "/cover.webp",
						content: `<p>${bodyWords}</p>`,
					},
				}),
				{ status: 200, headers: { "Content-Type": "application/json" } },
			);
		});

		const writeText = vi.fn().mockResolvedValue(undefined);
		Object.defineProperty(navigator, "clipboard", {
			value: { writeText },
			configurable: true,
		});

		renderArticlePage();

		expect(await screen.findByRole("heading", { name: "Renungan Pagi di Pura" })).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Lihat kategori Renungan" })).toHaveAttribute(
			"href",
			"/blog?category=Renungan",
		);
		expect(screen.getByText("3 menit baca")).toBeInTheDocument();

		const waLink = screen.getByRole("link", { name: "Bagikan artikel ke WhatsApp" });
		expect(waLink.getAttribute("href")).toContain("https://wa.me/?text=");
		expect(waLink.getAttribute("href")).toContain(encodeURIComponent("Renungan Pagi di Pura"));

		fireEvent.click(screen.getByRole("button", { name: "Salin tautan artikel" }));
		await waitFor(() => {
			expect(writeText).toHaveBeenCalledWith(window.location.href);
			expect(toastMocks.success).toHaveBeenCalledWith("Tautan artikel disalin.");
		});

		const relatedSection = await screen.findByRole("region", { name: "Artikel Terkait" });
		expect(relatedSection).not.toHaveClass("hidden");
	});
});
