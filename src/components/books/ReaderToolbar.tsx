import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Primitif toolbar Pembaca.
 *
 * Ketiga varian tampilan (inline, overlay zoom, mobile) menyusun toolbar dengan
 * komposisi yang **sengaja berbeda**: inline punya scrubber dan tidak bisa
 * dilipat, overlay menaruh zoom sebelum navigasi, mobile membalik urutannya dan
 * memakai target sentuh 44px. Jadi yang dimiliki modul ini adalah primitifnya,
 * bukan susunannya — memaksa satu interface `onPrev/onNext/zoom` hanya akan
 * melahirkan props per-varian.
 *
 * Yang dulu ditulis ulang di tiga file dan jadi tempat aturan a11y bergeser:
 * chrome tombol (14 ulangan), pasangan `title`/`aria-label` kembar (13), guard
 * `tabIndex` untuk panel terlipat (9), dan divider (7).
 */

type ReaderToolbarButtonSize = "sm" | "touch";
type ReaderToolbarButtonTone = "default" | "accent";

const SIZE_CLASSES: Record<ReaderToolbarButtonSize, string> = {
	/** Desktop: toolbar rapat, tombol tidak perlu target sentuh penuh. */
	sm: "h-8 w-8",
	/** Sentuh: 44px, ambang minimum target sentuh yang dipakai repo ini. */
	touch: "h-11 w-11 shrink-0",
};

const TONE_CLASSES: Record<ReaderToolbarButtonTone, string> = {
	default: "text-white/80 hover:bg-white/10 hover:text-white",
	accent: "text-amber-300 hover:bg-white/10 hover:text-amber-200",
};

interface ReaderToolbarButtonProps {
	/**
	 * Satu label untuk `title` **dan** `aria-label`. Digabung supaya keduanya
	 * tidak bisa berbeda: tooltip yang tidak cocok dengan yang dibacakan pembaca
	 * layar adalah bug a11y yang sunyi.
	 */
	label: string;
	onClick: () => void;
	children: ReactNode;
	disabled?: boolean;
	/**
	 * `false` saat tombol berada di dalam `CollapsibleToolbarPanel` yang sedang
	 * terlipat. Tombol yang tak terlihat tapi masih bisa di-Tab adalah perangkap
	 * fokus, jadi `tabIndex` diturunkan ke -1 alih-alih dibiarkan default.
	 */
	focusable?: boolean;
	size?: ReaderToolbarButtonSize;
	tone?: ReaderToolbarButtonTone;
	className?: string;
	/** Untuk tombol yang membuka/menutup panel. */
	ariaExpanded?: boolean;
}

export function ReaderToolbarButton({
	label,
	onClick,
	children,
	disabled,
	focusable = true,
	size = "sm",
	tone = "default",
	className,
	ariaExpanded,
}: ReaderToolbarButtonProps) {
	return (
		<Button
			type="button"
			variant="ghost"
			size="icon"
			onClick={onClick}
			disabled={disabled}
			tabIndex={focusable ? 0 : -1}
			title={label}
			aria-label={label}
			aria-expanded={ariaExpanded}
			className={cn(
				"rounded-full",
				SIZE_CLASSES[size],
				TONE_CLASSES[tone],
				disabled !== undefined && "disabled:opacity-30",
				className,
			)}
		>
			{children}
		</Button>
	);
}

/** Pemisah vertikal antar gugus kontrol. Selalu `aria-hidden`. */
export function ReaderToolbarDivider({ className }: { className?: string }) {
	return (
		<div
			className={cn("h-4 w-px bg-white/15", className)}
			aria-hidden="true"
		/>
	);
}

/**
 * Slot tambahan (mis. tombol Simpan Offline) beserta divider-nya.
 *
 * Divider hanya muncul kalau slotnya ada — dulu pola ini ditulis tiga kali
 * dengan margin yang berbeda (`mx-0.5` vs `mx-1`).
 */
export function ReaderToolbarExtras({
	children,
	dividerClassName,
}: {
	children: ReactNode;
	dividerClassName?: string;
}) {
	if (!children) return null;
	return (
		<>
			<ReaderToolbarDivider className={dividerClassName} />
			{children}
		</>
	);
}
