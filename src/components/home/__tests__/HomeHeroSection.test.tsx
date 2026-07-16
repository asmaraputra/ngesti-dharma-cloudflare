import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api-client";
import { HomeHeroSection } from "../HomeHeroSection";

vi.mock("@/lib/api-client", () => ({
	api: vi.fn().mockResolvedValue([]),
}));

function renderHero() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});

	return render(
		<QueryClientProvider client={queryClient}>
			<HomeHeroSection />
		</QueryClientProvider>,
	);
}

describe("HomeHeroSection", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("keeps its mobile viewport height stable while browser chrome changes", () => {
		renderHero();
		const hero = screen.getByRole("region", { name: "Bagian utama" });
		expect(hero).toHaveClass("min-h-svh");
		expect(hero).not.toHaveClass("min-h-[100dvh]");
	});

	it("keeps rotating slides when the OS reduces motion", async () => {
		vi.mocked(api).mockResolvedValueOnce([
			{ src: "/slide-one.jpg", alt: "Slide satu" },
			{ src: "/slide-two.jpg", alt: "Slide dua" },
		]);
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
		const intervalSpy = vi.spyOn(window, "setInterval");

		renderHero();
		await screen.findByAltText("Slide dua");

		await waitFor(() =>
			expect(intervalSpy).toHaveBeenCalledWith(expect.any(Function), 5000),
		);
	});
});
