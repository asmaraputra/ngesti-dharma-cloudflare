import { memo } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { Container } from "@/components/Container";
import { GOOGLE_MAPS_URL } from "@/components/home/constants";

const footerLinkClass = "inline-flex min-h-11 items-center gap-1.5 py-2 text-[13px] leading-relaxed text-brand-inverse-muted transition-colors duration-200 ease-smooth hover:text-brand-highlight focus-visible:outline-white lg:min-h-0 lg:py-1 [@media(pointer:coarse)]:min-h-11";
const footerHeadingClass = "mb-2 text-xs font-semibold text-brand-inverse-muted lg:text-[10px] lg:font-medium lg:uppercase lg:tracking-[0.15em]";
const exploreLinks = [
	{ href: "/", label: "Home" },
	{ href: "/blog", label: "Blog" },
	{ href: "/gallery", label: "Gallery" },
];
const socialLinks = [
	{ href: "https://instagram.com/ngestidharma", label: "Instagram" },
	{ href: "https://facebook.com/ngestidharma", label: "Facebook" },
	{ href: "https://twitter.com/ngestidharma", label: "Twitter/X" },
	{ href: GOOGLE_MAPS_URL, label: "Lokasi Pura" },
];

function SiteFooter() {
	return (
		<footer className="border-t-4 border-brand-highlight bg-brand-primary text-white lg:border-t-[6px]">
			<Container className="pb-6 pt-8 lg:pt-10">
				<div className="grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))] lg:gap-x-10 xl:gap-x-16">
					<div className="col-span-2 min-w-0 lg:col-span-1">
						<Link
							to="/"
							className="inline-flex min-h-11 items-center font-display text-2xl font-bold leading-tight tracking-tight hover:text-brand-highlight focus-visible:outline-white lg:text-[29px]"
							aria-label="Pura Ngesti Dharma - Kembali ke Beranda"
						>
							Ngesti Dharma
						</Link>
						<p className="mt-2 text-sm leading-relaxed text-brand-inverse-muted">Menjaga tradisi, merawat spiritualitas.</p>
						<address className="mt-4 max-w-sm text-xs not-italic leading-relaxed text-brand-inverse-muted">
							Dusun Sumberjo, Desa Jambewangi, Kec. Sempu, Kabupaten Banyuwangi, Jawa Timur 68468
						</address>
						<a href="mailto:sekretariat@ngestidharma.web.id" className={`${footerLinkClass} max-w-full break-all text-xs`}>
							sekretariat@ngestidharma.web.id
						</a>
					</div>

					<nav aria-labelledby="footer-explore-heading" className="min-w-0">
						<h2 id="footer-explore-heading" className={footerHeadingClass}>Jelajahi</h2>
						<ul>
							{exploreLinks.map((link) => (
								<li key={link.href}>
									<Link to={link.href} className={footerLinkClass}>{link.label}</Link>
								</li>
							))}
						</ul>
					</nav>

					<nav aria-labelledby="footer-about-heading" className="min-w-0">
						<h2 id="footer-about-heading" className={footerHeadingClass}>Mengenal Pura</h2>
						<ul>
							<li><Link to="/about" className={footerLinkClass}>About</Link></li>
							<li><Link to="/buku" className={footerLinkClass}>Buku</Link></li>
							<li><a href="mailto:sekretariat@ngestidharma.web.id" className={footerLinkClass}>Hubungi Kami</a></li>
						</ul>
					</nav>

					<nav aria-labelledby="footer-connect-heading" className="col-span-2 min-w-0 lg:col-span-1">
						<h2 id="footer-connect-heading" className={`${footerHeadingClass} sr-only lg:not-sr-only`}>Terhubung</h2>
						<ul className="flex flex-wrap gap-x-5 lg:block">
							{socialLinks.map((link) => (
								<li key={link.href}>
									<a href={link.href} target="_blank" rel="noopener noreferrer" className={footerLinkClass}>
										{link.label} <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
									</a>
								</li>
							))}
						</ul>
					</nav>
				</div>

				<div className="mt-6 flex flex-col gap-1 border-t border-white/30 pt-4 text-xs text-brand-inverse-muted sm:flex-row sm:items-center sm:justify-between sm:gap-6 lg:mt-8 lg:text-[11px]">
					<p>&copy; {new Date().getFullYear()} Pura Ngesti Dharma. Hak cipta dilindungi.</p>
					<Link to="/privacy" className={`${footerLinkClass} shrink-0 text-xs lg:text-[11px]`}>Kebijakan Privasi</Link>
				</div>
			</Container>
		</footer>
	);
}

export default memo(SiteFooter);
