import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarPlus, Check, ChevronLeft, ChevronRight } from "lucide-react";
import { Container } from "@/components/Container";
import {
	Carousel,
	CarouselContent,
	CarouselItem,
	type CarouselApi,
} from "@/components/ui/carousel";
import { downloadHolyDayIcs } from "@/lib/calendar-ics";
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
	const [downloadedKey, setDownloadedKey] = useState<string | null>(null);
	const resetTimerRef = useRef<number | null>(null);

	useEffect(() => {
		return () => {
			if (resetTimerRef.current !== null) {
				window.clearTimeout(resetTimerRef.current);
			}
		};
	}, []);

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
	const activeEventId = eventKey(activeEvent);
	const isDownloaded = downloadedKey === activeEventId;

	const handleAddToCalendar = () => {
		downloadHolyDayIcs(activeEvent);
		setDownloadedKey(activeEventId);
		if (resetTimerRef.current !== null) {
			window.clearTimeout(resetTimerRef.current);
		}
		resetTimerRef.current = window.setTimeout(() => {
			setDownloadedKey(null);
			resetTimerRef.current = null;
		}, 2000);
	};

	return (
		<section
			id="events"
			className="scroll-mt-20 border-b border-brand-border bg-brand-background py-6"
			aria-label="Agenda hari suci"
		>
			<Container className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-center lg:gap-8">
				<div className="order-1 min-w-0 md:order-2">
					<div className="md:border-t md:border-brand-border/70 md:pt-3 lg:border-0 lg:pt-0">
						<div ref={trackRef} className="relative">
							<div
								className={cn("pointer-events-none absolute inset-0 z-0 overflow-hidden transition-opacity duration-150", railsReady ? "opacity-100" : "opacity-0")}
								aria-hidden
							>
								<div ref={baseLineRef} className="absolute h-px bg-brand-accent/25" style={{ transform: "translateY(-50%)", opacity: 0 }} />
								<div ref={progressLineRef} className="absolute h-0.5 rounded-l-full bg-brand-primary" style={{ transform: "translateY(-50%)", opacity: 0 }} />
								<div ref={tipCapRef} className="absolute h-2 w-2 rounded-full bg-brand-primary" style={{ transform: "translate(-50%, -50%)", opacity: 0 }} />
							</div>
							<Carousel
								setApi={setApi}
								opts={{ align: "center", loop: false, containScroll: false, dragFree: false, skipSnaps: false, watchDrag: true }}
								className="relative z-[1] w-full"
								aria-label="Timeline hari suci"
							>
								<CarouselContent className="-ml-0">
									{upcomingEvents.map((event, index) => (
										<CarouselItem key={eventKey(event)} className="basis-[42%] pl-0 sm:basis-[32%] md:basis-[28%] lg:basis-[30%] xl:basis-1/4">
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
					</div>

					{total > 1 && (
						<div className="mt-1 hidden flex-wrap justify-center sm:flex" role="group" aria-label="Navigasi hari suci">
							{upcomingEvents.map((event, index) => (
								<button
									key={eventKey(event)}
									type="button"
									aria-label={`Ke ${event.name}`}
									aria-current={index === current ? "true" : undefined}
									onClick={() => api?.scrollTo(index)}
									className="dot-indicator group flex h-11 w-11 items-center justify-center"
								>
									<span className={cn("block h-1 rounded-full transition-[width,background-color] duration-300 ease-smooth", index === current ? "w-4 bg-brand-primary" : "w-1 bg-brand-primary/30 group-hover:bg-brand-primary/50")} />
								</button>
							))}
						</div>
					)}
				</div>

				<div className="order-2 flex min-w-0 flex-col gap-4 max-md:border-t max-md:border-brand-border/70 max-md:pt-3 md:order-1">
					<div aria-live="polite" aria-atomic="true" className="min-w-0">
						<div key={detailKey} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 animate-detail-swap motion-reduce:animate-none sm:gap-6">
							<div className="border-r border-brand-border pr-4 text-center sm:pr-6" aria-hidden="true">
								<p className="text-[10px] font-medium uppercase tracking-widest text-brand-primary">{activeMeta.month}</p>
								<p className="text-4xl font-bold leading-tight tabular-nums text-brand-text">{activeMeta.day}</p>
								<p className="text-[10px] tabular-nums text-brand-text-muted">{activeMeta.year}</p>
							</div>
							<div className="min-w-0">
								<p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-brand-primary">
									{statusLabel(activeDays, current === 0)}
								</p>
								<h3 className="font-display text-xl font-bold leading-tight text-brand-text">{activeEvent.name}</h3>
								<p className="mt-1 text-sm leading-relaxed text-brand-text-muted">{activeEvent.description}</p>
								<span className="sr-only">{activeMeta.full}</span>
							</div>
						</div>
					</div>

					<div className="flex flex-wrap items-center gap-2">
						{total > 1 && (
							<>
								<button
									type="button"
									onClick={() => api?.scrollPrev()}
									disabled={current === 0}
									aria-label="Hari suci sebelumnya"
									className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-brand-border text-brand-primary transition-[background-color,transform] hover:bg-brand-tint active:scale-[0.96] disabled:pointer-events-none disabled:opacity-40"
								>
									<ChevronLeft className="h-4 w-4" aria-hidden />
								</button>
								<button
									type="button"
									onClick={() => api?.scrollNext()}
									disabled={current >= total - 1}
									aria-label="Hari suci berikutnya"
									className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-brand-border text-brand-primary transition-[background-color,transform] hover:bg-brand-tint active:scale-[0.96] disabled:pointer-events-none disabled:opacity-40"
								>
									<ChevronRight className="h-4 w-4" aria-hidden />
								</button>
								<span className="min-w-10 text-center text-xs tabular-nums text-brand-text-muted">{current + 1} / {total}</span>
							</>
						)}
						<button
							type="button"
							onClick={handleAddToCalendar}
							aria-label={`Simpan ${activeEvent.name} ke kalender`}
							className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-brand-border bg-brand-surface px-3.5 text-xs font-semibold text-brand-primary transition-[background-color,border-color,transform] duration-200 ease-smooth hover:border-brand-primary/40 hover:bg-brand-tint active:scale-[0.96]"
						>
							{isDownloaded ? (
								<Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
							) : (
								<CalendarPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
							)}
							<span>{isDownloaded ? "Diunduh (.ics)" : "Simpan ke kalender"}</span>
						</button>
					</div>
				</div>
			</Container>
		</section>
	);
}
