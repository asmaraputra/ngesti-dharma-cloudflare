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
			aria-label={`${event.name}, ${meta.full}, ${chip}`}
			className={cn(
				"group relative flex w-full flex-col items-center gap-1 rounded-lg px-1 py-1 text-center sm:px-2",
				"min-h-touch outline-none transition-[transform,opacity,color] duration-300 ease-smooth",
				"focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2 focus-visible:ring-offset-brand-background",
				isActive ? "scale-100 opacity-100" : "scale-[0.96] opacity-70 hover:opacity-90",
			)}
		>
			<span className="sr-only">
				{chip}
			</span>

			<span
				ref={dotRef}
				className="relative flex h-7 w-7 shrink-0 items-center justify-center"
				data-timeline-dot
			>
				<span
					className={cn(
						"absolute inset-0 rounded-full transition-[transform,background-color,box-shadow] duration-300 ease-smooth",
						isActive
							? "scale-100 bg-brand-primary/15 shadow-[0_0_0_3px_rgba(10,97,96,0.06)]"
							: "scale-75 bg-transparent",
					)}
					aria-hidden
				/>
				<span
					className={cn(
						"relative z-[1] box-border h-3 w-3 rounded-full border-2 transition-colors duration-300 ease-out",
						isActive
							? "border-brand-primary bg-brand-primary shadow-soft"
							: isPast
								? "border-brand-accent/50 bg-brand-accent/40"
								: "border-brand-accent/40 bg-brand-surface group-hover:border-brand-accent",
					)}
					aria-hidden
				/>
			</span>

			<div className="flex min-h-[3rem] flex-col items-center gap-0.5">
				<div className="flex items-baseline gap-1">
					<span
						className={cn(
							"font-display font-semibold tracking-tighter tabular-nums transition-[font-size,color] duration-300 ease-smooth",
							isActive
								? "text-2xl text-brand-primary"
								: "text-xl text-brand-text-muted",
						)}
					>
						{meta.day}
					</span>
					<span
						className={cn(
							"text-[10px] font-semibold uppercase tracking-wider transition-colors duration-300",
							isActive ? "text-brand-text" : "text-brand-text-muted",
						)}
					>
						{meta.month}
					</span>
				</div>
				<span
					className={cn(
						"mt-0.5 line-clamp-2 max-w-[7.5rem] font-display text-xs font-semibold leading-snug transition-colors duration-300",
						isActive ? "text-brand-text" : "text-brand-text-muted",
					)}
				>
					{event.name}
				</span>
			</div>

			<span
				className={cn(
					"h-0.5 w-6 rounded-full bg-brand-primary transition-[transform,opacity] duration-300 ease-smooth",
					isActive ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0",
				)}
				aria-hidden
			/>
		</button>
	);
}
