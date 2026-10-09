import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Article } from "@shared/types";
import { ArticleEditorPage } from "../ArticleEditorPage";

// TinyMCE loads an external editor; navigation uses the real form and Router.
vi.mock("@/components/admin/RichTextEditor", () => ({
	RichTextEditor: () => null,
}));

const article: Article = {
	id: "dharma", slug: "dharma", title: "Dharma", author: "Admin",
	date: "2026-10-09", imageUrl: "/articles/cover.webp", category: "Renungan",
	excerpt: "Ringkasan artikel", content: "<p>Isi artikel</p>", status: "draft",
};

function renderEditor(path = "/admin/edit-article/dharma") {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
	const router = createMemoryRouter([
		{ path: "/admin/new-article", element: <ArticleEditorPage /> },
		{ path: "/admin/edit-article/:slug", element: <ArticleEditorPage /> },
		{ path: "/admin/dashboard", element: <h1>Dashboard</h1> },
	], { initialEntries: [path] });
	const view = render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
	return { router, dispose: () => { view.unmount(); router.dispose(); client.clear(); } };
}

beforeEach(() => {
	vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
		const url = String(input);
		if (url.includes("/api/v1/categories")) return Response.json({ success: true, data: [] });
		if (url.includes("/api/v1/articles")) {
			const values = init?.body ? JSON.parse(String(init.body)) as Partial<Article> : {};
			return Response.json({ success: true, data: { ...article, ...values } });
		}
		return Response.json({ success: false, error: "Unexpected test request" }, { status: 404 });
	}));
});
afterEach(() => vi.unstubAllGlobals());

describe("ArticleEditorPage navigation", () => {
	it("blocks the first dirty navigation, supports cancel, then proceeds", async () => {
		const { router, dispose } = renderEditor();
		try {
			await screen.findByDisplayValue("Admin");
			fireEvent.change(screen.getByPlaceholderText("Nama penulis"), { target: { value: "Penulis baru" } });
			await act(async () => { await router.navigate("/admin/dashboard"); });
			expect(router.state.location.pathname).toBe("/admin/edit-article/dharma");
			fireEvent.click(await screen.findByRole("button", { name: "Tetap di sini" }));
			expect(screen.getByPlaceholderText("Nama penulis")).toHaveValue("Penulis baru");
			await act(async () => { await router.navigate("/admin/dashboard"); });
			fireEvent.click(await screen.findByRole("button", { name: "Tinggalkan" }));
			await screen.findByRole("heading", { name: "Dashboard" });
		} finally { dispose(); }
	});

	it.each(["Simpan Draft", "Publikasikan"])("clears dirty state before %s navigation", async (action) => {
		const { router, dispose } = renderEditor(action === "Simpan Draft" ? "/admin/new-article" : undefined);
		try {
			if (action === "Simpan Draft") {
				fireEvent.change(screen.getByPlaceholderText("Judul artikel"), { target: { value: "Dharma" } });
			} else {
				await screen.findByDisplayValue("Admin");
				fireEvent.change(screen.getByPlaceholderText("Nama penulis"), { target: { value: "Penulis baru" } });
			}
			fireEvent.click(screen.getByRole("button", { name: action }));
			await waitFor(() => expect(router.state.location.pathname).toBe(action === "Simpan Draft" ? "/admin/edit-article/dharma" : "/admin/dashboard"));
			expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
		} finally { dispose(); }
	});
});
