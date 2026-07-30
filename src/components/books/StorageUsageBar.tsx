import { cn } from "@/lib/utils";
import { formatBytes, type StorageStats } from "@/lib/offline-books";

interface StorageUsageBarProps {
	stats: StorageStats;
	className?: string;
}

/**
 * Visual storage usage bar for the offline books manager. Shows total quota
 * usage (not just our books — reflects everything the browser stores for
 * this origin) plus our own contribution. Colour shifts to amber/red as
 * the user approaches their browser quota.
 *
 * Falls back to a simple text label when `quota` is unavailable (Firefox
 * private mode, older browsers).
 */
export function StorageUsageBar({ stats, className }: StorageUsageBarProps) {
	const hasQuota = stats.quota > 0;
	const ratio = hasQuota ? Math.min(1, stats.usage / stats.quota) : 0;
	const percent = Math.round(ratio * 100);
	const free = hasQuota ? Math.max(0, stats.quota - stats.usage) : 0;

	const tone = ratio > 0.9 ? "danger" : ratio > 0.7 ? "warning" : "default";

	const barColour =
		tone === "danger"
			? "bg-red-500"
			: tone === "warning"
				? "bg-amber-500"
				: "bg-brand-accent";

	if (!hasQuota) {
		return (
			<div className={cn("text-sm text-brand-text-muted", className)}>
				{stats.count > 0 ? (
					<>
						{formatBytes(stats.totalBytes)} digunakan untuk {stats.count} buku.
					</>
				) : (
					"Belum ada buku tersimpan."
				)}
			</div>
		);
	}

	return (
		<div className={cn("space-y-2", className)}>
			<div className="flex items-baseline justify-between gap-2 text-sm tabular-nums">
				<span className="font-medium text-brand-text">
					{formatBytes(stats.usage)}{" "}
					<span className="font-normal text-brand-text-muted">
						/ {formatBytes(stats.quota)}
					</span>
				</span>
				<span
					className={cn(
						"text-xs font-medium",
						tone === "danger"
							? "text-red-600"
							: tone === "warning"
								? "text-amber-600"
								: "text-brand-text-muted",
					)}
				>
					{percent}% terpakai · {formatBytes(free)} tersisa
				</span>
			</div>
			<div
				className="h-2 w-full overflow-hidden rounded-full bg-brand-surface-muted"
				role="progressbar"
				aria-valuenow={percent}
				aria-valuemin={0}
				aria-valuemax={100}
				aria-label={`Penyimpanan offline: ${percent}% terpakai`}
			>
				<div
					className={cn(
						"h-full transition-[width,background-color] duration-500 ease-smooth",
						barColour,
					)}
					style={{ width: `${Math.max(2, percent)}%` }}
				/>
			</div>
			{stats.count > 0 && (
				<p className="text-xs text-brand-text-muted">
					{stats.count} buku · {formatBytes(stats.totalBytes)} dari sini
				</p>
			)}
			{tone === "danger" && (
				<p className="text-xs font-medium text-red-600">
					Penyimpanan HP hampir penuh. Hapus beberapa buku supaya HP tetap
					lancar.
				</p>
			)}
		</div>
	);
}
