import { MapPin, Check } from "lucide-react";
import { Container } from "@/components/Container";
import { FadeInView } from "@/components/FadeInView";
import SectionHeading from "@/components/SectionHeading";
import { Button } from "@/components/ui/button";
import { LazyGoogleMap } from "@/components/LazyGoogleMap";
import {
	GOOGLE_MAPS_URL,
	GOOGLE_MAPS_EMBED_URL,
} from "@/components/home/constants";

const STITCH_CARD_SHADOW =
	"shadow-[0_10px_30px_-10px_rgba(120,0,0,0.08)]";

const VISIT_ETIQUETTE = [
	"Berpakaian sopan",
	"Menjaga kesucian",
	"Menjaga kebersihan",
	"Menghormati upacara",
] as const;

export function HomeLocationSection() {
	return (
		<section
			id="location"
			className="scroll-mt-20 bg-brand-surface-muted/55 py-16 md:py-24"
			aria-labelledby="location-heading"
		>
			<Container>
				<FadeInView className="mb-12 text-center">
					<SectionHeading id="location-heading" center decorated={false}>
						Lokasi & Kunjungan
					</SectionHeading>
					<p className="mx-auto max-w-2xl text-lg text-brand-text-muted">
						Pura Ngesti Dharma terletak di dataran tinggi yang sejuk, dikelilingi
						oleh alam yang asri untuk mendukung suasana meditatif dan khusyuk saat
						persembahyangan. Kami menyambut umat dan pengunjung dengan tangan terbuka.
					</p>
				</FadeInView>

				<div className="grid items-start gap-10 lg:grid-cols-2">
					<FadeInView className="flex h-full flex-col">
						<div className="flex h-full flex-col rounded-3xl glass-card p-6 md:p-8 lg:p-10">
							<div className="space-y-8">
								<div className="flex items-start gap-4">
									<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-apple-blue/10">
										<MapPin className="h-5 w-5 text-apple-blue" />
									</div>
									<div>
										<h3 className="mb-1 text-sm font-bold uppercase tracking-wider text-apple-blue">
											Alamat
										</h3>
										<p className="text-base text-brand-text leading-relaxed font-medium">
											Pura Ngesti Dharma, Dusun Sumberjo, Desa Jambewangi, Kec.
											Sempu, Kab. Banyuwangi
										</p>
									</div>
								</div>

								<div>
									<h3 className="mb-6 text-xl font-bold text-brand-text">
										Etika Berkunjung
									</h3>
									<div className="grid grid-cols-1 gap-4 text-brand-text-muted sm:grid-cols-2">
										{VISIT_ETIQUETTE.map((item) => (
											<div key={item} className="flex items-center gap-3">
												<span className="inline-flex h-8 w-8 items-center justify-center rounded-2xl bg-apple-blue/10">
													<Check className="h-5 w-5 text-apple-blue" />
												</span>
												<span className="font-medium">{item}</span>
											</div>
										))}
									</div>
								</div>
							</div>

							<div className="mt-12">
								<Button
									asChild
									size="lg"
									className="w-full sm:w-auto"
								>
									<a
										href={GOOGLE_MAPS_URL}
										target="_blank"
										rel="noopener noreferrer"
									>
										Buka Rute di Google Maps
									</a>
								</Button>
							</div>
						</div>
					</FadeInView>

					<FadeInView delayMs={100}>
						<div
							className="relative h-[450px] overflow-hidden rounded-3xl glass-card border-none shadow-soft"
						>
							<LazyGoogleMap
								src={GOOGLE_MAPS_EMBED_URL}
								title="Peta Lokasi Pura Ngesti Dharma"
							/>
						</div>
					</FadeInView>
				</div>
			</Container>
		</section>
	);
}