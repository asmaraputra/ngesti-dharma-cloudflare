import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, MapPin } from "lucide-react";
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
	HERO_IMAGE_URL,
	"https://ngestidharma.web.id/body/hero-bgn/Sunrise-NgestiDharma.webp",
	"https://ngestidharma.web.id/body/hero-bgn/sunrise2-ngestidharma.avif",
].map((src) => ({
	src,
	alt: "Pemandangan Pura Ngesti Dharma Sumberjo, Banyuwangi",
}));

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
		if (slideCount <= 1 || !isInView) return;

		const timer = window.setInterval(() => {
			if (document.visibilityState === "hidden") return;
			setIndex((current) => (current + 1) % slideCount);
		}, INTERVAL_MS);

		return () => window.clearInterval(timer);
	}, [slideCount, slideKey, isInView]);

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
						<p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-brand-primary md:mb-5">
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
						<div className="grid grid-cols-2 gap-3 md:flex">
							<Button type="button" size="lg" className="max-md:h-11 max-md:min-h-11 max-md:gap-1 max-md:px-2 max-md:text-xs max-md:[&_svg]:size-3" onClick={() => scrollToElementId("events")}>
								Agenda &amp; Upacara <ArrowUpRight aria-hidden="true" />
							</Button>
							<Button type="button" size="lg" variant="outline" className="max-md:h-11 max-md:min-h-11 max-md:gap-1 max-md:px-2 max-md:text-xs max-md:[&_svg]:size-3" onClick={() => scrollToElementId("location")}>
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
					<figcaption className="mt-3 flex items-center justify-between gap-2 text-xs text-brand-text-muted md:gap-4">
						<span>Dokumentasi Pura Ngesti Dharma.</span>
						<span className="shrink-0 tabular-nums">{String(index + 1).padStart(2, "0")} / {String(slideCount).padStart(2, "0")}</span>
					</figcaption>
				</figure>
			</Container>
		</section>
	);
}
