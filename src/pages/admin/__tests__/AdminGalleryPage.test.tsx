import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GalleryImage } from "@shared/types";
import { AdminGalleryPage } from "../AdminGalleryPage";

/**
 * Guards the bug this page shipped with: every mutation pointed at /api/gallery
 * while the routes are registered under /api/v1. The /api router only mounts
 * auth, so those calls fell through to the SPA catch-all and got HTML back.
 *
 * These assert the URL and method each action sends, which is the part of the
 * fix that does not need a running worker.
 */
interface Call {
	url: string;
	method: string;
	body?: string;
}

const SEED: GalleryImage[] = [
	{ id: "a1", src: "/uploads/one.jpg", alt: "Satu", title: "Upacara" },
];

function mockFetch(calls: Call[]) {
	return vi
		.spyOn(globalThis, "fetch")
		.mockImplementation((input, init) => {
			const url = String(input);
			const method = (init?.method ?? "GET").toUpperCase();
			calls.push({ url, method, body: init?.body as string | undefined });

			const payload =
				method === "GET"
					? {
							items: SEED,
							pagination: { page: 1, limit: 100, total: SEED.length, pages: 1 },
						}
					: { ok: true };

			return Promise.resolve(
				new Response(JSON.stringify({ success: true, data: payload }), {
					status: 200,
					headers: { "Content-Type": "application/json" },
				}),
			);
		});
}

function renderPage() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
	});
	return render(
		<QueryClientProvider client={queryClient}>
			<MemoryRouter>
				<AdminGalleryPage />
			</MemoryRouter>
		</QueryClientProvider>,
	);
}

describe("AdminGalleryPage", () => {
	let calls: Call[];

	beforeEach(() => {
		calls = [];
		mockFetch(calls);
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("reads the list from the versioned route", async () => {
		renderPage();

		await waitFor(() => expect(calls.length).toBeGreaterThan(0));
		const get = calls.find((call) => call.method === "GET");
		expect(get?.url).toContain("/api/v1/gallery");
		expect(get?.url).not.toMatch(/\/api\/gallery/);
	});

	it("renders a row per image once loaded", async () => {
		renderPage();

		expect(await screen.findByText("Satu")).toBeInTheDocument();
	});

	it("returns focus to a visible action after cancelling deletion", async () => {
		renderPage();
		await screen.findByText("Satu");
		fireEvent.click(screen.getByLabelText("Aksi gambar Upacara"));
		const trigger = screen.getByRole("button", { name: "Hapus gambar Upacara" });
		fireEvent.click(trigger);
		fireEvent.click(await screen.findByRole("button", { name: "Batal" }));
		await waitFor(() => expect(trigger).toHaveFocus());
		expect(trigger.closest("details")).toHaveAttribute("open");
		expect(calls.some((call) => call.method === "DELETE")).toBe(false);
	});

	it("deletes through /api/v1/gallery/:id, not /api/gallery/:id", async () => {
		renderPage();
		await screen.findByText("Satu");

		fireEvent.click(screen.getByLabelText("Aksi gambar Upacara"));
		fireEvent.click(
			screen.getByRole("button", { name: "Hapus gambar Upacara" }),
		);
		const confirm = await screen.findByRole("button", { name: "Hapus" });
		fireEvent.click(confirm);

		await waitFor(() => {
			const del = calls.find((call) => call.method === "DELETE");
			expect(del).toBeDefined();
			expect(del?.url).toBe("/api/v1/gallery/a1");
		});
	});

	it("creates through POST /api/v1/gallery with the form payload", async () => {
		renderPage();
		await screen.findByText("Satu");

		fireEvent.click(screen.getByRole("button", { name: /tambah gambar/i }));

		fireEvent.change(screen.getByPlaceholderText(/masukkan url gambar/i), {
			target: { value: "/uploads/new.jpg" },
		});
		fireEvent.change(screen.getByPlaceholderText("Deskripsi gambar"), {
			target: { value: "Foto baru" },
		});
		fireEvent.click(screen.getByRole("button", { name: /simpan perubahan/i }));

		await waitFor(() => {
			const post = calls.find((call) => call.method === "POST");
			expect(post).toBeDefined();
			expect(post?.url).toBe("/api/v1/gallery");
			expect(JSON.parse(post?.body ?? "{}")).toMatchObject({
				src: "/uploads/new.jpg",
				alt: "Foto baru",
			});
		});
	});

	it("updates through PUT /api/v1/gallery/:id when editing an existing image", async () => {
		renderPage();
		await screen.findByText("Satu");

		fireEvent.click(screen.getByRole("button", { name: "Edit gambar Upacara" }));
		fireEvent.change(screen.getByPlaceholderText("Deskripsi gambar"), {
			target: { value: "Satu diperbarui" },
		});
		fireEvent.click(screen.getByRole("button", { name: /simpan perubahan/i }));

		await waitFor(() => {
			const put = calls.find((call) => call.method === "PUT");
			expect(put).toBeDefined();
			expect(put?.url).toBe("/api/v1/gallery/a1");
		});
	});

	it("never calls the unversioned /api/gallery path", async () => {
		renderPage();
		await screen.findByText("Satu");

		fireEvent.click(screen.getByRole("button", { name: /tambah gambar/i }));
		fireEvent.change(screen.getByPlaceholderText(/masukkan url gambar/i), {
			target: { value: "/uploads/new.jpg" },
		});
		fireEvent.change(screen.getByPlaceholderText("Deskripsi gambar"), {
			target: { value: "Foto baru" },
		});
		fireEvent.click(screen.getByRole("button", { name: /simpan perubahan/i }));

		await waitFor(() =>
			expect(calls.some((call) => call.method === "POST")).toBe(true),
		);
		for (const call of calls) {
			expect(call.url).not.toMatch(/^\/api\/gallery/);
		}
	});
});
