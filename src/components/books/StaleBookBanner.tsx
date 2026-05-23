import { RefreshCcw, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface StaleBookBannerProps {
	onRefresh: () => void;
	onDismiss?: () => void;
	isRefreshing?: boolean;
	className?: string;
}

/**
 * Non-intrusive banner shown above the reader when the cached PDF is older
 * than the server's current version. Tap "Perbarui" to re-download and
 * overwrite the local copy.
 *
 * Dismissing only hides for the current session — we don't persist a
 * "don't ask again" flag because the banner re-appears on every reader
 * mount, and the staleness state itself is the source of truth.
 */
export function StaleBookBanner({
	onRefresh,
	onDismiss,
	isRefreshing,
	className,
}: StaleBookBannerProps) {
	const [dismissed, setDismissed] = useState(false);
	if (dismissed) return null;

	const handleDismiss = () => {
		setDismissed(true);
		onDismiss?.();
	};

	return (
		<div
			role="status"
			className={cn(
				"flex items-center gap-3 border-b border-amber-400/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200 sm:px-4",
				className,
			)}
		>
			<RefreshCcw
				className={cn(
					"h-4 w-4 shrink-0 text-amber-300",
					isRefreshing && "animate-spin",
				)}
			/>
			<span className="flex-1">
				{isRefreshing
					? "Sedang memperbarui buku ke versi terbaru…"
					: "Versi baru tersedia. Perbarui untuk mendapatkan revisi terbaru."}
			</span>
			<button
				type="button"
				onClick={onRefresh}
				disabled={isRefreshing}
				className="rounded-md border border-amber-300/40 bg-amber-400/10 px-2.5 py-1 font-medium text-amber-100 transition hover:bg-amber-400/20 disabled:opacity-50"
			>
				Perbarui
			</button>
			<button
				type="button"
				onClick={handleDismiss}
				disabled={isRefreshing}
				aria-label="Tutup notifikasi"
				className="rounded p-1 text-amber-300/80 hover:bg-amber-400/10 hover:text-amber-100 disabled:opacity-50"
			>
				<X className="h-4 w-4" />
			</button>
		</div>
	);
}
