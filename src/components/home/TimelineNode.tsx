import type { HolyDay } from "@/lib/holy-days";
import { cn } from "@/lib/utils";
import { daysUntil, formatEventDate, statusLabel } from "./event-timeline";

interface TimelineNodeProps {
	event: HolyDay;
	index: number;
	isActive: boolean;
	isPast: boolean;
	onSelect: () => void;
	dotRef: (el: HTMLSpanElement | null) => void;
	now?: Date;
}

export function TimelineNode({
	event,
	index,
	isActive,
	isPast,
	onSelect,
	dotRef,
	now,
}: TimelineNodeProps) {
	const meta = formatEventDate(event.date);
	const days = daysUntil(event.date, now);
	const chip = statusLabel(days, index === 0);

	return (
		<button
			type="button"
			onClick={onSelect}
			aria-current={isActive ? "true" : undefined}
			aria-label={`${event.name}, ${meta.full}`}
			className={cn(
				"group relative flex w-full flex-col items-center gap-3 rounded-2xl px-1 py-3 text-center sm:px-2",
				"min-h-touch outline-none transition-[transform,opacity,color] duration-300 ease-smooth",
				"focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2 focus-visible:ring-offset-brand-background",
				isActive ? "scale-100 opacity-100" : "scale-[0.96] opacity-70 hover:opacity-90",
			)}
		>
			<span
				className={cn(
					"inline-flex min-h-7 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider transition-colors duration-300",
					isActive
						? "bg-brand-primary/10 text-brand-primary"
						: "bg-brand-surface-muted text-brand-text-muted",
				)}
			>
				{chip}
			</span>

			<span
				ref={dotRef}
				className="relative flex h-12 w-12 shrink-0 items-center justify-center"
				data-timeline-dot
			>
				<span
					className={cn(
						"absolute inset-0 rounded-full transition-[transform,background-color,box-shadow] duration-300 ease-smooth",
						isActive
							? "scale-100 bg-brand-primary/15 shadow-[0_0_0_6px_rgba(120,0,0,0.06)]"
							: "scale-75 bg-transparent",
					)}
					aria-hidden
				/>
				<span
					className={cn(
						"relative z-[1] box-border h-4 w-4 rounded-full border-2 transition-colors duration-300 ease-out",
						isActive
							? "border-brand-primary bg-brand-primary shadow-soft"
							: isPast
								? "border-brand-accent/50 bg-brand-accent/40"
								: "border-brand-accent/40 bg-brand-surface group-hover:border-brand-accent",
					)}
					aria-hidden
				/>
			</span>

			<div className="flex min-h-[4.5rem] flex-col items-center gap-0.5">
				<span
					className={cn(
						"font-display font-semibold tracking-tighter tabular-nums transition-[font-size,color] duration-300 ease-smooth",
						isActive
							? "text-3xl text-brand-saffron"
							: "text-2xl text-brand-text-muted",
					)}
				>
					{meta.day}
				</span>
				<span
					className={cn(
						"text-xs font-semibold uppercase tracking-wider transition-colors duration-300",
						isActive ? "text-brand-text" : "text-brand-text-muted",
					)}
				>
					{meta.month}
				</span>
				<span
					className={cn(
						"mt-1 line-clamp-2 max-w-[7.5rem] font-display text-sm font-semibold leading-snug transition-colors duration-300",
						isActive ? "text-brand-text" : "text-brand-text-muted",
					)}
				>
					{event.name}
				</span>
			</div>

			<span
				className={cn(
					"h-1 w-10 rounded-full bg-brand-primary transition-[transform,opacity] duration-300 ease-smooth",
					isActive ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0",
				)}
				aria-hidden
			/>
		</button>
	);
}
