import { useMemo, useState, useEffect } from "react";
import { Container } from "@/components/Container";
import SectionHeading from "@/components/SectionHeading";
import {
	Carousel,
	CarouselContent,
	CarouselItem,
	CarouselNext,
	CarouselPrevious,
	type CarouselApi,
} from "@/components/ui/carousel";
import { getUpcomingHolyDays, type HolyDay } from "@/lib/holy-days";

function formatEventDate(date: Date) {
	const day = date.getDate();
	const month = date.toLocaleDateString("id-ID", { month: "short" });
	const year = date.getFullYear();
	return { day, month, year };
}

interface EventCardProps {
	event: HolyDay;
}

function EventCard({ event }: EventCardProps) {
	const { day, month, year } = formatEventDate(event.date);

	return (
		<div className="flex h-full min-h-[7.5rem] flex-col rounded-lg border border-brand-surface-muted bg-brand-surface p-5 shadow-[0_10px_30px_-10px_rgba(120,0,0,0.08)] transition-shadow duration-300 hover:shadow-elegant">
			<div className="flex items-start gap-4">
				<div className="flex h-20 w-16 flex-shrink-0 flex-col items-center justify-center rounded-lg border border-brand-accent/15 border-l-2 border-l-brand-saffron bg-brand-surface-muted/80">
					<span className="text-2xl font-bold leading-none text-brand-text">{day}</span>
					<span className="text-xs font-semibold text-brand-text-muted">{month}</span>
					<span className="text-xs font-medium text-brand-text-muted/80">{year}</span>
				</div>

				<div className="min-w-0 flex-1">
					<h3 className="line-clamp-2 font-display text-lg font-semibold leading-tight text-brand-text">
						{event.name}
					</h3>
					<p className="mt-1 line-clamp-2 text-sm text-brand-text-muted">
						{event.description}
					</p>
				</div>
			</div>
		</div>
	);
}

export function UpcomingEventsSection() {
	const [api, setApi] = useState<CarouselApi>();
	const [current, setCurrent] = useState(0);
	const [count, setCount] = useState(1);

	const upcomingEvents = useMemo(() => getUpcomingHolyDays(12), []);

	useEffect(() => {
		if (!api) return;

		const syncCarouselState = () => {
			setCount(api.scrollSnapList().length);
			setCurrent(api.selectedScrollSnap());
		};

		syncCarouselState();
		api.on("select", syncCarouselState);
		api.on("reInit", syncCarouselState);

		return () => {
			api.off("select", syncCarouselState);
			api.off("reInit", syncCarouselState);
		};
	}, [api]);

	if (upcomingEvents.length === 0) return null;

	return (
		<section
			id="events"
			className="scroll-mt-20 bg-brand-background py-16 md:py-24"
			aria-labelledby="events-heading"
		>
			<Container>
				<div className="mb-10 md:mb-12">
					<SectionHeading id="events-heading" as="h2" center>
						Agenda & Upacara Terdekat
					</SectionHeading>
				</div>

				<div className="min-h-[9.5rem]">
					<Carousel
						setApi={setApi}
						opts={{
							align: "start",
							loop: false,
							containScroll: "trimSnaps",
						}}
						className="w-full"
					>
						<CarouselContent>
							{upcomingEvents.map((event) => (
								<CarouselItem
									key={`${event.name}-${event.date.toISOString()}`}
									className="basis-full pl-4 sm:basis-1/2 lg:basis-1/3"
								>
									<EventCard event={event} />
								</CarouselItem>
							))}
						</CarouselContent>
						<CarouselPrevious className="hidden border-brand-accent/30 bg-brand-surface text-brand-text hover:bg-brand-surface-muted md:flex -left-4 lg:-left-12" />
						<CarouselNext className="hidden border-brand-accent/30 bg-brand-surface text-brand-text hover:bg-brand-surface-muted md:flex -right-4 lg:-right-12" />
					</Carousel>
				</div>

				<div
					className="mt-6 flex min-h-10 justify-center"
					aria-live="polite"
					aria-hidden={count <= 1}
				>
					{count > 1 && (
						<div
							className="flex w-full max-w-xs items-center gap-1.5 sm:max-w-sm"
							role="tablist"
							aria-label="Posisi carousel"
						>
							{Array.from({ length: count }).map((_, index) => {
								const isActive = index === current;

								return (
									<button
										key={index}
										type="button"
										role="tab"
										aria-selected={isActive}
										aria-label={`Ke halaman ${index + 1} dari ${count}`}
										onClick={() => api?.scrollTo(index)}
										className="group flex-1 py-2"
									>
										<span
											className={`block h-1 rounded-full transition-all duration-300 ${
												isActive
													? "bg-brand-accent"
													: "bg-brand-accent/25 group-hover:bg-brand-accent/45"
											}`}
										/>
									</button>
								);
							})}
						</div>
					)}
				</div>
			</Container>
		</section>
	);
}