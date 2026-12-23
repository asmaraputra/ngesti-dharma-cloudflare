import { Link } from "react-router-dom";
import { Container } from "@/components/Container";
import { SEO } from "@/components/SEO";
import SectionHeading from "@/components/SectionHeading";

/**
 * Factual privacy notice only — lists services this codebase actually uses.
 * Not legal advice; owner may replace with formal counsel-approved text later.
 */
export function PrivacyPage() {
	return (
		<div className="min-h-[100dvh] bg-brand-background font-sans text-brand-text">
			<SEO
				title="Kebijakan Privasi"
				description="Informasi tentang data yang diproses di situs Pura Ngesti Dharma: kunjungan, komentar Disqus, login admin, dan penyimpanan offline di perangkat."
				canonical="/privacy"
			/>
			<Container className="py-12 sm:py-16 md:py-20">
				<article className="mx-auto max-w-3xl space-y-8">
					<header className="space-y-3 border-l-2 border-brand-saffron pl-5 sm:pl-6">
						<SectionHeading as="h1">Kebijakan Privasi</SectionHeading>
						<p className="text-sm text-brand-text-muted">
							Terakhir diperbarui: 13 Juli 2026
						</p>
					</header>

					<p className="leading-relaxed text-brand-text-muted">
						Halaman ini menjelaskan data yang diproses saat Anda menggunakan situs{" "}
						<strong className="text-brand-text">ngestidharma.web.id</strong> (Pura
						Ngesti Dharma). Isinya mengikuti layanan yang benar-benar terpasang di
						situs, bukan klaim generik.
					</p>

					<section className="space-y-3">
						<h2 className="font-display text-xl font-semibold text-brand-text sm:text-2xl">
							Siapa yang mengoperasikan situs
						</h2>
						<p className="leading-relaxed text-brand-text-muted">
							Situs dioperasikan oleh pengelola Pura Ngesti Dharma, Dusun Sumberjo,
							Desa Jambewangi, Kec. Sempu, Kabupaten Banyuwangi, Jawa Timur. Kontak:{" "}
							<a
								href="mailto:sekretariat@ngestidharma.web.id"
								className="font-medium text-brand-primary underline-offset-2 hover:underline"
							>
								sekretariat@ngestidharma.web.id
							</a>
							.
						</p>
					</section>

					<section className="space-y-3">
						<h2 className="font-display text-xl font-semibold text-brand-text sm:text-2xl">
							Data yang diproses
						</h2>
						<ul className="list-disc space-y-3 pl-5 leading-relaxed text-brand-text-muted">
							<li>
								<strong className="text-brand-text">Kunjungan & performa.</strong>{" "}
								Hosting memakai Cloudflare. Alamat IP pengunjung dapat terlihat
								oleh infrastruktur Cloudflare dan worker kami (mis. pembatasan
								laju permintaan). Analitik kunjungan dan metrik kualitas halaman
								memakai Cloudflare Web Analytics yang tanpa cookie, hanya untuk
								pemantauan performa, bukan untuk iklan.
							</li>
							<li>
								<strong className="text-brand-text">Komentar artikel.</strong>{" "}
								Komentar di halaman artikel dilayani{" "}
								<a
									href="https://help.disqus.com/en/articles/1717103-disqus-privacy-policy"
									target="_blank"
									rel="noopener noreferrer"
									className="font-medium text-brand-primary underline-offset-2 hover:underline"
								>
									Disqus
								</a>
								. Data yang Anda kirim di widget komentar diatur kebijakan
								privasi Disqus.
							</li>
							<li>
								<strong className="text-brand-text">Login staf (admin).</strong>{" "}
								Hanya untuk pengelola situs. Sesi disimpan sebagai cookie
								HttpOnly di browser staf. Saat login, Google reCAPTCHA v2 dapat
								dipakai untuk mengurangi bot (bukan untuk pengunjung publik
								biasa).
							</li>
							<li>
								<strong className="text-brand-text">Buku offline.</strong> Jika
								Anda menyimpan buku untuk dibaca offline, salinan disimpan di
								perangkat/browser Anda. Kami tidak mengunggah ulang isi buku
								tersebut dari perangkat Anda ke server untuk tujuan pelacakan.
							</li>
							<li>
								<strong className="text-brand-text">Laporan kesalahan.</strong>{" "}
								Kesalahan teknis di browser dapat dikirim ke server kami agar
								staf dapat memperbaiki bug (pesan error, URL halaman, ringkasan
								teknis, tanpa form isian pribadi dari Anda).
							</li>
						</ul>
					</section>

					<section className="space-y-3">
						<h2 className="font-display text-xl font-semibold text-brand-text sm:text-2xl">
							Cookie
						</h2>
						<p className="leading-relaxed text-brand-text-muted">
							Cookie sesi admin dipakai hanya setelah staf masuk ke area admin.
							Layanan pihak ketiga (Disqus, reCAPTCHA) dapat menempatkan cookie
							mereka sendiri sesuai kebijakan masing-masing.
						</p>
					</section>

					<section className="space-y-3">
						<h2 className="font-display text-xl font-semibold text-brand-text sm:text-2xl">
							Apa yang tidak kami lakukan
						</h2>
						<p className="leading-relaxed text-brand-text-muted">
							Kami tidak menjual data pengunjung. Situs ini tidak memasang jaringan
							iklan pihak ketiga di halaman publik.
						</p>
					</section>

					<section className="space-y-3">
						<h2 className="font-display text-xl font-semibold text-brand-text sm:text-2xl">
							Perubahan
						</h2>
						<p className="leading-relaxed text-brand-text-muted">
							Jika layanan di situs berubah (mis. penambahan alat analitik baru),
							halaman ini akan diperbarui. Tanggal di atas menandai revisi
							terakhir.
						</p>
					</section>

					<p className="pt-4 text-sm text-brand-text-muted">
						<Link
							to="/"
							className="font-medium text-brand-primary underline-offset-2 hover:underline"
						>
							Kembali ke beranda
						</Link>
					</p>
				</article>
			</Container>
		</div>
	);
}
