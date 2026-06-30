import { motion } from "framer-motion";
import { MapPin, Check } from "lucide-react";
import { Container } from "@/components/Container";
import SectionHeading from "@/components/SectionHeading";
import { Button } from "@/components/ui/button";
import { LazyGoogleMap } from "@/components/LazyGoogleMap";
import { fadeUp, entranceTransition } from "@/lib/motion";
import {
	GOOGLE_MAPS_URL,
	GOOGLE_MAPS_EMBED_URL,
} from "@/components/home/constants";

const fadeInTransition = entranceTransition;
const fadeInProps = fadeUp;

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
				<motion.div
					{...fadeInProps}
					transition={fadeInTransition}
					className="mb-12 text-center"
				>
					<SectionHeading id="location-heading" center decorated={false}>
						Lokasi & Kunjungan
					</SectionHeading>
					<p className="mx-auto max-w-2xl text-lg text-brand-text-muted">
						Pura Ngesti Dharma terletak di dataran tinggi yang sejuk, dikelilingi
						oleh alam yang asri untuk mendukung suasana meditatif dan khusyuk saat
						persembahyangan. Kami menyambut umat dan pengunjung dengan tangan terbuka.
					</p>
				</motion.div>

				<div className="grid items-start gap-10 lg:grid-cols-2">
					<motion.div
						{...fadeInProps}
						transition={fadeInTransition}
						className="flex h-full flex-col"
					>
						<div className="flex h-full flex-col rounded-xl border border-brand-surface-muted bg-brand-surface p-6 md:p-8">
							<div className="space-y-8">
								<div className="flex items-start gap-4">
									<MapPin className="mt-1 h-5 w-5 flex-shrink-0 text-brand-accent" />
									<div>
										<h3 className="mb-1 text-sm font-semibold uppercase tracking-widest text-brand-primary">
											Alamat
										</h3>
										<p className="text-sm text-brand-text-muted">
											Pura Ngesti Dharma, Dusun Sumberjo, Desa Jambewangi, Kec.
											Sempu, Kab. Banyuwangi
										</p>
									</div>
								</div>

								<div>
									<h3 className="mb-4 font-display text-xl text-brand-text">
										Etika Berkunjung
									</h3>
									<div className="grid grid-cols-1 gap-3 text-brand-text-muted sm:grid-cols-2">
										{VISIT_ETIQUETTE.map((item) => (
											<div key={item} className="flex items-center gap-3">
												<span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand-accent/15">
													<Check className="h-4 w-4 text-brand-accent" />
												</span>
												<span>{item}</span>
											</div>
										))}
									</div>
								</div>
							</div>

							<div className="mt-auto pt-8">
								<Button
									asChild
									size="lg"
									className="rounded-full bg-brand-accent px-7 text-brand-text hover:bg-brand-accent-hover"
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
					</motion.div>

					<motion.div
						{...fadeInProps}
						transition={{ ...fadeInTransition, delay: 0.1 }}
					>
						<div
							className={`relative h-[400px] overflow-hidden rounded-xl border border-brand-surface-muted bg-brand-surface ${STITCH_CARD_SHADOW}`}
						>
							<LazyGoogleMap
								src={GOOGLE_MAPS_EMBED_URL}
								title="Peta Lokasi Pura Ngesti Dharma"
							/>
						</div>
					</motion.div>
				</div>
			</Container>
		</section>
	);
}