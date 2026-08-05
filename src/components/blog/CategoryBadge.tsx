import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

interface CategoryBadgeProps {
	category?: string;
	/** Link ke /blog?category=… saat true; span biasa saat false. */
	interactive?: boolean;
	className?: string;
}

/**
 * Pill kategori artikel. Berhenti di satu komponen supaya warna/typography
 * konsisten di featured card, grid card, dan halaman artikel nantinya.
 */
export function CategoryBadge({
	category,
	interactive = false,
	className,
}: CategoryBadgeProps) {
	const label = category || "UMUM";
	const classes = cn(
		"inline-flex items-center rounded-full bg-brand-background/90 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-brand-primary shadow-soft backdrop-blur-sm",
		interactive &&
			"transition-[color,transform] duration-300 hover:bg-brand-primary hover:text-brand-background active:scale-[0.96]",
		className,
	);

	if (!interactive || !category) {
		return <span className={classes}>{label}</span>;
	}

	return (
		<Link
			to={`/blog?category=${encodeURIComponent(category)}`}
			aria-label={`Lihat kategori ${category}`}
			className={classes}
		>
			{label}
		</Link>
	);
}
