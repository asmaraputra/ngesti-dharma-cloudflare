import {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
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

function formatEventDate(date: Date) {
	const day = date.getDate();
	const month = date.toLocaleDateString("id-ID", { month: "short" });
	const year = date.getFullYear();
	const full = date.toLocaleDateString("id-ID", {
		weekday: "long",
		day: "numeric",
		month: "long",
		year: "numeric",
	});
	return { day, month, year, full };
}

function daysUntil(date: Date): number {
	const today = new Date();
	today.setHours(0, 0, 0, 0);
	const target = new Date(date);
	target.setHours(0, 0, 0, 0);
	return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

function statusLabel(days: number, isNext: boolean): string {
	if (days === 0) return "Hari ini";
	if (isNext) return "Berikutnya";
	if (days === 1) return "Besok";
	return `${days} hari lagi`;
}

function eventKey(event: HolyDay) {
	return `${event.name}-${event.date.getFullYear()}-${event.date.getMonth()}-${event.date.getDate()}`;
}

/** Map Embla scrollProgress (0–1) to a float snap index using snap positions. */
function scrollProgressToIndex(
	scrollProgress: number,
	snapList: number[],
): number {
	const n = snapList.length;
	if (n <= 1) return 0;
	const p = Math.min(1, Math.max(0, scrollProgress));
	if (p <= snapList[0]!) return 0;
	if (p >= snapList[n - 1]!) return n - 1;
	for (let i = 0; i < n - 1; i++) {
		const a = snapList[i]!;
		const b = snapList[i + 1]!;
		if (p >= a && p <= b) {
			const span = b - a;
			return i + (span <= 0 ? 0 : (p - a) / span);
		}
	}
	return n - 1;
}

interface TimelineNodeProps {
	event: HolyDay;
	index: number;
	isActive: boolean;
	isPast: boolean;
	onSelect: () => void;
	dotRef: (el: HTMLSpanElement | null) => void;
}

function TimelineNode({
	event,
	index,
	isActive,
	isPast,
	onSelect,
	dotRef,
}: TimelineNodeProps) {
	const { day, month } = formatEventDate(event.date);
	const days = daysUntil(event.date);
	const chip = statusLabel(days, index === 0);

	return (
		<button
			type="button"
			onClick={onSelect}
			aria-current={isActive ? "true" : undefined}
			aria-label={`${event.name}, ${formatEventDate(event.date).full}`}
			className={cn(
				"group relative flex w-full flex-col items-center gap-3 rounded-2xl px-1 py-3 text-center sm:px-2",
				"min-h-touch outline-none transition-[transform,opacity,color] duration-300 ease-out",
				"focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2 focus-visible:ring-offset-brand-background",
				isActive ? "scale-100 opacity-100" : "scale-[0.96] opacity-70 hover:opacity-90",
			)}
		>
			<span
				className={cn(
					"inline-flex min-h-7 items-center rounded-full px-2.5 py-0.5 text-2xs font-semibold uppercase tracking-wider transition-colors duration-300",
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
						"absolute inset-0 rounded-full transition-all duration-300 ease-out",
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
						"font-display font-bold tracking-tighter transition-all duration-300 ease-out",
						isActive
							? "text-3xl text-brand-saffron"
							: "text-2xl text-brand-text-muted",
					)}
				>
					{day}
				</span>
				<span
					className={cn(
						"text-xs font-semibold uppercase tracking-wider transition-colors duration-300",
						isActive ? "text-brand-text" : "text-brand-text-muted",
					)}
				>
					{month}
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
					"h-1 w-10 rounded-full bg-brand-primary transition-all duration-300 ease-out",
					isActive ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0",
				)}
				aria-hidden
			/>
		</button>
	);
}

export function UpcomingEventsSection() {
	const [api, setApi] = useState<CarouselApi>();
	const [current, setCurrent] = useState(0);
	/** Discrete highlight while dragging (rounded float index). */
	const [visualActive, setVisualActive] = useState(0);
	const [detailKey, setDetailKey] = useState(0);
	/** Gate first paint of rails (metrics applied imperatively after). */
	const [railsReady, setRailsReady] = useState(false);

	const trackRef = useRef<HTMLDivElement>(null);
	const baseLineRef = useRef<HTMLDivElement>(null);
	const progressLineRef = useRef<HTMLDivElement>(null);
	const tipCapRef = useRef<HTMLDivElement>(null);
	const dotRefs = useRef<(HTMLSpanElement | null)[]>([]);
	const visualActiveRef = useRef(0);
	const totalRef = useRef(0);
	const rafRef = useRef(0);
	const trackingRafRef = useRef(0);
	const isPointerDownRef = useRef(false);

	const upcomingEvents = useMemo(() => getUpcomingHolyDays(12), []);
	const activeEvent = upcomingEvents[current] ?? upcomingEvents[0];
	const total = upcomingEvents.length;
	totalRef.current = total;

	/**
	 * Read live dot centers + write rail styles directly (no CSS transition, no setState).
	 * Returns float snap index for optional visual-active updates.
	 */
	const syncRails = useCallback((embla: NonNullable<CarouselApi>): number => {
		const track = trackRef.current;
		const n = totalRef.current;
		if (!track || n <= 0) return 0;

		const trackRect = track.getBoundingClientRect();
		if (trackRect.width <= 0) return embla.selectedScrollSnap();

		const centerOf = (i: number) => {
			const dot = dotRefs.current[i];
			if (!dot) return null;
			const r = dot.getBoundingClientRect();
			return {
				x: r.left + r.width / 2 - trackRect.left,
				y: r.top + r.height / 2 - trackRect.top,
			};
		};

		const first = centerOf(0);
		const last = centerOf(n - 1);
		if (!first || !last) return embla.selectedScrollSnap();

		const snaps = embla.scrollSnapList();
		const floatIdx =
			snaps.length <= 1
				? embla.selectedScrollSnap()
				: scrollProgressToIndex(embla.scrollProgress(), snaps);

		const i0 = Math.min(n - 1, Math.max(0, Math.floor(floatIdx)));
		const i1 = Math.min(n - 1, Math.max(0, Math.ceil(floatIdx)));
		const t = floatIdx - Math.floor(floatIdx);
		const c0 = centerOf(i0);
		const c1 = centerOf(i1);
		if (!c0) return floatIdx;

		const endX =
			i0 === i1 || !c1
				? c0.x
				: c0.x + (c1.x - c0.x) * Math.min(1, Math.max(0, t));
		const endY =
			i0 === i1 || !c1
				? c0.y
				: c0.y + (c1.y - c0.y) * Math.min(1, Math.max(0, t));

		const startX = first.x;
		const baseWidth = Math.max(0, last.x - first.x);
		const progressWidth = Math.max(0, endX - startX);

		const base = baseLineRef.current;
		const progress = progressLineRef.current;
		const cap = tipCapRef.current;

		if (base) {
			base.style.left = `${startX}px`;
			base.style.top = `${endY}px`;
			base.style.width = `${baseWidth}px`;
			base.style.opacity = baseWidth > 0 ? "1" : "0";
		}
		if (progress) {
			progress.style.left = `${startX}px`;
			progress.style.top = `${endY}px`;
			progress.style.width = `${progressWidth}px`;
			progress.style.opacity = n > 1 ? "1" : "0";
		}
		if (cap) {
			cap.style.left = `${endX}px`;
			cap.style.top = `${endY}px`;
			cap.style.opacity = n > 1 ? "1" : "0";
		}

		return floatIdx;
	}, []);

	const scheduleSync = useCallback(
		(embla: NonNullable<CarouselApi>) => {
			cancelAnimationFrame(rafRef.current);
			rafRef.current = requestAnimationFrame(() => {
				const floatIdx = syncRails(embla);
				const rounded = Math.round(floatIdx);
				if (rounded !== visualActiveRef.current) {
					visualActiveRef.current = rounded;
					setVisualActive(rounded);
				}
			});
		},
		[syncRails],
	);

	/** Continuous rAF while finger is down so we never miss frames between scroll events. */
	const startPointerTracking = useCallback(
		(embla: NonNullable<CarouselApi>) => {
			isPointerDownRef.current = true;
			cancelAnimationFrame(trackingRafRef.current);

			const tick = () => {
				if (!isPointerDownRef.current) return;
				const floatIdx = syncRails(embla);
				const rounded = Math.round(floatIdx);
				if (rounded !== visualActiveRef.current) {
					visualActiveRef.current = rounded;
					setVisualActive(rounded);
				}
				trackingRafRef.current = requestAnimationFrame(tick);
			};

			trackingRafRef.current = requestAnimationFrame(tick);
		},
		[syncRails],
	);

	const stopPointerTracking = useCallback(() => {
		isPointerDownRef.current = false;
		cancelAnimationFrame(trackingRafRef.current);
	}, []);

	useEffect(() => {
		if (!api) return;

		const onScroll = () => {
			// Covers drag + animated scrollTo (chevron / dots / click)
			scheduleSync(api);
		};

		const onSelect = () => {
			// Snap index crossed: update detail only after settle feels better,
			// but select is fine for discrete current during free scroll.
			scheduleSync(api);
		};

		const onSettle = () => {
			stopPointerTracking();
			const selected = api.selectedScrollSnap();
			setCurrent((prev) => {
				if (prev !== selected) setDetailKey((k) => k + 1);
				return selected;
			});
			visualActiveRef.current = selected;
			setVisualActive(selected);
			// Layout after snap transform fully applied
			requestAnimationFrame(() => {
				syncRails(api);
				setRailsReady(true);
			});
		};

		const onPointerDown = () => {
			startPointerTracking(api);
		};

		const onPointerUp = () => {
			// Keep rAF until settle so deceleration still tracks
			// (stop on settle). Soft stop if settle never fires:
			window.setTimeout(() => {
				if (!isPointerDownRef.current) return;
				// pointer already up; leave tracking until settle
			}, 0);
		};

		const onReInit = () => {
			const selected = api.selectedScrollSnap();
			setCurrent(selected);
			visualActiveRef.current = selected;
			setVisualActive(selected);
			requestAnimationFrame(() => {
				syncRails(api);
				setRailsReady(true);
			});
		};

		onReInit();
		api.on("scroll", onScroll);
		api.on("select", onSelect);
		api.on("settle", onSettle);
		api.on("reInit", onReInit);
		api.on("pointerDown", onPointerDown);
		api.on("pointerUp", onPointerUp);

		return () => {
			api.off("scroll", onScroll);
			api.off("select", onSelect);
			api.off("settle", onSettle);
			api.off("reInit", onReInit);
			api.off("pointerDown", onPointerDown);
			api.off("pointerUp", onPointerUp);
			cancelAnimationFrame(rafRef.current);
			cancelAnimationFrame(trackingRafRef.current);
			isPointerDownRef.current = false;
		};
	}, [api, scheduleSync, startPointerTracking, stopPointerTracking, syncRails]);

	useEffect(() => {
		const track = trackRef.current;
		if (!track || !api) return;

		const remeasure = () => scheduleSync(api);
		const ro = new ResizeObserver(remeasure);
		ro.observe(track);
		window.addEventListener("resize", remeasure);
		return () => {
			ro.disconnect();
			window.removeEventListener("resize", remeasure);
		};
	}, [api, scheduleSync, total]);

	// Remeasure when event list / dots mount
	useEffect(() => {
		if (!api) return;
		const id = requestAnimationFrame(() => {
			syncRails(api);
			setRailsReady(true);
		});
		return () => cancelAnimationFrame(id);
	}, [api, total, upcomingEvents, syncRails]);

	const setDotRef = useCallback(
		(index: number) => (el: HTMLSpanElement | null) => {
			dotRefs.current[index] = el;
		},
		[],
	);

	if (upcomingEvents.length === 0 || !activeEvent) return null;

	const activeMeta = formatEventDate(activeEvent.date);
	const activeDays = daysUntil(activeEvent.date);

	return (
		<section
			id="events"
			className="scroll-mt-20 bg-brand-background py-16 md:py-24"
			aria-labelledby="events-heading"
		>
			<Container>
				<div className="relative grid gap-10 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.55fr)] lg:gap-14 xl:gap-16">
					<div className="relative z-[1] flex flex-col">
						<p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-brand-accent">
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

						<div
							key={detailKey}
							className="mt-8 animate-fade-in-up motion-reduce:animate-none rounded-3xl border border-brand-accent/15 bg-brand-surface p-6 shadow-soft md:p-7"
							aria-live="polite"
						>
							<div className="mb-3 flex flex-wrap items-center gap-2">
								<span className="rounded-full bg-brand-primary/10 px-3 py-1 text-2xs font-bold uppercase tracking-wider text-brand-primary">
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

						{total > 1 && (
							<div className="mt-6 flex items-center gap-3">
								<button
									type="button"
									onClick={() => api?.scrollPrev()}
									disabled={current === 0}
									aria-label="Hari suci sebelumnya"
									className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-brand-accent/30 bg-brand-surface text-brand-text transition-colors hover:bg-brand-surface-muted disabled:pointer-events-none disabled:opacity-40"
								>
									<ChevronLeft className="h-5 w-5" aria-hidden />
								</button>
								<button
									type="button"
									onClick={() => api?.scrollNext()}
									disabled={current >= total - 1}
									aria-label="Hari suci berikutnya"
									className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-brand-accent/30 bg-brand-surface text-brand-text transition-colors hover:bg-brand-surface-muted disabled:pointer-events-none disabled:opacity-40"
								>
									<ChevronRight className="h-5 w-5" aria-hidden />
								</button>
								<span className="ml-1 text-sm tabular-nums text-brand-text-muted">
									{current + 1} / {total}
								</span>
							</div>
						)}
					</div>

					<div className="relative min-w-0">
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
							{/* Rails: styles written imperatively in syncRails (no CSS transition) */}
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
												/>
											</div>
										</CarouselItem>
									))}
								</CarouselContent>
							</Carousel>
						</div>

						{total > 1 && (
							<div
								className="mt-6 flex justify-center gap-1.5"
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
													"block h-1.5 rounded-full transition-all duration-300 ease-out",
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
				</div>
			</Container>
		</section>
	);
}
