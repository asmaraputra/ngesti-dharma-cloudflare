import { Link } from "react-router-dom";
import { BookOpen, ChevronRight, Images, Landmark, Library } from "lucide-react";
import { Container } from "@/components/Container";
import SectionHeading from "@/components/SectionHeading";
import { Button } from "@/components/ui/button";
import { GOOGLE_MAPS_URL } from "./constants";

const quickAccessItems = [
	{
		title: "Baca & renungkan",
		description: "Temukan pengetahuan dan inspirasi untuk merawat kehidupan spiritual.",
		icon: BookOpen,
		action: "Jelajahi artikel",
		href: "/blog",
		related: "Renungan & filosofi",
		relatedHref: "/blog?category=Renungan",
	},
	{
		title: "Pustaka digital",
		description: "Baca naskah suci, mantra, dan buku Dharma secara daring maupun offline.",
		icon: Library,
		action: "Buka pustaka",
		href: "/buku",
		related: "Baca offline",
		relatedHref: "/buku/offline",
	},
	{
		title: "Galeri kegiatan",
		description: "Kenang kebersamaan dan tradisi yang terus hidup di pura.",
		icon: Images,
		action: "Lihat galeri",
		href: "/gallery",
		related: "Kabar kegiatan umat",
		relatedHref: "/blog?category=Kegiatan%20Umat",
	},
	{
		title: "Mengenal pura",
		description: "Kenali sejarah, lingkungan, dan informasi kunjungan pura.",
		icon: Landmark,
		action: "Tentang pura",
		href: "/about",
		related: "Lokasi & petunjuk arah",
		relatedHref: GOOGLE_MAPS_URL,
	},
];

export function HomeQuickAccessSection() {
	return (
		<section aria-labelledby="quick-access-heading" className="hidden bg-brand-tint py-[52px] md:block">
			<Container>
				<SectionHeading
					id="quick-access-heading"
					decorated={false}
					className="mb-6 text-2xl md:mb-[30px] md:text-[2rem] lg:text-center"
				>
					Ngesti Dharma untuk Anda
				</SectionHeading>
				<div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
					{quickAccessItems.map((item) => (
						<article key={item.title} className="flex min-w-0 flex-col gap-5 rounded-lg border border-brand-border bg-brand-surface px-5 py-6 shadow-[0_4px_8px_#134F4E12] md:px-6">
							<div className="flex flex-1 flex-col items-start gap-4 lg:items-center lg:text-center">
								<item.icon className="h-7 w-7 shrink-0 text-brand-primary lg:h-9 lg:w-9" aria-hidden="true" />
								<h3 className="text-xl font-bold leading-[1.3] text-brand-text">{item.title}</h3>
								<p className="text-sm leading-[1.65] text-brand-text-muted">{item.description}</p>
							</div>
							<Button asChild className="w-full gap-2 px-3 text-[13px] font-bold">
								<Link to={item.href}>
									{item.action}<ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
								</Link>
							</Button>
							<div className="border-t border-brand-border pt-2">
								<Link
									to={item.relatedHref}
									target={item.relatedHref === GOOGLE_MAPS_URL ? "_blank" : undefined}
									rel={item.relatedHref === GOOGLE_MAPS_URL ? "noopener noreferrer" : undefined}
									className="flex min-h-11 items-center justify-between gap-2 rounded-sm text-xs font-semibold leading-normal text-brand-primary transition-colors hover:text-brand-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2"
								>
									{item.related}<ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
								</Link>
							</div>
						</article>
					))}
				</div>
			</Container>
		</section>
	);
}
