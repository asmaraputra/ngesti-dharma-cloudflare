import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, ChevronLeft, ChevronRight, MapPin, Pause, Play } from "lucide-react";
import { Container } from "@/components/Container";
import { Button } from "@/components/ui/button";
import {
	HERO_IMAGE_URL,
	HERO_LCP_HEIGHT,
	HERO_LCP_WIDTH,
} from "@/components/home/constants";
import { api } from "@/lib/api-client";
import {
	HERO_SRCSET_WIDTHS,
	getOptimizedImageProps,
} from "@/lib/image-transform";
import { queryKeys } from "@/lib/query-keys";
import { scrollToElementId } from "@/lib/smooth-scroll";

const INTERVAL_MS = 5000;
const FADE_MS = 1000;

interface HeroBackgroundSlide {
	src: string;
	alt: string;
}

const FALLBACK_SLIDES: HeroBackgroundSlide[] = [
	{
		src: HERO_IMAGE_URL,
		alt: "Pemandangan Pura Ngesti Dharma Sumberjo, Banyuwangi",
	},
	{
		src: "https://ngestidharma.web.id/body/hero-bgn/Sunrise-NgestiDharma.webp",
		alt: "Suasana matahari terbit di Pura Ngesti Dharma Sumberjo",
	},
	{
		src: "https://ngestidharma.web.id/body/hero-bgn/sunrise2-ngestidharma.avif",
		alt: "Cahaya pagi di halaman Pura Ngesti Dharma",
	},
];

export function HomeHeroSection() {
	const sectionRef = useRef<HTMLElement>(null);
	// Default true so first paint rotates before IO fires (and tests without IO callback).
	const [isInView, setIsInView] = useState(true);

	const { data } = useQuery({
		queryKey: queryKeys.hero.backgrounds,
		queryFn: () => api<HeroBackgroundSlide[]>("/api/v1/hero-backgrounds"),
		staleTime: 5 * 60 * 1000,
		placeholderData: FALLBACK_SLIDES,
	});

	const slides = useMemo(
		() => {
			const uniqueSlides = new Map<string, HeroBackgroundSlide>();
			for (const slide of [...(data ?? []), ...FALLBACK_SLIDES]) {
				if (!uniqueSlides.has(slide.src)) uniqueSlides.set(slide.src, slide);
			}
			return Array.from(uniqueSlides.values()).slice(0, 3);
		},
		[data],
	);
	const slideKey = slides.map((slide) => slide.src).join("|");
	const slideCount = slides.length;
	const [index, setIndex] = useState(0);
	const [isPaused, setIsPaused] = useState(false);
	const [manualStep, setManualStep] = useState(0);

	useEffect(() => {
		setIndex(0);
	}, [slideKey]);

	useEffect(() => {
		const el = sectionRef.current;
		if (!el) return;

		const observer = new IntersectionObserver(
			([entry]) => {
				setIsInView(entry?.isIntersecting ?? false);
			},
			{ threshold: 0 },
		);
		observer.observe(el);
		return () => observer.disconnect();
	}, []);

	useEffect(() => {
		if (slideCount <= 1 || !isInView || isPaused) return;

		const timer = window.setInterval(() => {
			if (document.visibilityState === "hidden") return;
			setIndex((current) => (current + 1) % slideCount);
		}, INTERVAL_MS);

		return () => window.clearInterval(timer);
	}, [slideCount, slideKey, isInView, isPaused, manualStep]);

	const stepSlide = (delta: number) => {
		if (slideCount <= 1) return;
		setIndex((current) => (current + delta + slideCount) % slideCount);
		setManualStep((value) => value + 1);
	};

	const activeCaption = slides[index]?.alt || "Dokumentasi Pura Ngesti Dharma.";

	return (
		<section
			ref={sectionRef}
			id="hero"
			className="overflow-hidden bg-brand-hero py-6 text-brand-text md:py-14 lg:py-16"
			aria-label="Bagian utama"
		>
			<Container className="grid items-center gap-5 md:gap-8 lg:grid-cols-2 lg:gap-12">
				<div className="contents md:block md:max-w-xl">
					<div className="order-1 max-w-xl md:order-none">
						<p className="mb-3 inline-flex items-center gap-2.5 text-sm font-semibold text-brand-primary md:mb-4">
							<span className="h-0.5 w-6 rounded-full bg-brand-highlight" aria-hidden="true" />
							Ruang suci, hati yang harmonis
						</p>
						<h1 className="animate-hero-enter font-display text-[clamp(1.5rem,7vw,2rem)] font-bold leading-[1.22] tracking-tight motion-reduce:animate-none md:text-5xl">
							Pura Ngesti Dharma
						</h1>
						<p className="mt-3 text-base font-semibold leading-snug text-brand-primary md:mt-4 md:text-2xl">
							Keheningan Dalam Dharma
						</p>
						<p className="mt-4 max-w-lg text-sm leading-relaxed text-brand-text-muted md:mt-5 md:text-base md:leading-relaxed">
							Tempat suci umat Hindu di Sumberjo, Banyuwangi. Menyatu dengan semesta,
							merawat keseimbangan batin, untuk kontemplasi, persembahyangan, dan
							pemahaman spiritual yang mendalam.
						</p>
					</div>
					<div className="order-3 max-w-xl md:order-none md:mt-7">
						<div className="flex flex-wrap gap-2.5 sm:gap-3">
							<Button type="button" size="lg" className="max-md:h-11 max-md:min-h-11 max-md:flex-1 max-md:min-w-[9.5rem] max-md:px-4 max-md:text-[13px]" onClick={() => scrollToElementId("events")}>
								Agenda &amp; Upacara <ArrowUpRight aria-hidden="true" />
							</Button>
							<Button type="button" size="lg" variant="outline" className="max-md:h-11 max-md:min-h-11 max-md:flex-1 max-md:min-w-[9.5rem] max-md:px-4 max-md:text-[13px]" onClick={() => scrollToElementId("location")}>
								Lokasi Kami <ArrowUpRight aria-hidden="true" />
							</Button>
						</div>
						<p className="mt-4 flex items-center gap-2 text-xs text-brand-text-muted md:mt-6">
							<MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
							Sumberjo, Jambewangi · Banyuwangi
						</p>
					</div>
				</div>
				<figure className="order-2 min-w-0 md:order-none">
					<div className="image-edge relative aspect-[3/2] w-full overflow-hidden rounded-lg bg-brand-surface-muted max-md:max-h-[clamp(9rem,30svh,15rem)]">
						{slides.map((slide, slideIndex) => {
							const { src, srcSet } = getOptimizedImageProps(slide.src, {
								defaultWidth: HERO_LCP_WIDTH,
								width: HERO_LCP_WIDTH,
								height: HERO_LCP_HEIGHT,
								quality: 75,
								fit: "cover",
								coverRefWidth: HERO_LCP_WIDTH,
								srcsetWidths: HERO_SRCSET_WIDTHS,
							});
							return (
								<img
									key={slide.src}
									src={src}
									srcSet={srcSet || undefined}
									sizes={srcSet ? "(min-width: 1024px) 50vw, 100vw" : undefined}
									alt={slide.alt}
									aria-hidden={slideIndex !== index}
									width={HERO_LCP_WIDTH}
									height={HERO_LCP_HEIGHT}
									loading="eager"
									decoding={slideIndex === 0 ? "sync" : "async"}
									{...(slideIndex === 0
										? { fetchpriority: "high" }
										: { fetchpriority: "low" })}
									className={`absolute inset-0 h-full w-full object-cover transition-opacity ease-in-out ${slideIndex === index ? "opacity-100" : "opacity-0"}`}
									style={{ transitionDuration: `${FADE_MS}ms` }}
								/>
							);
						})}
					</div>
					<figcaption className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-brand-text-muted md:gap-4">
						<span className="min-w-0 flex-1 truncate">{activeCaption}</span>
						{slideCount > 1 && (
							<div className="flex shrink-0 items-center gap-1" role="group" aria-label="Kontrol foto utama">
								<button
									type="button"
									onClick={() => stepSlide(-1)}
									aria-label="Foto sebelumnya"
									className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-brand-border bg-brand-surface text-brand-primary transition-colors hover:bg-brand-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
								>
									<ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
								</button>
								<span className="min-w-12 text-center tabular-nums">
									{String(index + 1).padStart(2, "0")} / {String(slideCount).padStart(2, "0")}
								</span>
								<button
									type="button"
									onClick={() => stepSlide(1)}
									aria-label="Foto berikutnya"
									className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-brand-border bg-brand-surface text-brand-primary transition-colors hover:bg-brand-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
								>
									<ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
								</button>
								<button
									type="button"
									onClick={() => setIsPaused((paused) => !paused)}
									aria-pressed={isPaused}
									aria-label={isPaused ? "Lanjutkan tayangan foto" : "Jeda tayangan foto"}
									className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-full border border-brand-border bg-brand-surface text-brand-primary transition-colors hover:bg-brand-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
								>
									{isPaused ? (
										<Play className="h-3.5 w-3.5" aria-hidden="true" />
									) : (
										<Pause className="h-3.5 w-3.5" aria-hidden="true" />
									)}
								</button>
							</div>
						)}
					</figcaption>
				</figure>
			</Container>
		</section>
	);
}
