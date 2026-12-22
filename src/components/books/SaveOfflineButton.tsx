import { useEffect, useMemo, useState } from "react";
import { CloudCheck, CloudOff, Download, Loader2, X } from "lucide-react";
import { toast } from '@/components/ui/goey-toaster';
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { useOfflineBook } from "@/hooks/use-offline-book";
import { BOOK_PDF_FETCH_HEADERS } from "@shared/book-pdf";
import { useOnline } from "@/hooks/use-online";
import { formatBytes, getStorageStats } from "@/lib/offline-books";
import { cn } from "@/lib/utils";
import type { DigitalBook } from "@shared/types";

interface SaveOfflineButtonProps {
	book: DigitalBook | null;
	className?: string;
	variant?: "reader" | "compact";
	/**
	 * When true, render nothing if the book is already cached.
	 * Used in card placements where the OfflineIndicator badge already
	 * communicates the cached state — a second affordance would crowd
	 * the card and risk accidental taps on the remove dialog.
	 */
	hideWhenCached?: boolean;
}

const LARGE_PDF_THRESHOLD = 40 * 1024 * 1024; // 40 MB
const SOFT_BOOK_LIMIT = 30;
const SIZE_PROBE_TIMEOUT_MS = 8_000;

export function SaveOfflineButton({
	book,
	className,
	variant = "reader",
	hideWhenCached = false,
}: SaveOfflineButtonProps) {
	const online = useOnline();
	const { isCached, isCaching, progress, error, save, remove, cancel } =
		useOfflineBook(book, !hideWhenCached);
	const [showSaveDialog, setShowSaveDialog] = useState(false);
	const [showRemoveDialog, setShowRemoveDialog] = useState(false);
	const [estimatedSize, setEstimatedSize] = useState<number | null>(null);
	const [storageWarning, setStorageWarning] = useState<string | null>(null);
	const [isCheckingStorage, setIsCheckingStorage] = useState(false);

	const handleOpenSave = () => {
		if (!book || !online) return;
		setEstimatedSize(null);
		setStorageWarning(null);
		setShowSaveDialog(true);
	};

	useEffect(() => {
		if (!showSaveDialog || !book || !online) return;
		const controller = new AbortController();
		setIsCheckingStorage(true);
		// The optional size estimate must never block saving or outlive the dialog.
		const timeout = window.setTimeout(() => {
			controller.abort();
			setIsCheckingStorage(false);
		}, SIZE_PROBE_TIMEOUT_MS);
		void Promise.all([
			fetch(book.pdfUrl, {
				method: "HEAD",
				credentials: "include",
				signal: controller.signal,
				headers: {
					"X-Dharma-Reader": BOOK_PDF_FETCH_HEADERS["X-Dharma-Reader"],
					"X-Requested-With": BOOK_PDF_FETCH_HEADERS["X-Requested-With"],
				},
			}).catch(() => null),
			getStorageStats(controller.signal).catch(() => null),
		]).then(([head, stats]) => {
			if (controller.signal.aborted) return;
			window.clearTimeout(timeout);
			if (head?.ok) {
				const length = Number(head.headers.get("Content-Length"));
				if (Number.isFinite(length) && length > 0) setEstimatedSize(length);
			}
			if (stats && stats.quota > 0 && stats.usage / stats.quota > 0.9) {
				setStorageWarning("Memori HP hampir penuh. Hapus beberapa buku tersimpan dulu sebelum menambah baru.");
			} else if (stats && stats.count >= SOFT_BOOK_LIMIT) {
				setStorageWarning(`Anda sudah menyimpan ${stats.count} buku. Pertimbangkan menghapus beberapa supaya HP tidak penuh.`);
			}
			setIsCheckingStorage(false);
		});
		return () => {
			controller.abort();
			window.clearTimeout(timeout);
		};
	}, [showSaveDialog, book, online]);

	const handleConfirmSave = async () => {
		setShowSaveDialog(false);
		if (!book) return;
		if (await save(estimatedSize ?? undefined)) {
			toast.success("Buku tersimpan. Sekarang bisa dibaca tanpa internet.");
		}
	};

	const handleConfirmRemove = async () => {
		setShowRemoveDialog(false);
		await remove();
		toast.success("Buku dihapus dari penyimpanan offline");
	};

	// Show error toasts
	useEffect(() => {
		if (error) toast.error(error);
	}, [error]);

	const sizeLabel = useMemo(() => {
		if (estimatedSize && estimatedSize > 0) return formatBytes(estimatedSize);
		if (book?.pageCount)
			return `kira-kira ${formatBytes(book.pageCount * 50 * 1024)}`;
		return "beberapa MB";
	}, [estimatedSize, book?.pageCount]);

	const isLarge = estimatedSize !== null && estimatedSize > LARGE_PDF_THRESHOLD;

	// ---- Render states ----
	const buttonClasses = cn(
		"inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-1 disabled:opacity-50",
		variant === "reader"
			? "text-white/80 hover:bg-white/10 hover:text-white sm:min-h-8 sm:min-w-0"
			: "border border-brand-accent/20 bg-brand-surface text-brand-text hover:bg-brand-surface-muted",
		className,
	);

	if (!book) return null;

	// Caching state
	if (isCaching) {
		return (
			<div
				className={cn(
					"inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm",
					variant === "reader" ? "text-white/80" : "text-brand-text",
					className,
				)}
			>
				<Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-brand-accent" />
				<span className="tabular-nums">
					{progress.mode === "percent" && progress.total > 0
						? `${progress.percent}%`
						: `${formatBytes(progress.loaded)}`}
				</span>
				<button
					type="button"
					onClick={cancel}
					aria-label="Batal menyimpan"
					className="inline-flex min-h-11 min-w-11 items-center justify-center rounded hover:bg-white/10 sm:min-h-8 sm:min-w-8"
				>
					<X aria-hidden="true" className="h-3.5 w-3.5" />
				</button>
			</div>
		);
	}

	// Cached state — clicking opens remove dialog
	if (isCached) {
		if (hideWhenCached) return null;
		return (
			<>
				<button
					type="button"
					onClick={() => setShowRemoveDialog(true)}
					className={cn(
						buttonClasses,
						variant === "reader" && "text-emerald-300 hover:text-emerald-200",
					)}
					title="Buku tersimpan offline. Klik untuk hapus."
				>
					<CloudCheck aria-hidden="true" className="h-4 w-4" />
					<span className="sr-only sm:not-sr-only">Tersimpan</span>
				</button>
				<Dialog open={showRemoveDialog} onOpenChange={setShowRemoveDialog}>
					<DialogContent>
						<DialogHeader>
							<DialogTitle>Hapus dari HP?</DialogTitle>
							<DialogDescription>
								Buku <span className="font-semibold">{book.title}</span> akan
								dihapus dari penyimpanan offline. Anda tetap bisa membaca buku
								ini secara online.
							</DialogDescription>
						</DialogHeader>
						<DialogFooter className="gap-2 sm:gap-2">
							<Button
								variant="outline"
								onClick={() => setShowRemoveDialog(false)}
								className="min-w-24"
							>
								Batal
							</Button>
							<Button
								variant="destructive"
								onClick={handleConfirmRemove}
								className="min-w-24"
							>
								Hapus
							</Button>
						</DialogFooter>
					</DialogContent>
				</Dialog>
			</>
		);
	}

	// Idle state
	return (
		<>
			<button
				type="button"
				onClick={handleOpenSave}
				disabled={!online}
				className={buttonClasses}
				title={
					online ? "Simpan buku ini ke HP" : "Butuh internet untuk menyimpan"
				}
				data-offline-save-trigger
			>
				{online ? (
					<Download aria-hidden="true" className="h-4 w-4" />
				) : (
					<CloudOff aria-hidden="true" className="h-4 w-4" />
				)}
				<span className="sr-only sm:not-sr-only">
					{online ? "Simpan offline" : "Offline"}
				</span>
			</button>
			<Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Simpan ke HP?</DialogTitle>
						<DialogDescription className="space-y-2">
							{isCheckingStorage && <span role="status" className="block">Memeriksa ukuran dan ruang penyimpanan. Anda tetap bisa melanjutkan.</span>}
							<span className="block">
								Buku <span className="font-semibold">{book.title}</span> akan
								disimpan di HP Anda (ukuran{" "}
								<span className="font-semibold">{sizeLabel}</span>). Setelah
								tersimpan, Anda bisa membacanya tanpa internet.
							</span>
							{isLarge && (
								<span className="block rounded-md bg-amber-50 px-3 py-2 text-amber-800">
									Buku ini cukup besar. Pastikan memori HP Anda cukup.
								</span>
							)}
							{storageWarning && (
								<span className="block rounded-md bg-amber-50 px-3 py-2 text-amber-800">
									{storageWarning}
								</span>
							)}
						</DialogDescription>
					</DialogHeader>
					<DialogFooter className="gap-2 sm:gap-2">
						<Button
							variant="outline"
							onClick={() => setShowSaveDialog(false)}
							className="min-w-24"
						>
							Batal
						</Button>
						<Button onClick={handleConfirmSave} className="min-w-24">
							Simpan ke HP
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	);
}
