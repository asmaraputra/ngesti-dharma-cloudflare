import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Container } from "@/components/Container";
import {
	Carousel,
	CarouselContent,
	CarouselItem,
	type CarouselApi,
} from "@/components/ui/carousel";
import { getUpcomingHolyDays, type HolyDay } from "@/lib/holy-days";
import { cn } from "@/lib/utils";
import { daysUntil, eventKey, formatEventDate, statusLabel } from "./event-timeline";
import { TimelineNode } from "./TimelineNode";
import { useTimelineRails } from "./use-timeline-rails";

interface UpcomingEventsSectionProps {
	/** Override the Hari Suci list. Defaults to the next 12 from today. */
	events?: HolyDay[];
	/** Override "today" so date copy is assertable. */
	now?: Date;
}

export function UpcomingEventsSection({
	events,
	now,
}: UpcomingEventsSectionProps = {}) {
	const [api, setApi] = useState<CarouselApi>();

	const upcomingEvents = useMemo(
		() => events ?? getUpcomingHolyDays(12),
		[events],
	);
	const total = upcomingEvents.length;

	const {
		trackRef,
		baseLineRef,
		progressLineRef,
		tipCapRef,
		setDotRef,
		current,
		visualActive,
		detailKey,
		railsReady,
	} = useTimelineRails({ api, total });

	const activeEvent = upcomingEvents[current] ?? upcomingEvents[0];
	if (total === 0 || !activeEvent) return null;

	const activeMeta = formatEventDate(activeEvent.date);
	const activeDays = daysUntil(activeEvent.date, now);

	return (
		<section
			id="events"
			className="scroll-mt-20 bg-brand-background py-16 md:py-24"
			aria-labelledby="events-heading"
		>
			<Container>
				<div className="relative grid gap-10 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.55fr)] lg:grid-rows-3 lg:gap-14 xl:gap-16">
					<div className="relative z-[1] flex flex-col lg:col-start-1 lg:row-start-1">
						<p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-brand-primary">
							Hari Suci
						</p>
						<h2
							id="events-heading"
							className="font-display text-4xl font-semibold tracking-tight text-brand-text md:text-5xl leading-[1.06]"
						>
							Langkah Ritual Selanjutnya
						</h2>
						<p className="mt-4 max-w-md text-base leading-relaxed text-brand-text-muted">
							Jejak hari suci Hindu terdekat. Geser timeline untuk melihat
							rangkaian upacara yang akan datang.
						</p>
					</div>

					<div className="relative min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-3">
						<svg
							className="pointer-events-none absolute -right-2 top-4 h-28 w-28 text-brand-saffron/15 md:h-36 md:w-36"
							viewBox="0 0 64 64"
							fill="currentColor"
							aria-hidden
						>
							<circle cx="32" cy="32" r="6" />
							{[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
								<ellipse
									key={deg}
									cx="32"
									cy="18"
									rx="7"
									ry="12"
									transform={`rotate(${deg} 32 32)`}
									opacity="0.85"
								/>
							))}
						</svg>

						<div className="mb-4 flex items-end justify-between gap-3 lg:mb-6">
							<p className="text-sm font-medium text-brand-text-muted">
								Geser atau ketuk tanggal
							</p>
						</div>

						<div ref={trackRef} className="relative">
							{/* Rails: styles written imperatively by useTimelineRails (no CSS transition) */}
							<div
								className={cn(
									"pointer-events-none absolute inset-0 z-0 overflow-hidden transition-opacity duration-150",
									railsReady ? "opacity-100" : "opacity-0",
								)}
								aria-hidden
							>
								<div
									ref={baseLineRef}
									className="absolute h-px bg-brand-accent/25"
									style={{ transform: "translateY(-50%)", opacity: 0 }}
								/>
								<div
									ref={progressLineRef}
									className="absolute h-0.5 rounded-l-full bg-gradient-to-r from-brand-primary via-brand-accent to-brand-saffron"
									style={{ transform: "translateY(-50%)", opacity: 0 }}
								/>
								<div
									ref={tipCapRef}
									className="absolute h-2 w-2 rounded-full bg-brand-primary"
									style={{
										transform: "translate(-50%, -50%)",
										opacity: 0,
									}}
								/>
							</div>

							<Carousel
								setApi={setApi}
								opts={{
									align: "center",
									loop: false,
									containScroll: false,
									dragFree: false,
									skipSnaps: false,
									// Watch drag so scroll events stay dense during gesture
									watchDrag: true,
								}}
								className="relative z-[1] w-full"
								aria-label="Timeline hari suci"
							>
								<CarouselContent className="-ml-0">
									{upcomingEvents.map((event, index) => (
										<CarouselItem
											key={eventKey(event)}
											className="basis-[42%] pl-0 sm:basis-[32%] md:basis-[28%] lg:basis-[30%] xl:basis-1/4"
										>
											<div className="px-1 sm:px-2">
												<TimelineNode
													event={event}
													index={index}
													isActive={index === visualActive}
													isPast={index < visualActive}
													onSelect={() => api?.scrollTo(index)}
													dotRef={setDotRef(index)}
													now={now}
												/>
											</div>
										</CarouselItem>
									))}
								</CarouselContent>
							</Carousel>
						</div>

						{total > 1 && (
							<div
								className="mt-6 hidden flex-wrap justify-center gap-1.5 lg:flex"
								role="group"
								aria-label="Navigasi hari suci"
							>
								{upcomingEvents.map((event, index) => {
									const isActive = index === current;
									return (
										<button
											key={eventKey(event)}
											type="button"
											aria-label={`Ke ${event.name}`}
											aria-current={isActive ? "true" : undefined}
											onClick={() => api?.scrollTo(index)}
											className="group flex min-h-[44px] min-w-[44px] items-center justify-center"
										>
											<span
												className={cn(
													"block h-1.5 rounded-full transition-[width,background-color] duration-300 ease-smooth",
													isActive
														? "w-6 bg-brand-accent"
														: "w-1.5 bg-brand-accent/30 group-hover:bg-brand-accent/50",
												)}
											/>
										</button>
									);
								})}
							</div>
						)}
					</div>

					{/* The live region stays mounted so each swap is announced.
					    Only the inner content remounts to replay its entrance:
					    a region that is itself replaced is not reliably read out. */}
					<div
						className="rounded-2xl border border-brand-accent/15 bg-brand-surface p-6 shadow-soft md:p-7 lg:col-start-1 lg:row-start-2"
						aria-live="polite"
					>
						<div
							key={detailKey}
							className="animate-detail-swap motion-reduce:animate-none"
						>
							<div className="mb-3 flex flex-wrap items-center gap-2">
								<span className="rounded-full bg-brand-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-brand-primary">
									{statusLabel(activeDays, current === 0)}
								</span>
								<span className="text-sm text-brand-text-muted">
									{activeMeta.full}
								</span>
							</div>
							<h3 className="font-display text-2xl font-semibold leading-tight text-brand-text md:text-3xl">
								{activeEvent.name}
							</h3>
							<p className="mt-2 text-sm leading-relaxed text-brand-text-muted md:text-base">
								{activeEvent.description}
							</p>
						</div>
					</div>

					{total > 1 && (
						<div className="flex items-center gap-3 lg:col-start-1 lg:row-start-3">
							<button
								type="button"
								onClick={() => api?.scrollPrev()}
								disabled={current === 0}
								aria-label="Hari suci sebelumnya"
								className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-brand-accent/30 bg-brand-surface text-brand-text transition-[color,transform] hover:bg-brand-surface-muted active:scale-[0.96] disabled:pointer-events-none disabled:opacity-40"
							>
								<ChevronLeft className="h-5 w-5" aria-hidden />
							</button>
							<button
								type="button"
								onClick={() => api?.scrollNext()}
								disabled={current >= total - 1}
								aria-label="Hari suci berikutnya"
								className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-brand-accent/30 bg-brand-surface text-brand-text transition-[color,transform] hover:bg-brand-surface-muted active:scale-[0.96] disabled:pointer-events-none disabled:opacity-40"
							>
								<ChevronRight className="h-5 w-5" aria-hidden />
							</button>
							<span className="ml-1 text-sm tabular-nums text-brand-text-muted">
								{current + 1} / {total}
							</span>
						</div>
					)}
				</div>
			</Container>
		</section>
	);
}
