import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { resolveErrorMessage, useAdminMutation } from "../admin-mutation";

const toastSuccess = vi.fn();
const toastError = vi.fn();

vi.mock("@/components/ui/goey-toaster", () => ({
	toast: {
		success: (msg: string) => toastSuccess(msg),
		error: (msg: string) => toastError(msg),
	},
}));

function makeWrapper() {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
	});
	const invalidate = vi.spyOn(client, "invalidateQueries");
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={client}>{children}</QueryClientProvider>
	);
	return { wrapper, invalidate };
}

describe("resolveErrorMessage", () => {
	it("prefers the thrown Error message", () => {
		expect(resolveErrorMessage(new Error("Slug sudah dipakai"), "fallback")).toBe(
			"Slug sudah dipakai",
		);
	});

	it("falls back for empty or non-Error throws", () => {
		expect(resolveErrorMessage(new Error(""), "fallback")).toBe("fallback");
		expect(resolveErrorMessage("boom", "fallback")).toBe("fallback");
		expect(resolveErrorMessage(undefined, "fallback")).toBe("fallback");
	});
});

describe("useAdminMutation", () => {
	beforeEach(() => {
		toastSuccess.mockClear();
		toastError.mockClear();
	});

	it("invalidates every listed resource on success", async () => {
		const { wrapper, invalidate } = makeWrapper();
		const { result } = renderHook(
			() =>
				useAdminMutation({
					run: () => Promise.resolve({ ok: true }),
					invalidates: [["articles"], ["analytics", "overview"]],
					success: "Tersimpan.",
				}),
			{ wrapper },
		);

		await act(async () => {
			await result.current.mutateAsync();
		});

		await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("Tersimpan."));
		expect(invalidate).toHaveBeenCalledWith({ queryKey: ["articles"] });
		expect(invalidate).toHaveBeenCalledWith({
			queryKey: ["analytics", "overview"],
		});
	});

	it("builds the success message from the result and variables", async () => {
		const { wrapper } = makeWrapper();
		const { result } = renderHook(
			() =>
				useAdminMutation<{ deleted: number }, string>({
					run: () => Promise.resolve({ deleted: 12 }),
					invalidates: [["error-logs"]],
					success: (data, slug) => `${data.deleted} log dihapus dari ${slug}.`,
				}),
			{ wrapper },
		);

		await act(async () => {
			await result.current.mutateAsync("arsip");
		});

		await waitFor(() =>
			expect(toastSuccess).toHaveBeenCalledWith("12 log dihapus dari arsip."),
		);
	});

	it("surfaces the thrown message and skips invalidation on failure", async () => {
		const { wrapper, invalidate } = makeWrapper();
		const { result } = renderHook(
			() =>
				useAdminMutation({
					run: () => Promise.reject(new Error("Judul wajib diisi")),
					invalidates: [["books"]],
					success: "Tersimpan.",
					error: "Gagal menyimpan buku",
				}),
			{ wrapper },
		);

		await act(async () => {
			await result.current.mutateAsync(undefined).catch(() => undefined);
		});

		await waitFor(() =>
			expect(toastError).toHaveBeenCalledWith("Judul wajib diisi"),
		);
		expect(toastSuccess).not.toHaveBeenCalled();
		expect(invalidate).not.toHaveBeenCalled();
	});

	it("uses the fallback error copy when the throw carries no message", async () => {
		const { wrapper } = makeWrapper();
		const { result } = renderHook(
			() =>
				useAdminMutation({
					run: () => Promise.reject(new Error("")),
					invalidates: [["gallery"]],
					success: "Tersimpan.",
					error: "Gagal menghapus gambar.",
				}),
			{ wrapper },
		);

		await act(async () => {
			await result.current.mutateAsync(undefined).catch(() => undefined);
		});

		await waitFor(() =>
			expect(toastError).toHaveBeenCalledWith("Gagal menghapus gambar."),
		);
	});

	it("runs onDone after a successful write", async () => {
		const { wrapper } = makeWrapper();
		const onDone = vi.fn();
		const { result } = renderHook(
			() =>
				useAdminMutation<string>({
					run: () => Promise.resolve("saved"),
					invalidates: [["books"]],
					success: "Tersimpan.",
					onDone,
				}),
			{ wrapper },
		);

		await act(async () => {
			await result.current.mutateAsync(undefined);
		});

		await waitFor(() => expect(onDone).toHaveBeenCalledWith("saved", undefined));
	});

	it("does not run onDone when the write fails", async () => {
		const { wrapper } = makeWrapper();
		const onDone = vi.fn();
		const { result } = renderHook(
			() =>
				useAdminMutation({
					run: () => Promise.reject(new Error("nope")),
					invalidates: [["books"]],
					success: "Tersimpan.",
					onDone,
				}),
			{ wrapper },
		);

		await act(async () => {
			await result.current.mutateAsync(undefined).catch(() => undefined);
		});

		await waitFor(() => expect(toastError).toHaveBeenCalled());
		expect(onDone).not.toHaveBeenCalled();
	});
});
