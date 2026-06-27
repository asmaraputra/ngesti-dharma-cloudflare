import { useMemo, useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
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
import { fadeUp, entranceTransition } from "@/lib/motion";
import { getUpcomingHolyDays, type HolyDay } from "@/lib/holy-days";

const fadeInTransition = entranceTransition;
const fadeInProps = fadeUp;

function formatEventDate(date: Date) {
	const day = date.getDate();
	const month = date.toLocaleDateString("id-ID", { month: "short" });
	const year = date.getFullYear();
	return { day, month, year };
}

interface EventCardProps {
	event: HolyDay;
	index: number;
}

function EventCard({ event, index }: EventCardProps) {
	const { day, month, year } = formatEventDate(event.date);

	return (
		<motion.div
			{...fadeInProps}
			transition={{ ...fadeInTransition, delay: index * 0.1 }}
			className="flex h-full flex-col rounded-xl border border-brand-accent/20 bg-brand-surface p-5 shadow-soft transition-shadow duration-300 hover:shadow-elegant"
		>
			<div className="flex items-start gap-4">
				<div className="flex h-20 w-16 flex-shrink-0 flex-col items-center justify-center rounded-lg border-l-2 border-l-brand-saffron bg-brand-deep text-white">
					<span className="text-2xl font-bold leading-none">{day}</span>
					<span className="text-xs font-semibold text-white/90">{month}</span>
					<span className="text-xs font-medium text-white/70">{year}</span>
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

			<div className="mt-auto border-t border-brand-accent/10 pt-4">
				<Button
					asChild
					variant="outline"
					size="sm"
					className="w-full border-brand-accent text-brand-accent hover:bg-brand-accent hover:text-brand-text"
				>
					<Link to="/about">Lihat Jadwal</Link>
				</Button>
			</div>
		</motion.div>
	);
}

export function UpcomingEventsSection() {
	const [api, setApi] = useState<CarouselApi>();
	const [current, setCurrent] = useState(0);
	const [count, setCount] = useState(0);

	const upcomingEvents = useMemo(() => getUpcomingHolyDays(9), []);

	useEffect(() => {
		if (!api) return;

		setCount(api.scrollSnapList().length);
		setCurrent(api.selectedScrollSnap());

		api.on("select", () => {
			setCurrent(api.selectedScrollSnap());
		});
	}, [api]);

	if (upcomingEvents.length === 0) return null;

	return (
		<section
			className="py-16 md:py-24 bg-brand-deep text-brand-background"
			aria-labelledby="events-heading"
		>
			<Container>
				<motion.div
					{...fadeInProps}
					transition={fadeInTransition}
					className="mb-10 md:mb-12 max-w-2xl"
				>
					<SectionHeading
						id="events-heading"
						as="h2"
						decorated={false}
						className="text-brand-background"
					>
						Agenda & Upacara Terdekat
					</SectionHeading>
					<p className="text-lg text-brand-background/80 leading-relaxed">
						Jadwal kegiatan dan upacara yang akan datang di Pura Ngesti Dharma.
					</p>
				</motion.div>

				<Carousel
					setApi={setApi}
					opts={{
						align: "start",
						loop: upcomingEvents.length > 3,
					}}
					className="w-full"
				>
					<CarouselContent className="-ml-4">
						{upcomingEvents.map((event, index) => (
							<CarouselItem
								key={`${event.name}-${event.date.toISOString()}`}
								className="basis-full pl-4 sm:basis-1/2 lg:basis-1/3"
							>
								<EventCard event={event} index={index} />
							</CarouselItem>
						))}
					</CarouselContent>
					<CarouselPrevious className="hidden border-brand-accent/30 bg-brand-surface text-brand-text hover:bg-brand-surface-muted md:flex -left-4 lg:-left-12" />
					<CarouselNext className="hidden border-brand-accent/30 bg-brand-surface text-brand-text hover:bg-brand-surface-muted md:flex -right-4 lg:-right-12" />
				</Carousel>

				{count > 1 && (
					<div className="mt-6 flex items-center justify-center gap-1.5">
						{Array.from({ length: count }).map((_, index) => {
							const isActive = index === current;

							return (
								<button
									key={index}
									type="button"
									onClick={() => api?.scrollTo(index)}
									className={`rounded-full transition-all duration-300 ${
										isActive
											? "h-1.5 w-4 bg-brand-accent md:h-2 md:w-6"
											: "h-1.5 w-1.5 bg-brand-background/30 hover:bg-brand-background/50 md:h-2 md:w-2"
									}`}
									aria-label={`Ke slide ${index + 1}`}
								/>
							);
						})}
					</div>
				)}
			</Container>
		</section>
	);
}