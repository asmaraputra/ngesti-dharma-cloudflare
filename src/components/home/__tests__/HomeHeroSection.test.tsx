import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	it("keeps three original photos when the local listing is empty", async () => {
		renderHero();
		await waitFor(() => expect(screen.getByText("01 / 03")).toBeInTheDocument());
		const photos = screen.getAllByRole("img", { hidden: true });
		expect(photos).toHaveLength(3);
		expect(photos[0]?.getAttribute("src")).toContain("hero-pura-ngestidharma.avif");
		expect(photos[1]?.getAttribute("src")).toContain("Sunrise-NgestiDharma.webp");
		expect(photos[2]?.getAttribute("src")).toContain("sunrise2-ngestidharma.avif");
	});

	it("fills a partial listing without duplicating its existing photo", async () => {
		vi.mocked(api).mockResolvedValueOnce([
			{
				src: "https://ngestidharma.web.id/body/hero-bgn/hero-pura-ngestidharma.avif",
				alt: "Foto utama pura",
			},
		]);
		renderHero();
		await screen.findByAltText("Foto utama pura");
		const photos = screen.getAllByRole("img", { hidden: true });
		expect(photos).toHaveLength(3);
		expect(new Set(photos.map((photo) => photo.getAttribute("src"))).size).toBe(3);
	});

	it("rotates through all three fallback photos and returns to the first", async () => {
		vi.useFakeTimers();
		renderHero();
		for (const count of ["02 / 03", "03 / 03", "01 / 03"]) {
			await act(() => vi.advanceTimersByTimeAsync(5000));
			expect(screen.getByText(count)).toBeInTheDocument();
			expect(screen.getAllByRole("img")).toHaveLength(1);
		}
	});

	it("exposes the original temple photo with reserved dimensions", () => {
		renderHero();
		const image = screen.getByRole("img", {
			name: "Pemandangan Pura Ngesti Dharma Sumberjo, Banyuwangi",
		});
		expect(image).toHaveAttribute("width", "768");
		expect(image).toHaveAttribute("height", "512");
		expect(image.getAttribute("src")).toContain("hero-pura-ngestidharma.avif");
		expect(screen.getByRole("button", { name: "Agenda & Upacara" })).toBeEnabled();
		expect(screen.getByRole("button", { name: "Lokasi Kami" })).toBeEnabled();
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

	it("lets visitors step slides manually, shows contextual captions, and pauses rotation", async () => {
		vi.useFakeTimers();
		renderHero();

		expect(
			screen.getByText("Pemandangan Pura Ngesti Dharma Sumberjo, Banyuwangi"),
		).toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Foto berikutnya" }));
		expect(screen.getByText("02 / 03")).toBeInTheDocument();
		expect(
			screen.getByText("Suasana matahari terbit di Pura Ngesti Dharma Sumberjo"),
		).toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Jeda tayangan foto" }));
		expect(
			screen.getByRole("button", { name: "Lanjutkan tayangan foto" }),
		).toHaveAttribute("aria-pressed", "true");

		await act(() => vi.advanceTimersByTimeAsync(10000));
		expect(screen.getByText("02 / 03")).toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Foto sebelumnya" }));
		expect(screen.getByText("01 / 03")).toBeInTheDocument();
	});
});
